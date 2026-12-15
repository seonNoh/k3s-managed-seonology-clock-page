// Traefik ForwardAuth target for the native app's bearer-token route.
// ForwardAuth calls this with GET whatever the original method was and sends the
// original request line in X-Forwarded-Method/X-Forwarded-Uri. The decision only
// depends on the token, so those headers are not read. A 2xx lets the original
// request through (with X-Forwarded-User copied by authResponseHeaders); any other
// response, headers and body included, is returned to the client as is.
const MOBILE_VERIFY_PATH = '/api/auth/mobile/verify';
const INVALID_TOKEN_CHALLENGE = 'Bearer error="invalid_token"';

function setupMobileAuthRoutes(app, { verifier }) {
  app.get(MOBILE_VERIFY_PATH, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    let result;
    try {
      result = await verifier.verify(req.get('authorization'));
    } catch {
      result = { ok: false, status: 401 };
    }

    if (result.ok) {
      res.set('X-Forwarded-User', result.user);
      res.json({ authenticated: true });
      return;
    }
    if (result.status === 503) {
      res.status(503).json({ error: 'mobile_auth_unavailable' });
      return;
    }
    res.set('WWW-Authenticate', INVALID_TOKEN_CHALLENGE);
    res.status(401).json({ error: 'invalid_token' });
  });
}

module.exports = { MOBILE_VERIFY_PATH, setupMobileAuthRoutes };
