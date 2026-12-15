const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const test = require('node:test');
const express = require('express');
const jose = require('jose');

const { createApp } = require('../app');
const { loadConfig } = require('../config');
const { setupMobileAuthRoutes } = require('../security/mobile-auth-routes');
const { createMobileTokenVerifier } = require('../security/mobile-token-verifier');

const ISSUER = 'https://auth.example.test/realms/master';
const AUDIENCE = 'seonology-board-api';
const VERIFY_PATH = '/api/auth/mobile/verify';
const CLIENT_ID = 'seonology-board-android';

function base64url(value) {
  return Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');
}

// RSA key generation is slow, so each named key is generated once per file.
const signingKeys = new Map();
function createSigningKey(kid, alg = 'RS256', label = kid) {
  const cacheKey = `${label}:${alg}`;
  if (!signingKeys.has(cacheKey)) {
    signingKeys.set(cacheKey, (async () => {
      const { publicKey, privateKey } = await jose.generateKeyPair(alg, { extractable: true });
      const jwk = { ...(await jose.exportJWK(publicKey)), kid, alg, use: 'sig' };
      return { kid, alg, publicKey, privateKey, jwk };
    })());
  }
  return signingKeys.get(cacheKey);
}

function accessClaims(overrides = {}) {
  const now = Math.floor(Date.now() / 1000);
  return {
    iss: ISSUER,
    aud: [AUDIENCE, 'account'],
    sub: '5b0c3f0e-1d7a-4a43-9f1c-0e7d2c7f9a10',
    typ: 'Bearer',
    azp: 'seonology-board-android',
    preferred_username: 'seon',
    iat: now - 5,
    exp: now + 300,
    ...overrides,
  };
}

async function sign(key, claims = accessClaims(), header = {}) {
  return new jose.SignJWT(claims)
    .setProtectedHeader({ alg: key.alg, kid: key.kid, typ: 'JWT', ...header })
    .sign(key.privateKey);
}

// A JWKS endpoint whose keys, status, body and delay can change per test.
async function startJwksServer(initialKeys) {
  const state = { keys: initialKeys, status: 200, rawBody: null, delayMs: 0, requests: 0 };
  const server = http.createServer((req, res) => {
    state.requests += 1;
    const reply = () => {
      if (res.destroyed) return;
      res.writeHead(state.status, { 'content-type': 'application/json' });
      res.end(state.rawBody ?? JSON.stringify({ keys: state.keys.map(key => key.jwk) }));
    };
    if (state.delayMs) setTimeout(reply, state.delayMs).unref();
    else reply();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    state,
    url: `http://127.0.0.1:${server.address().port}/realms/master/protocol/openid-connect/certs`,
    async close() {
      server.closeAllConnections();
      server.close();
      await once(server, 'close');
    },
  };
}

async function startApp(verifier) {
  const app = express();
  setupMobileAuthRoutes(app, { verifier });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    async close() {
      server.close();
      await once(server, 'close');
    },
  };
}

function silentLogger() {
  const lines = [];
  return { lines, warn: line => lines.push(String(line)) };
}

async function setup(t, { keys, verifierOptions = {}, jwksOptions = {} } = {}) {
  const signingKey = await createSigningKey('key-a');
  const jwksServer = await startJwksServer(keys || [signingKey]);
  t.after(() => jwksServer.close());
  const logger = silentLogger();
  const verifier = createMobileTokenVerifier({
    issuer: ISSUER,
    audience: AUDIENCE,
    jwksUrl: jwksServer.url,
    allowedClients: [CLIENT_ID],
    logger,
    jwks: { timeoutMs: 1000, ...jwksOptions },
    ...verifierOptions,
  });
  const runtime = await startApp(verifier);
  t.after(() => runtime.close());
  const call = (authorization, headers = {}) => fetch(`${runtime.origin}${VERIFY_PATH}`, {
    headers: { ...(authorization === undefined ? {} : { Authorization: authorization }), ...headers },
  });
  return { signingKey, jwksServer, verifier, logger, call };
}

async function assertInvalidToken(response) {
  assert.equal(response.status, 401);
  assert.equal(response.headers.get('www-authenticate'), 'Bearer error="invalid_token"');
  assert.equal(response.headers.get('x-forwarded-user'), null);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { error: 'invalid_token' });
}

async function assertUnavailable(response) {
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('x-forwarded-user'), null);
  assert.equal(response.headers.get('www-authenticate'), null);
  assert.deepEqual(await response.json(), { error: 'mobile_auth_unavailable' });
}

