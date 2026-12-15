const jose = require('jose');

// Asymmetric JWS algorithms only. "none" and HMAC (HS*) are never accepted, so a
// public key from the JWKS cannot be reused as a shared secret.
const ALLOWED_ALGORITHMS = Object.freeze([
  'RS256', 'RS384', 'RS512',
  'PS256', 'PS384', 'PS512',
  'ES256', 'ES384', 'ES512',
  'EdDSA', 'Ed25519',
]);
// Keycloak puts the token type in the "typ" claim: "Bearer" for access tokens,
// "ID" for ID tokens, "Refresh"/"Offline" for refresh tokens. DPoP-bound tokens
// ("DPoP") need a proof this endpoint cannot check, so they are rejected too.
const ACCESS_TOKEN_TYPE = 'Bearer';
const ACCESS_TOKEN_HEADER_TYPES = new Set(['jwt', 'at+jwt', 'application/at+jwt']);
const REQUIRED_CLAIMS = Object.freeze(['iss', 'aud', 'exp']);
const CLOCK_TOLERANCE_SECONDS = 30;
const MAX_TOKEN_LENGTH = 8192;
const COMPACT_JWS = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const BEARER_HEADER = /^Bearer +(\S+)$/i;
const HEADER_SAFE_IDENTITY = /^[\x21-\x7e](?:[\x20-\x7e]{0,254}[\x21-\x7e])?$/;

const DEFAULT_JWKS_LIMITS = Object.freeze({
  timeoutMs: 5000,
  cooldownMs: 30000,
  cacheMaxAgeMs: 10 * 60 * 1000,
  maxBytes: 64 * 1024,
});
const UNAVAILABLE_LOG_INTERVAL_MS = 60000;

class JwksUnavailableError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'JwksUnavailableError';
    this.code = 'ERR_MOBILE_JWKS_UNAVAILABLE';
  }
}

