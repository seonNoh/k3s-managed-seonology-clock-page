import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { usePreferences } from '../../src/hooks/usePreferences.js';
import { usePersistentPreference } from '../../src/hooks/usePersistentPreference.js';
import { activeSwatches, paletteStyle, QUICK_ACCENTS } from '../../src/layouts/v2/palette.js';
import { describe, expect, test, vi } from 'vitest';

import {
  DEFAULT_PREFERENCES,
  PREFERENCE_KEYS,
  normalizePreference,
  readPreference,
  writePreference,
} from '../../src/app/preferences.js';

describe('dashboard preferences', () => {
  test('디자인 기본값은 v2이며 v1 레이아웃은 별도로 유지한다', () => {
    expect(DEFAULT_PREFERENCES).toMatchObject({
      designVersion: 'v2', uiLanguage: 'ko', timeZone: 'local', palette: 'sapphire',
      accent: '#1ab3f2', uiZoom: '1', weatherEffect: 'auto', panelMode: 'panel',
    });
    const storage = { getItem: key => key === 'clock-dashboard-layout' ? 'classic' : null };
    expect(readPreference(storage, 'designVersion')).toBe('v2');
    expect(readPreference(storage, 'layout')).toBe('classic');
    expect(DEFAULT_PREFERENCES.layout).toBe('split');
    expect(DEFAULT_PREFERENCES.colorMode).toBe('light');
    expect(DEFAULT_PREFERENCES.snowEnabled).toBe(true);
  });

  test.each([
    ['designVersion', 'v1', 'v1'],
    ['designVersion', 'classic', 'v2'],
    ['uiLanguage', 'ja', 'ja'],
    ['uiLanguage', 'fr', 'ko'],
    ['timeZone', 'Asia/Seoul', 'Asia/Seoul'],
    ['timeZone', 'JST', 'local'],
    ['palette', 'custom', 'custom'],
    ['palette', 'unknown', 'sapphire'],
    ['accent', '#12ABCD', '#12abcd'],
    ['accent', '#abc', '#1ab3f2'],
    ['accent', '#12345678', '#1ab3f2'],
    ['uiZoom', '1.08', '1.08'],
    ['uiZoom', '1.2', '1'],
    ['weatherEffect', 'off', 'off'],
    ['weatherEffect', 'storm', 'auto'],
    ['panelMode', 'full', 'full'],
    ['panelMode', 'screen', 'panel'],
    ['layout', 'classic', 'classic'],
    ['layout', 'unknown', 'split'],
    ['colorMode', 'dark', 'dark'],
    ['colorMode', 'system', 'light'],
    ['clockTheme', 'ring', 'ring'],
    ['clockTheme', 'missing', 'digital'],
    ['snowEnabled', 'false', false],
    ['snowEnabled', 'true', true],
    ['snowEnabled', 'broken', true],
  ])('%s 값 %s를 허용값으로 정규화한다', (name, value, expected) => {
    expect(normalizePreference(name, value)).toBe(expected);
  });

  test('storage 접근 실패와 손상 값은 안전한 기본값으로 복구한다', () => {
    const throwingStorage = { getItem: vi.fn(() => { throw new Error('blocked'); }) };
    const malformedStorage = { getItem: vi.fn(() => 'not-a-layout') };

    expect(readPreference(throwingStorage, 'layout')).toBe('split');
    expect(readPreference(malformedStorage, 'layout')).toBe('split');
    expect(readPreference(null, 'layout')).toBe('split');
  });

  test('검증된 값만 저장하고 저장 실패는 UI 실행을 중단하지 않는다', () => {
    const storage = { setItem: vi.fn() };
    const throwingStorage = { setItem: vi.fn(() => { throw new Error('quota'); }) };

    expect(writePreference(storage, 'layout', 'classic')).toBe('classic');
    expect(storage.setItem).toHaveBeenCalledWith(PREFERENCE_KEYS.layout, 'classic');
    expect(writePreference(storage, 'layout', 'invalid')).toBe('split');
    expect(writePreference(throwingStorage, 'colorMode', 'dark')).toBe('dark');
  });
});

test('사용자 지정 팔레트의 색상 변수는 기본 팔레트로 돌아가면 사라진다', () => {
  for (const accent of QUICK_ACCENTS) {
    const prefs = { ...DEFAULT_PREFERENCES, palette: 'custom', accent, uiZoom: '1.16' };
    const dark = paletteStyle({ ...prefs, colorMode: 'dark' });
    expect(dark['--accent']).toBe(accent);
    expect(dark['--bg-a']).not.toBe(paletteStyle(prefs)['--bg-a']);
    expect(Object.keys(dark)).toHaveLength(17);
    expect(activeSwatches(prefs)[0]).toBe(accent);
    expect(paletteStyle({ ...prefs, palette: 'aurora' })).toEqual({ '--s1-zoom': '1.16' });
  }
});

test('같은 탭의 구독자와 기존 훅, 다른 탭의 변경 및 초기화를 동기화한다', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.createElement('div');
  const root = createRoot(host);
  function Controls() {
    const [prefs, setPref] = usePreferences();
    const [shape, setShape] = usePersistentPreference('ledShape');
    return createElement('button', {
      onClick: () => shape === 'round' ? setPref('ledShape', 'bar') : setShape('diamond'),
    }, prefs.ledShape, '/', shape, '/');
  }
  function Mirror() {
    const [prefs] = usePreferences();
    return createElement('span', null, prefs.ledShape);
  }
  try {
    await act(() => root.render(createElement('div', null, createElement(Controls), createElement(Mirror))));
    await act(async () => { host.querySelector('button').click(); });
    expect(host.textContent).toBe('bar/bar/bar');
    expect(localStorage.getItem('clock-led-shape')).toBe('bar');
    await act(async () => { host.querySelector('button').click(); });
    expect(host.textContent).toBe('diamond/diamond/diamond');
    await act(() => {
      localStorage.setItem('clock-led-shape', 'square');
      window.dispatchEvent(new StorageEvent('storage', { key: 'clock-led-shape' }));
    });
    expect(host.textContent).toBe('square/square/square');
    await act(() => {
      localStorage.clear();
      window.dispatchEvent(new StorageEvent('storage', { key: null }));
    });
    expect(host.textContent).toBe('round/round/round');
  } finally {
    await act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