test('a valid Keycloak access token passes and names the user', async t => {
  const { signingKey, call } = await setup(t);
  const response = await call(`Bearer ${await sign(signingKey)}`, {
    'X-Forwarded-Method': 'POST',
    'X-Forwarded-Uri': '/api/todos',
    'X-Forwarded-User': 'spoofed',
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-forwarded-user'), 'seon');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { authenticated: true });
});

test('the bearer scheme is case-insensitive and HEAD is answered like GET', async t => {
  const { signingKey, call } = await setup(t);
  const token = await sign(signingKey);
  assert.equal((await call(`bearer ${token}`)).status, 200);
  const head = await fetch(`${new URL((await call(`Bearer ${token}`)).url).origin}${VERIFY_PATH}`, {
    method: 'HEAD',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('x-forwarded-user'), 'seon');
});

test('the subject is used when preferred_username is missing or not header-safe', async t => {
  const { signingKey, call } = await setup(t);
  const missing = await call(`Bearer ${await sign(signingKey, accessClaims({ preferred_username: undefined }))}`);
  assert.equal(missing.headers.get('x-forwarded-user'), '5b0c3f0e-1d7a-4a43-9f1c-0e7d2c7f9a10');
  const unsafe = await call(`Bearer ${await sign(signingKey, accessClaims({ preferred_username: 'seon\r\nX-Admin: 1' }))}`);
  assert.equal(unsafe.status, 200);
  assert.equal(unsafe.headers.get('x-forwarded-user'), '5b0c3f0e-1d7a-4a43-9f1c-0e7d2c7f9a10');
});

test('other asymmetric algorithms from the JWKS are accepted', async t => {
  const ecKey = await createSigningKey('key-ec', 'ES256');
  const { call } = await setup(t, { keys: [ecKey] });
  assert.equal((await call(`Bearer ${await sign(ecKey)}`)).status, 200);
});

test('expired tokens and tokens that are not valid yet are rejected', async t => {
  const { signingKey, call } = await setup(t);
  const now = Math.floor(Date.now() / 1000);
  await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims({ iat: now - 600, exp: now - 120 }))}`));
  await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims({ nbf: now + 300 }))}`));
  await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims({ exp: undefined }))}`));
});

test('a small clock skew is tolerated', async t => {
  const { signingKey, call } = await setup(t);
  const now = Math.floor(Date.now() / 1000);
  assert.equal((await call(`Bearer ${await sign(signingKey, accessClaims({ exp: now - 10 }))}`)).status, 200);
  assert.equal((await call(`Bearer ${await sign(signingKey, accessClaims({ nbf: now + 10 }))}`)).status, 200);
});

test('issuer and audience must match the configuration', async t => {
  const { signingKey, call } = await setup(t);
  await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims({ iss: 'https://auth.example.test/realms/other' }))}`));
  await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims({ aud: 'account' }))}`));
  await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims({ aud: undefined }))}`));
});

test('the authorized party must be in the client allow-list', async t => {
  const { signingKey, call } = await setup(t, {
    verifierOptions: { allowedClients: [' other-app ', CLIENT_ID] },
  });
  assert.equal((await call(`Bearer ${await sign(signingKey)}`)).status, 200);
  assert.equal((await call(`Bearer ${await sign(signingKey, accessClaims({ azp: 'other-app' }))}`)).status, 200);
  await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims({ azp: 'other-client' }))}`));
  await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims({ azp: undefined }))}`));
});

test('a missing client allow-list keeps the endpoint closed with 503', async t => {
  for (const allowedClients of [undefined, [], ['', '  ']]) {
    const { signingKey, jwksServer, verifier, call } = await setup(t, { verifierOptions: { allowedClients } });
    assert.equal(verifier.configured, false);
    await assertUnavailable(await call(`Bearer ${await sign(signingKey)}`));
    assert.equal(jwksServer.state.requests, 0);
  }
});

