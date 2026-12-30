const EMBED_FLAGS = new Set(['1', 'true']);

export const EMBED_READY_EVENT = 'seonology:embed-ready';
export const EMBED_THEME_EVENT = 'seonology:embed-theme';

const VALID_UI_THEMES = new Set(['hud', 'mac']);
const VALID_APPEARANCES = new Set(['dark', 'light']);
const VALID_HUD_SPECTRUMS = new Set(['cobalt', 'vector', 'phosphor']);
const VALID_TOGGLES = new Set(['on', 'off']);
const VALID_LOCALES = new Set(['ko', 'en', 'ja']);

const UI_SCALE_MIN = 0.85;
const UI_SCALE_MAX = 1.55;
const DEFAULT_MAC_SCALE = 1;
const DEFAULT_HUD_SCALE = 1.15;

const ALLOWED_PRODUCTION_ORIGINS = new Set([
  'https://www.seonology.com',
  'https://seonology.com',
]);

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1']);

function normalizeToken(value) {
  if (typeof value !== 'string') return '';
  return value.trim().toLowerCase();
}

function parseEnum(value, allowed) {
  const token = normalizeToken(value);
  return allowed.has(token) ? token : null;
}

function parseScale(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return null;
  return Math.min(UI_SCALE_MAX, Math.max(UI_SCALE_MIN, numeric));
}

function parseStrictOrigin(origin) {
  if (typeof origin !== 'string' || origin.trim() === '') return null;
  let parsed;
  try {
    parsed = new URL(origin);
  } catch {
    return null;
  }
  if (parsed.origin !== origin) return null;
  if (parsed.username || parsed.password) return null;
  return parsed;
}

function isLocalHttpOrigin(origin) {
  const parsed = parseStrictOrigin(origin);
  if (!parsed) return false;
  return parsed.protocol === 'http:' && LOCAL_HOSTNAMES.has(parsed.hostname);
}

// Reads `?embed=1&tool=<id>` from a query string. The tool id is returned as given
// (trimmed) so an unknown id can be reported back to the embedding page verbatim.
export function readEmbedRequest(search = '') {
  const params = new URLSearchParams(search);
  const embed = EMBED_FLAGS.has(String(params.get('embed') ?? '').trim().toLowerCase());
  if (!embed) return null;
  return Object.freeze({ toolId: String(params.get('tool') ?? '').trim() });
}

export function currentEmbedRequest() {
  if (typeof window === 'undefined') return null;
  return readEmbedRequest(window.location.search);
}

export function readEmbedTheme(search = '', fallbackColorMode = 'light') {
  const params = new URLSearchParams(search);
  const uiTheme = parseEnum(params.get('uiTheme'), VALID_UI_THEMES) ?? 'mac';
  const explicitAppearance = parseEnum(params.get('appearance'), VALID_APPEARANCES);
  const normalizedFallback = parseEnum(fallbackColorMode, VALID_APPEARANCES) ?? 'light';
  const appearance = uiTheme === 'hud' ? 'dark' : (explicitAppearance ?? normalizedFallback);
  const hudSpectrum = parseEnum(params.get('hudSpectrum'), VALID_HUD_SPECTRUMS) ?? 'cobalt';
  const defaultScale = uiTheme === 'hud' ? DEFAULT_HUD_SCALE : DEFAULT_MAC_SCALE;
  const uiScale = parseScale(params.get('uiScale')) ?? defaultScale;
  const hudMotion = parseEnum(params.get('hudMotion'), VALID_TOGGLES) ?? 'on';
  const hudGlass = parseEnum(params.get('hudGlass'), VALID_TOGGLES) ?? 'on';
  const locale = parseEnum(params.get('locale'), VALID_LOCALES) ?? 'ko';
  const hasExplicitAppearance = uiTheme === 'hud' || explicitAppearance !== null;

  return Object.freeze({
    uiTheme,
    appearance,
    hudSpectrum,
    uiScale,
    hudMotion,
    hudGlass,
    locale,
    hasExplicitAppearance,
  });
}

