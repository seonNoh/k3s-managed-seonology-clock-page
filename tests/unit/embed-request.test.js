import { describe, expect, it, vi } from 'vitest';

import {
  EMBED_READY_EVENT,
  EMBED_THEME_EVENT,
  isAllowedParentOrigin,
  mergeEmbedThemePayload,
  readEmbedRequest,
  readEmbedTheme,
  readPreferredColorMode,
  resolveParentOrigin,
  subscribePreferredColorMode,
} from '../../src/features/embed/embedRequest.js';

describe('readEmbedRequest', () => {
  it('returns the requested tool id when embed is enabled', () => {
    expect(readEmbedRequest('?embed=1&tool=json')).toEqual({ toolId: 'json' });
    expect(readEmbedRequest('?embed=true&tool=%20cron%20')).toEqual({ toolId: 'cron' });
  });

  it('keeps an empty or unknown tool id so the caller can report it', () => {
    expect(readEmbedRequest('?embed=1')).toEqual({ toolId: '' });
    expect(readEmbedRequest('?embed=1&tool=nope')).toEqual({ toolId: 'nope' });
  });

  it('stays off for the normal dashboard', () => {
    expect(readEmbedRequest('')).toBeNull();
    expect(readEmbedRequest('?tool=json')).toBeNull();
    expect(readEmbedRequest('?embed=0&tool=json')).toBeNull();
  });
});

describe('embed events', () => {
  it('exports the parent-child postMessage event names', () => {
    expect(EMBED_READY_EVENT).toBe('seonology:embed-ready');
    expect(EMBED_THEME_EVENT).toBe('seonology:embed-theme');
  });
});

describe('readEmbedTheme', () => {
  it('defaults to mac theme using fallback color mode', () => {
    expect(readEmbedTheme('', 'light')).toEqual({
      uiTheme: 'mac',
      appearance: 'light',
      hudSpectrum: 'cobalt',
      uiScale: 1,
      hudMotion: 'on',
      hudGlass: 'on',
      locale: 'ko',
      hasExplicitAppearance: false,
    });

    expect(readEmbedTheme('', 'dark')).toEqual({
      uiTheme: 'mac',
      appearance: 'dark',
      hudSpectrum: 'cobalt',
      uiScale: 1,
      hudMotion: 'on',
      hudGlass: 'on',
      locale: 'ko',
      hasExplicitAppearance: false,
    });
  });

  it('forces dark appearance and 1.15 default scale for hud theme', () => {
    expect(readEmbedTheme('?embed=1&uiTheme=hud&appearance=light&hudSpectrum=phosphor&locale=ja', 'light')).toEqual({
      uiTheme: 'hud',
      appearance: 'dark',
      hudSpectrum: 'phosphor',
      uiScale: 1.15,
      hudMotion: 'on',
      hudGlass: 'on',
      locale: 'ja',
      hasExplicitAppearance: true,
    });
  });

  it('parses valid mac appearance, toggles, locale, and clamps uiScale', () => {
    expect(readEmbedTheme('?uiTheme=mac&appearance=dark&hudSpectrum=vector&uiScale=2.5&hudMotion=off&hudGlass=off&locale=en', 'light')).toEqual({
      uiTheme: 'mac',
      appearance: 'dark',
      hudSpectrum: 'vector',
      uiScale: 1.55,
      hudMotion: 'off',
      hudGlass: 'off',
      locale: 'en',
      hasExplicitAppearance: true,
    });

    expect(readEmbedTheme('?uiTheme=hud&uiScale=0.2')).toMatchObject({
      uiTheme: 'hud',
      uiScale: 0.85,
    });
  });

  it('ignores invalid query values and empty scale strings', () => {
    expect(readEmbedTheme('?uiTheme=retro&appearance=sepia&hudSpectrum=neon&uiScale=&hudMotion=maybe&hudGlass=nope&locale=fr', 'dark')).toEqual({
      uiTheme: 'mac',
      appearance: 'dark',
      hudSpectrum: 'cobalt',
      uiScale: 1,
      hudMotion: 'on',
      hudGlass: 'on',
      locale: 'ko',
      hasExplicitAppearance: false,
    });
  });
});