test('the user allow-list admits only listed usernames or subjects', async t => {
  const { signingKey, call } = await setup(t, {
    verifierOptions: { allowedUsers: [' seon ', ' user:second-user ', ' sub:f1e2d3c4-subject '] },
  });
  const byName = await call(`Bearer ${await sign(signingKey)}`);
  assert.equal(byName.status, 200);
  assert.equal(byName.headers.get('x-forwarded-user'), 'seon');

  const byPrefixedName = await call(`Bearer ${await sign(signingKey, accessClaims({ preferred_username: 'second-user' }))}`);
  assert.equal(byPrefixedName.status, 200);
  assert.equal(byPrefixedName.headers.get('x-forwarded-user'), 'second-user');

  const bySubject = await call(`Bearer ${await sign(signingKey, accessClaims({
    preferred_username: 'unlisted', sub: 'f1e2d3c4-subject',
  }))}`);
  assert.equal(bySubject.status, 200);
  assert.equal(bySubject.headers.get('x-forwarded-user'), 'unlisted');

  await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims({ preferred_username: 'intruder' }))}`));
  await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims({ preferred_username: 'Seon' }))}`));
  await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims({
    preferred_username: undefined, sub: 'another-subject',
  }))}`));
});

test('allow-list matching uses claim values exactly as issued', async t => {
  const { signingKey, call } = await setup(t, {
    verifierOptions: { allowedUsers: ['seon', 'sub:f1e2d3c4-subject', '12345'] },
  });
  for (const claims of [
    { preferred_username: ' seon' },
    { preferred_username: 'seon ' },
    { preferred_username: 'unlisted', sub: ' f1e2d3c4-subject' },
    { preferred_username: 12345, sub: 'other-subject' },
    { preferred_username: ['seon'], sub: 'other-subject' },
    { preferred_username: 'unlisted', sub: { id: 'f1e2d3c4-subject' } },
  ]) {
    await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims(claims))}`));
  }
  await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims({ azp: ` ${CLIENT_ID}` }))}`));
  await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims({ azp: [CLIENT_ID] }))}`));
});

test('username entries never match a subject and sub: entries never match a username', async t => {
  const { signingKey, call } = await setup(t, {
    verifierOptions: { allowedUsers: ['victim-subject', 'sub:listed-subject'] },
  });
  await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims({
    preferred_username: 'attacker', sub: 'victim-subject',
  }))}`));
  await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims({
    preferred_username: undefined, sub: 'victim-subject',
  }))}`));
  await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims({
    preferred_username: 'listed-subject', sub: 'other-subject',
  }))}`));
  await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims({
    preferred_username: 'sub:listed-subject', sub: 'other-subject',
  }))}`));
  assert.equal((await call(`Bearer ${await sign(signingKey, accessClaims({
    preferred_username: 'attacker', sub: 'listed-subject',
  }))}`)).status, 200);
  assert.equal((await call(`Bearer ${await sign(signingKey, accessClaims({
    preferred_username: 'victim-subject', sub: 'other-subject',
  }))}`)).status, 200);
});