function parseJwksUrl(value) {
  try {
    const url = new URL(String(value || ''));
    if (!['https:', 'http:'].includes(url.protocol)) return null;
    if (url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

async function readBoundedText(response, maxBytes) {
  const declared = response.headers.get('content-length');
  if (declared !== null && Number(declared) > maxBytes) {
    await response.body?.cancel().catch(() => {});
    throw new JwksUnavailableError('JWKS response exceeds the size limit');
  }
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new JwksUnavailableError('JWKS response exceeds the size limit');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

// jose drives caching, the unknown-kid refetch and the cooldown. This fetch
// wrapper adds the response size limit and reports every transport failure as
// JwksUnavailableError so it maps to 503 instead of an invalid token.
function createBoundedJwksFetch(fetchImpl, maxBytes) {
  return async (url, init) => {
    try {
      const response = await fetchImpl(url, init);
      if (response.status !== 200) {
        await response.body?.cancel().catch(() => {});
        throw new JwksUnavailableError(`JWKS endpoint returned HTTP ${response.status}`);
      }
      const text = await readBoundedText(response, maxBytes);
      JSON.parse(text);
      return new Response(text, { status: 200, headers: { 'content-type': 'application/json' } });
    } catch (error) {
      if (error instanceof JwksUnavailableError) throw error;
      throw new JwksUnavailableError('JWKS endpoint is unavailable', { cause: error });
    }
  };
}

function isJwksUnavailable(error) {
  return error instanceof JwksUnavailableError
    || error?.code === 'ERR_JWKS_TIMEOUT'
    || error?.code === 'ERR_JWKS_INVALID';
}

function parseBearerToken(authorization) {
  if (typeof authorization !== 'string') return null;
  const match = BEARER_HEADER.exec(authorization.trim());
  if (!match) return null;
  const token = match[1];
  if (token.length > MAX_TOKEN_LENGTH || !COMPACT_JWS.test(token)) return null;
  return token;
}

function forwardedIdentity(payload) {
  for (const value of [payload.preferred_username, payload.sub]) {
    if (typeof value === 'string' && HEADER_SAFE_IDENTITY.test(value)) return value;
  }
  return null;
}

function trimmedSet(values) {
  return new Set((values || []).map(item => String(item).trim()).filter(Boolean));
}

// Allow-list entries are trimmed when read; token claims are compared as is.
// "sub:<value>" matches only the sub claim. Any other entry, bare or written as
// "user:<value>", matches only preferred_username, so a username entry can never
// match another user's subject.
function parseAllowedUsers(values) {
  const usernames = new Set();
  const subjects = new Set();
  for (const entry of trimmedSet(values)) {
    if (entry.startsWith('sub:')) {
      const subject = entry.slice('sub:'.length).trim();
      if (subject) subjects.add(subject);
    } else {
      const username = (entry.startsWith('user:') ? entry.slice('user:'.length) : entry).trim();
      if (username) usernames.add(username);
    }
  }
  return { usernames, subjects, size: usernames.size + subjects.size };
}

function isAllowedUser(payload, allowedUsers) {
  const { preferred_username: username, sub } = payload;
  return (typeof username === 'string' && allowedUsers.usernames.has(username))
    || (typeof sub === 'string' && allowedUsers.subjects.has(sub));
}

function createMobileTokenVerifier({
  issuer,
  audience,
  jwksUrl,
  allowedClients = [],
  allowedUsers = [],
  fetchImpl = global.fetch,
  jwks = {},
  logger = console,
  now = () => Date.now(),
} = {}) {
  const expectedIssuer = String(issuer || '').trim();
  const expectedAudience = String(audience || '').trim();
  const allowedAzp = trimmedSet(allowedClients);
  const allowedUserSet = parseAllowedUsers(allowedUsers);
  const parsedJwksUrl = parseJwksUrl(jwksUrl);
  const limits = { ...DEFAULT_JWKS_LIMITS, ...jwks };
  // The client allow-list is required so a missing setting closes the route
  // instead of accepting every client of the realm.
  const configured = Boolean(
    expectedIssuer
    && expectedAudience
    && allowedAzp.size > 0
    && parsedJwksUrl
    && typeof fetchImpl === 'function',
  );

  const keySet = configured
    ? jose.createRemoteJWKSet(parsedJwksUrl, {
      timeoutDuration: limits.timeoutMs,
      cooldownDuration: limits.cooldownMs,
      cacheMaxAge: limits.cacheMaxAgeMs,
      [jose.customFetch]: createBoundedJwksFetch(fetchImpl, limits.maxBytes),
    })
    : null;

  let lastUnavailableLog = -Infinity;
  function logUnavailable(error) {
    const at = now();
    if (at - lastUnavailableLog < UNAVAILABLE_LOG_INTERVAL_MS) return;
    lastUnavailableLog = at;
    // Only the error code is logged; the token and its claims never are.
    logger.warn(`Mobile token verification unavailable: ${error?.code || 'unknown'}`);
  }

  async function verify(authorization) {
    if (!configured) return { ok: false, status: 503, reason: 'not_configured' };

    const token = parseBearerToken(authorization);
    if (!token) return { ok: false, status: 401, reason: 'malformed' };

    let result;
    try {
      result = await jose.jwtVerify(token, keySet, {
        algorithms: ALLOWED_ALGORITHMS,
        issuer: expectedIssuer,
        audience: expectedAudience,
        requiredClaims: REQUIRED_CLAIMS,
        clockTolerance: CLOCK_TOLERANCE_SECONDS,
        currentDate: new Date(now()),
      });
    } catch (error) {
      if (isJwksUnavailable(error)) {
        logUnavailable(error);
        return { ok: false, status: 503, reason: 'jwks_unavailable' };
      }
      return { ok: false, status: 401, reason: error?.code || 'invalid' };
    }

    const { payload, protectedHeader } = result;
    if (protectedHeader.typ !== undefined
      && !ACCESS_TOKEN_HEADER_TYPES.has(String(protectedHeader.typ).toLowerCase())) {
      return { ok: false, status: 401, reason: 'header_type' };
    }
    if (payload.typ !== ACCESS_TOKEN_TYPE) return { ok: false, status: 401, reason: 'token_type' };
    if (typeof payload.azp !== 'string' || !allowedAzp.has(payload.azp)) {
      return { ok: false, status: 401, reason: 'client' };
    }
    // A user outside the optional allow-list gets the same 401 as any other
    // rejection, so the reason is not revealed.
    if (allowedUserSet.size > 0 && !isAllowedUser(payload, allowedUserSet)) {
      return { ok: false, status: 401, reason: 'user' };
    }
    const user = forwardedIdentity(payload);
    if (!user) return { ok: false, status: 401, reason: 'identity' };
    return { ok: true, user };
  }

  return { configured, verify };
}

module.exports = {
  ALLOWED_ALGORITHMS,
  CLOCK_TOLERANCE_SECONDS,
  JwksUnavailableError,
  createMobileTokenVerifier,
  parseBearerToken,
};
