export const PREFERENCE_KEYS = Object.freeze({
  designVersion: 'clock-design-version',
  uiLanguage: 'clock-ui-language',
  timeZone: 'clock-time-zone',
  palette: 'clock-palette',
  accent: 'clock-accent',
  uiZoom: 'clock-ui-zoom',
  weatherEffect: 'clock-weather-effect',
  panelMode: 'clock-panel-mode',
  layout: 'clock-dashboard-layout',
  colorMode: 'clock-color-mode',
  snowEnabled: 'clock-snow-enabled',
  clockTheme: 'clock-theme',
  wordLanguage: 'clock-word-lang',
  ledStyle: 'clock-led-style',
  ledShape: 'clock-led-shape',
  cursorGlow: 'clock-cursor-effect',
  cursorAnimation: 'clock-cursor-anim',
});

export const DEFAULT_PREFERENCES = Object.freeze({
  designVersion: 'v2',
  uiLanguage: 'ko',
  timeZone: 'local',
  palette: 'sapphire',
  accent: '#1ab3f2',
  uiZoom: '1',
  weatherEffect: 'auto',
  panelMode: 'panel',
  layout: 'split',
  colorMode: 'light',
  snowEnabled: true,
  clockTheme: 'digital',
  wordLanguage: 'en',
  ledStyle: 'amber',
  ledShape: 'round',
  cursorGlow: 'indigo',
  cursorAnimation: 'none',
});

const ALLOWED_VALUES = Object.freeze({
  designVersion: new Set(['v2', 'v1']),
  uiLanguage: new Set(['ko', 'en', 'ja']),
  timeZone: new Set(['local', 'Asia/Tokyo', 'Asia/Seoul', 'UTC']),
  palette: new Set(['sapphire', 'aurora', 'amethyst', 'crimson', 'amber', 'emerald', 'graphite', 'custom']),
  uiZoom: new Set(['1', '1.08', '1.16']),
  weatherEffect: new Set(['auto', 'clear', 'cloudy', 'rain', 'snow', 'typhoon', 'off']),
  panelMode: new Set(['panel', 'full']),
  layout: new Set(['split', 'classic']),
  colorMode: new Set(['light', 'dark']),
  clockTheme: new Set([
    'digital', 'analog', 'flip', 'neon', 'binary', 'word',
    'progress', 'swiss', 'matrix', 'dotmatrix', 'ring', 'typography',
  ]),
  wordLanguage: new Set(['en', 'ko', 'ja']),
  ledStyle: new Set(['amber', 'green', 'red', 'cyan', 'blue', 'white']),
  ledShape: new Set(['round', 'square', 'diamond', 'bar', 'segment']),
  cursorGlow: new Set([
    'indigo', 'aurora', 'spotlight', 'warm', 'neon', 'ocean', 'sunset',
    'rose', 'emerald', 'cosmic', 'fire', 'ice', 'glow-none',
  ]),
  cursorAnimation: new Set([
    'none', 'trail', 'comet', 'particles', 'ripple', 'fireflies', 'bubbles',
    'stardust', 'snow', 'magnetic', 'constellation', 'wave', 'spotlight',
  ]),
});

export function normalizePreference(name, value) {
  if (!Object.hasOwn(DEFAULT_PREFERENCES, name)) {
    throw new TypeError(`Unknown preference: ${name}`);
  }

  if (name === 'accent') {
    return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
      ? value.toLowerCase()
      : DEFAULT_PREFERENCES.accent;
  }

  if (name === 'snowEnabled') {
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return DEFAULT_PREFERENCES.snowEnabled;
  }

  return ALLOWED_VALUES[name].has(value) ? value : DEFAULT_PREFERENCES[name];
}

export function readPreference(storage, name) {
  try {
    const value = storage?.getItem(PREFERENCE_KEYS[name]);
    return normalizePreference(name, value);
  } catch {
    return DEFAULT_PREFERENCES[name];
  }
}

// Legacy controls write inside React state updaters. Notify after the updater returns.
const observers = new Set();

export function observePreferenceWrites(observer) {
  observers.add(observer);
  return () => observers.delete(observer);
}

export function writePreference(storage, name, value, { notify = true } = {}) {
  const normalized = normalizePreference(name, value);
  try {
    storage?.setItem(PREFERENCE_KEYS[name], String(normalized));
  } catch {
    // Browsers can disable or exhaust localStorage. The in-memory UI state remains valid.
  }
  if (notify && observers.size) {
    queueMicrotask(() => observers.forEach(observer => observer(storage, name, normalized)));
  }
  return normalized;
}