test('an empty user allow-list keeps every user of an allowed client', async t => {
  for (const allowedUsers of [undefined, [], [' ', '']]) {
    const { signingKey, call } = await setup(t, { verifierOptions: { allowedUsers } });
    const response = await call(`Bearer ${await sign(signingKey, accessClaims({ preferred_username: 'anyone' }))}`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-forwarded-user'), 'anyone');
  }
});

test('ID, refresh, DPoP and logout tokens are not accepted as access tokens', async t => {
  const { signingKey, call } = await setup(t);
  for (const typ of ['ID', 'Refresh', 'Offline', 'DPoP', 'Logout', undefined]) {
    await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims({ typ }))}`));
  }
  await assertInvalidToken(await call(`Bearer ${await sign(signingKey, accessClaims(), { typ: 'logout+jwt' })}`));
  assert.equal((await call(`Bearer ${await sign(signingKey, accessClaims(), { typ: 'at+jwt' })}`)).status, 200);
});

test('alg none is rejected without consulting the JWKS', async t => {
  const { jwksServer, call } = await setup(t);
  const unsigned = `${base64url({ alg: 'none', typ: 'JWT', kid: 'key-a' })}.${base64url(accessClaims())}`;
  await assertInvalidToken(await call(`Bearer ${unsigned}.`));
  await assertInvalidToken(await call(`Bearer ${unsigned}.c2lnbmF0dXJl`));
  assert.equal(jwksServer.state.requests, 0);
});

test('an HMAC token keyed with the published public key is rejected', async t => {
  const { signingKey, jwksServer, call } = await setup(t);
  const publicPem = await jose.exportSPKI(signingKey.publicKey);
  for (const secret of [publicPem, JSON.stringify(signingKey.jwk), signingKey.jwk.n]) {
    const forged = await new jose.SignJWT(accessClaims())
      .setProtectedHeader({ alg: 'HS256', kid: signingKey.kid, typ: 'JWT' })
      .sign(new TextEncoder().encode(secret));
    await assertInvalidToken(await call(`Bearer ${forged}`));
  }
  assert.equal(jwksServer.state.requests, 0);
});

test('a token signed by an unpublished key is rejected', async t => {
  const { call } = await setup(t);
  const stranger = await createSigningKey('key-a', 'RS256', 'stranger');
  await assertInvalidToken(await call(`Bearer ${await sign(stranger)}`));
});

test('an unknown kid refetches the JWKS once the cooldown has passed', async t => {
  const { signingKey, jwksServer, call } = await setup(t, { jwksOptions: { cooldownMs: 0 } });
  assert.equal((await call(`Bearer ${await sign(signingKey)}`)).status, 200);
  assert.equal(jwksServer.state.requests, 1);

  const rotated = await createSigningKey('key-b');
  jwksServer.state.keys = [signingKey, rotated];
  assert.equal((await call(`Bearer ${await sign(rotated)}`)).status, 200);
  assert.equal(jwksServer.state.requests, 2);

  const unknown = await createSigningKey('key-c');
  await assertInvalidToken(await call(`Bearer ${await sign(unknown)}`));
  assert.equal(jwksServer.state.requests, 3);
});

test('unknown kids do not refetch the JWKS during the cooldown', async t => {
  const { signingKey, jwksServer, call } = await setup(t, { jwksOptions: { cooldownMs: 60000 } });
  assert.equal((await call(`Bearer ${await sign(signingKey)}`)).status, 200);
  const rotated = await createSigningKey('key-b');
  jwksServer.state.keys = [signingKey, rotated];
  for (let index = 0; index < 5; index += 1) {
    await assertInvalidToken(await call(`Bearer ${await sign(rotated)}`));
  }
  assert.equal(jwksServer.state.requests, 1);
});

test('missing and malformed Authorization headers are rejected', async t => {
  const { jwksServer, call } = await setup(t);
  for (const header of [
    undefined,
    '',
    'Bearer',
    'Bearer ',
    'Basic c2Vvbjpzb21ldGhpbmc=',
    'Bearer not-a-jwt',
    'Bearer a.b',
    'Bearer a.b.c.d.e',
    'Bearer a.b.c extra',
    `Bearer ${'a'.repeat(4000)}.${'b'.repeat(4000)}.${'c'.repeat(400)}`,
  ]) {
    await assertInvalidToken(await call(header));
  }
  assert.equal(jwksServer.state.requests, 0);
});

test('missing configuration keeps the endpoint closed with 503', async t => {
  for (const options of [
    {},
    { issuer: ISSUER, jwksUrl: 'https://auth.example.test/certs', allowedClients: [CLIENT_ID] },
    { audience: AUDIENCE, jwksUrl: 'https://auth.example.test/certs', allowedClients: [CLIENT_ID] },
    { issuer: ISSUER, audience: AUDIENCE, jwksUrl: 'https://auth.example.test/certs' },
    { issuer: ISSUER, audience: AUDIENCE, jwksUrl: '', allowedClients: [CLIENT_ID] },
    { issuer: ISSUER, audience: AUDIENCE, jwksUrl: 'file:///etc/passwd', allowedClients: [CLIENT_ID] },
    {
      issuer: ISSUER,
      audience: AUDIENCE,
      jwksUrl: 'https://user:pass@auth.example.test/certs',
      allowedClients: [CLIENT_ID],
    },
  ]) {
    const verifier = createMobileTokenVerifier(options);
    assert.equal(verifier.configured, false);
    const runtime = await startApp(verifier);
    t.after(() => runtime.close());
    await assertUnavailable(await fetch(`${runtime.origin}${VERIFY_PATH}`, {
      headers: { Authorization: 'Bearer a.b.c' },
    }));
  }
});

test('JWKS failures never let a token through', async t => {
  const { signingKey, jwksServer, logger, call } = await setup(t, {
    jwksOptions: { timeoutMs: 200, maxBytes: 4096 },
  });
  const token = await sign(signingKey);

  jwksServer.state.status = 500;
  await assertUnavailable(await call(`Bearer ${token}`));

  jwksServer.state.status = 200;
  jwksServer.state.rawBody = '{"keys": [';
  await assertUnavailable(await call(`Bearer ${token}`));

  jwksServer.state.rawBody = JSON.stringify({ keys: [{ ...signingKey.jwk, padding: 'x'.repeat(8192) }] });
  await assertUnavailable(await call(`Bearer ${token}`));

  jwksServer.state.rawBody = JSON.stringify({ keys: 'not-a-list' });
  await assertUnavailable(await call(`Bearer ${token}`));

  jwksServer.state.rawBody = null;
  jwksServer.state.delayMs = 1000;
  await assertUnavailable(await call(`Bearer ${token}`));

  jwksServer.state.delayMs = 0;
  assert.equal((await call(`Bearer ${token}`)).status, 200);

  assert.ok(logger.lines.length >= 1);
  for (const line of logger.lines) {
    assert.equal(line.includes(token), false);
    assert.equal(line.includes(token.split('.')[1]), false);
  }
});

test('an unreachable JWKS endpoint answers 503', async t => {
  const closed = http.createServer();
  closed.listen(0, '127.0.0.1');
  await once(closed, 'listening');
  const port = closed.address().port;
  closed.close();
  await once(closed, 'close');

  const signingKey = await createSigningKey('key-a');
  const verifier = createMobileTokenVerifier({
    issuer: ISSUER,
    audience: AUDIENCE,
    jwksUrl: `http://127.0.0.1:${port}/certs`,
    allowedClients: [CLIENT_ID],
    logger: silentLogger(),
  });
  const runtime = await startApp(verifier);
  t.after(() => runtime.close());
  await assertUnavailable(await fetch(`${runtime.origin}${VERIFY_PATH}`, {
    headers: { Authorization: `Bearer ${await sign(signingKey)}` },
  }));
});