export function mergeEmbedThemePayload(prev, payload) {
  const base = prev && typeof prev === 'object' ? prev : readEmbedTheme('', 'light');
  if (!payload || typeof payload !== 'object') {
    return Object.freeze({ ...base });
  }

  const nextUiTheme = parseEnum(payload.uiTheme, VALID_UI_THEMES) ?? base.uiTheme ?? 'mac';
  const nextAppearanceParam = parseEnum(payload.appearance, VALID_APPEARANCES);
  const baseAppearance = parseEnum(base.appearance, VALID_APPEARANCES) ?? 'light';
  const nextAppearance = nextUiTheme === 'hud' ? 'dark' : (nextAppearanceParam ?? baseAppearance);
  const nextHudSpectrum = parseEnum(payload.hudSpectrum, VALID_HUD_SPECTRUMS) ?? base.hudSpectrum ?? 'cobalt';
  const nextScale = parseScale(payload.uiScale) ?? base.uiScale ?? (nextUiTheme === 'hud' ? DEFAULT_HUD_SCALE : DEFAULT_MAC_SCALE);
  const nextHudMotion = parseEnum(payload.hudMotion, VALID_TOGGLES) ?? base.hudMotion ?? 'on';
  const nextHudGlass = parseEnum(payload.hudGlass, VALID_TOGGLES) ?? base.hudGlass ?? 'on';
  const nextLocale = parseEnum(payload.locale, VALID_LOCALES) ?? base.locale ?? 'ko';
  const hasExplicitAppearance = Boolean(
    base.hasExplicitAppearance || nextUiTheme === 'hud' || nextAppearanceParam !== null,
  );

  return Object.freeze({
    uiTheme: nextUiTheme,
    appearance: nextAppearance,
    hudSpectrum: nextHudSpectrum,
    uiScale: nextScale,
    hudMotion: nextHudMotion,
    hudGlass: nextHudGlass,
    locale: nextLocale,
    hasExplicitAppearance,
  });
}

export function isAllowedParentOrigin(origin, currentOrigin = '') {
  const parsed = parseStrictOrigin(origin);
  if (!parsed) return false;

  if (parsed.protocol === 'https:' && ALLOWED_PRODUCTION_ORIGINS.has(parsed.origin)) {
    return true;
  }

  if (isLocalHttpOrigin(currentOrigin) && isLocalHttpOrigin(origin)) {
    return true;
  }

  return false;
}

export function resolveParentOrigin(browserWindow = globalThis.window) {
  if (!browserWindow) return null;

  const currentOrigin = typeof browserWindow.location?.origin === 'string'
    ? browserWindow.location.origin
    : '';

  const ancestorOrigins = browserWindow.location?.ancestorOrigins;
  if (ancestorOrigins && typeof ancestorOrigins.length === 'number') {
    for (let i = 0; i < ancestorOrigins.length; i += 1) {
      const candidate = ancestorOrigins[i];
      if (isAllowedParentOrigin(candidate, currentOrigin)) {
        return candidate;
      }
    }
  }

  const referrer = browserWindow.document?.referrer;
  if (typeof referrer === 'string' && referrer.trim() !== '') {
    try {
      const referrerOrigin = new URL(referrer).origin;
      if (isAllowedParentOrigin(referrerOrigin, currentOrigin)) {
        return referrerOrigin;
      }
    } catch {
      return null;
    }
  }

  return null;
}

const DARK_QUERY = '(prefers-color-scheme: dark)';

export function readPreferredColorMode(matchMedia = globalThis.matchMedia) {
  if (typeof matchMedia !== 'function') return 'light';
  return matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

export function subscribePreferredColorMode(onChange, matchMedia = globalThis.matchMedia) {
  if (typeof matchMedia !== 'function') return () => {};
  const query = matchMedia(DARK_QUERY);
  query.addEventListener?.('change', onChange);
  return () => query.removeEventListener?.('change', onChange);
}