describe('mergeEmbedThemePayload', () => {
  it('merges valid postMessage updates and forces dark for hud', () => {
    const initial = readEmbedTheme('', 'light');
    const hud = mergeEmbedThemePayload(initial, {
      uiTheme: 'hud',
      appearance: 'light',
      hudSpectrum: 'vector',
      uiScale: 1.25,
      hudMotion: 'off',
      hudGlass: 'off',
      locale: 'en',
    });

    expect(hud).toEqual({
      uiTheme: 'hud',
      appearance: 'dark',
      hudSpectrum: 'vector',
      uiScale: 1.25,
      hudMotion: 'off',
      hudGlass: 'off',
      locale: 'en',
      hasExplicitAppearance: true,
    });

    const mac = mergeEmbedThemePayload(hud, {
      uiTheme: 'mac',
      appearance: 'light',
      uiScale: 1,
    });

    expect(mac).toEqual({
      uiTheme: 'mac',
      appearance: 'light',
      hudSpectrum: 'vector',
      uiScale: 1,
      hudMotion: 'off',
      hudGlass: 'off',
      locale: 'en',
      hasExplicitAppearance: true,
    });
  });

  it('preserves previous values when payload fields are invalid or missing', () => {
    const initial = readEmbedTheme('?uiTheme=hud&hudSpectrum=phosphor&uiScale=1.2&locale=ja');
    expect(mergeEmbedThemePayload(initial, null)).toEqual(initial);
    expect(mergeEmbedThemePayload(initial, {
      uiTheme: 'invalid',
      appearance: 'invalid',
      hudSpectrum: 'invalid',
      uiScale: 'NaN',
      hudMotion: 'invalid',
      hudGlass: 'invalid',
      locale: 'xx',
    })).toEqual(initial);
  });

  it('clamps uiScale from postMessage updates', () => {
    const initial = readEmbedTheme('');
    expect(mergeEmbedThemePayload(initial, { uiScale: 0.1 }).uiScale).toBe(0.85);
    expect(mergeEmbedThemePayload(initial, { uiScale: 9 }).uiScale).toBe(1.55);
  });
});

describe('isAllowedParentOrigin', () => {
  it('allows production seonology.com https origins strictly', () => {
    expect(isAllowedParentOrigin('https://seonology.com')).toBe(true);
    expect(isAllowedParentOrigin('https://www.seonology.com')).toBe(true);

    expect(isAllowedParentOrigin('http://seonology.com')).toBe(false);
    expect(isAllowedParentOrigin('https://evil.seonology.com')).toBe(false);
    expect(isAllowedParentOrigin('https://seonology.com.evil.com')).toBe(false);
    expect(isAllowedParentOrigin('https://user:pass@seonology.com')).toBe(false);
    expect(isAllowedParentOrigin('https://seonology.com/path')).toBe(false);
    expect(isAllowedParentOrigin('')).toBe(false);
  });

  it('allows localhost and 127.0.0.1 only when currentOrigin is local http', () => {
    expect(isAllowedParentOrigin('http://localhost:5173', 'http://localhost:4173')).toBe(true);
    expect(isAllowedParentOrigin('http://127.0.0.1:3000', 'http://localhost:4173')).toBe(true);
    expect(isAllowedParentOrigin('http://localhost:5173', 'http://127.0.0.1:4173')).toBe(true);

    expect(isAllowedParentOrigin('http://localhost:5173', 'https://board.seonology.com')).toBe(false);
    expect(isAllowedParentOrigin('http://127.0.0.1:3000', '')).toBe(false);
    expect(isAllowedParentOrigin('https://localhost:5173', 'http://localhost:4173')).toBe(false);
  });
});

describe('resolveParentOrigin', () => {
  it('resolves allowed origin from ancestorOrigins first', () => {
    const fakeWindow = {
      location: {
        origin: 'https://board.seonology.com',
        ancestorOrigins: ['https://www.seonology.com'],
      },
      document: { referrer: 'https://seonology.com/console' },
    };
    expect(resolveParentOrigin(fakeWindow)).toBe('https://www.seonology.com');
  });

  it('falls back to document.referrer when ancestorOrigins is unavailable or empty', () => {
    const fakeWindow = {
      location: { origin: 'https://board.seonology.com' },
      document: { referrer: 'https://seonology.com/tools/json?x=1' },
    };
    expect(resolveParentOrigin(fakeWindow)).toBe('https://seonology.com');
  });

  it('supports local development parent origins when running on localhost', () => {
    const fakeWindow = {
      location: {
        origin: 'http://localhost:4173',
        ancestorOrigins: ['http://127.0.0.1:5173'],
      },
      document: { referrer: '' },
    };
    expect(resolveParentOrigin(fakeWindow)).toBe('http://127.0.0.1:5173');
  });

  it('returns null when no allowed parent origin is present', () => {
    const fakeWindow = {
      location: {
        origin: 'https://board.seonology.com',
        ancestorOrigins: ['https://example.com'],
      },
      document: { referrer: 'https://other.example.com/' },
    };
    expect(resolveParentOrigin(fakeWindow)).toBeNull();
    expect(resolveParentOrigin(null)).toBeNull();
  });
});

describe('preferred color mode', () => {
  it('follows prefers-color-scheme', () => {
    expect(readPreferredColorMode(() => ({ matches: true }))).toBe('dark');
    expect(readPreferredColorMode(() => ({ matches: false }))).toBe('light');
    expect(readPreferredColorMode(undefined)).toBe('light');
  });

  it('subscribes to and releases the media query listener', () => {
    const query = { addEventListener: vi.fn(), removeEventListener: vi.fn() };
    const onChange = vi.fn();
    const unsubscribe = subscribePreferredColorMode(onChange, () => query);
    expect(query.addEventListener).toHaveBeenCalledWith('change', onChange);
    unsubscribe();
    expect(query.removeEventListener).toHaveBeenCalledWith('change', onChange);
  });
});