test('the verifier is wired into the API with the MOBILE_OIDC_* settings', async t => {
  const signingKey = await createSigningKey('key-a');
  const jwksServer = await startJwksServer([signingKey]);
  t.after(() => jwksServer.close());

  const config = loadConfig({
    MOBILE_OIDC_ISSUER: ISSUER,
    MOBILE_OIDC_AUDIENCE: AUDIENCE,
    MOBILE_OIDC_JWKS_URL: jwksServer.url,
    MOBILE_OIDC_ALLOWED_CLIENTS: 'seonology-board-android, other-app',
    MOBILE_OIDC_ALLOWED_USERS: ' seon , second-user ',
  });
  assert.deepEqual(config.mobileAuth.allowedClients, ['seonology-board-android', 'other-app']);
  assert.deepEqual(config.mobileAuth.allowedUsers, ['seon', 'second-user']);
  const server = createApp({ config }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await once(server, 'close');
  });
  const origin = `http://127.0.0.1:${server.address().port}`;

  const accepted = await fetch(`${origin}${VERIFY_PATH}`, {
    headers: { Authorization: `Bearer ${await sign(signingKey)}` },
  });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.headers.get('x-forwarded-user'), 'seon');

  await assertInvalidToken(await fetch(`${origin}${VERIFY_PATH}`, {
    headers: { Authorization: `Bearer ${await sign(signingKey, accessClaims({ azp: 'unknown' }))}` },
  }));
  await assertInvalidToken(await fetch(`${origin}${VERIFY_PATH}`, {
    headers: { Authorization: `Bearer ${await sign(signingKey, accessClaims({ preferred_username: 'intruder' }))}` },
  }));

  const health = await fetch(`${origin}/health`);
  assert.equal(health.status, 200);
});

test('the API keeps the verify route closed without the required MOBILE_OIDC_* settings', async t => {
  for (const env of [
    {},
    { MOBILE_OIDC_ISSUER: ISSUER, MOBILE_OIDC_AUDIENCE: AUDIENCE },
    { MOBILE_OIDC_ISSUER: ISSUER, MOBILE_OIDC_AUDIENCE: AUDIENCE, MOBILE_OIDC_ALLOWED_USERS: 'seon' },
  ]) {
    const server = createApp({ config: loadConfig(env) }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(async () => {
      server.close();
      await once(server, 'close');
    });
    const origin = `http://127.0.0.1:${server.address().port}`;
    await assertUnavailable(await fetch(`${origin}${VERIFY_PATH}`, {
      headers: { Authorization: 'Bearer a.b.c' },
    }));
    assert.equal((await fetch(`${origin}/health`)).status, 200);
  }
});

test('the JWKS address defaults to the Keycloak certs endpoint of the issuer', () => {
  assert.equal(
    loadConfig({ MOBILE_OIDC_ISSUER: 'https://auth.seonology.com/realms/master' }).mobileAuth.jwksUrl,
    'https://auth.seonology.com/realms/master/protocol/openid-connect/certs',
  );
  assert.equal(
    loadConfig({
      MOBILE_OIDC_ISSUER: 'https://auth.seonology.com/realms/master',
      MOBILE_OIDC_JWKS_URL: 'http://keycloak.keycloak.svc.cluster.local:8080/realms/master/protocol/openid-connect/certs',
    }).mobileAuth.jwksUrl,
    'http://keycloak.keycloak.svc.cluster.local:8080/realms/master/protocol/openid-connect/certs',
  );
  assert.deepEqual(loadConfig({}).mobileAuth, {
    issuer: '', audience: '', jwksUrl: '', allowedClients: [], allowedUsers: [],
  });
});
