// 배경과 카드 사이에 깔리는 날씨 캔버스 레이어와 설정 화면 미리보기.
// mode = prefs.weatherEffect ('auto'|'clear'|'cloudy'|'rain'|'snow'|'typhoon'|'off'), signal = useWeatherSignal()
import { useEffect, useRef } from 'react';
import { createWeatherEngine, describeWeather, LABELS, STATES } from './weatherFx.js';
import { useWeatherSignal } from './useWeatherSignal.js';
import './weather-fx.css';

export const WEATHER_EFFECT_STATES = STATES;
export const WEATHER_EFFECT_LABELS = LABELS;

// mode 와 신호로 그릴 장면을 정한다. 그릴 것이 없으면 null.
//  - 'off': 그리지 않는다(기본 배경은 셸이 그린다).
//  - 'auto': 신호의 condition 을 따른다. 신호가 아직 없으면 그리지 않는다.
//  - 고정 상태: 그 상태로 그리되 낮밤만 신호를 따른다(시안과 같음).
function resolveScene(mode, signal) {
  if (mode === 'off') return null;
  const ready = signal && signal.status === 'ready' && signal.code != null;
  const live = ready
    ? describeWeather({ code: signal.code, isDay: signal.isDay, windSpeed: signal.windSpeed, warningStorm: signal.warningStorm })
    : null;
  if (mode === 'auto' || !STATES.includes(mode)) {
    return live && { state: live.state, intensity: live.intensity, isNight: live.isNight, windMs: live.windMs };
  }
  const isNight = live ? live.isNight : describeWeather({}).isNight;
  return { state: mode, isNight };
}

const sceneKey = (scene) => (scene ? `${scene.state}|${scene.isNight}|${scene.intensity ?? ''}|${scene.windMs ?? ''}` : '');

// host 안에 캔버스를 만들어 엔진을 붙인다. 캔버스는 엔진이 소유하므로 React 노드로 두지 않는다.
function attachEngine(host, className, options) {
  const canvas = document.createElement('canvas');
  canvas.className = className;
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  return createWeatherEngine(canvas, options);
}

export default function WeatherFxLayer({ mode = 'auto', signal, colorMode = 'dark', paused = false, fade = false }) {
  const hostRef = useRef(null);
  const engineRef = useRef(null);
  const latest = useRef({});
  const scene = resolveScene(mode, signal);
  const active = Boolean(scene);
  const light = colorMode === 'light';
  const everActive = useRef(active);
  const unmounting = useRef(false);

  // 선언 순서상 가장 먼저 정리되도록 맨 앞에 둔다. 화면을 떠날 때는 페이드 없이 바로 지운다.
  useEffect(() => {
    unmounting.current = false;
    return () => { unmounting.current = true; };
  }, []);

  useEffect(() => { latest.current = { scene, paused, light, fade }; });

  // 엔진 생성과 해제. 처음부터 그릴 수 있었던 경우가 아니면(신호가 늦게 도착, 모드 전환) 서서히 나타낸다.
  useEffect(() => {
    if (!active || !hostRef.current) return undefined;
    const { scene: s, paused: p, light: l, fade: f } = latest.current;
    const engine = attachEngine(hostRef.current, 'v2-wfx', {
      state: s.state, intensity: s.intensity, isNight: s.isNight, windMs: s.windMs,
      paused: p, light: l, fade: f || !everActive.current,
    });
    engineRef.current = engine;
    return () => {
      engineRef.current = null;
      engine.destroy({ fade: !unmounting.current });
    };
  }, [active]);

  useEffect(() => {
    if (active) everActive.current = true;
  }, [active]);

  const key = sceneKey(scene);
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !scene) return;
    engine.setState(scene.state, scene);
    // key 가 scene 의 모든 필드를 담고 있어 scene 객체 자체는 의존성에서 뺀다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => { engineRef.current?.setPaused(paused); }, [paused, active]);
  useEffect(() => { engineRef.current?.setLight(light); }, [light, active]);

  return <div ref={hostRef} className="v2-wfx-host" aria-hidden="true" />;
}

// 설정 화면 카드 안의 작은 미리보기. state 는 WEATHER_EFFECT_STATES 중 하나이거나 'auto'.
export function WeatherFxPreview({ state = 'clear', colorMode = 'dark' }) {
  const signal = useWeatherSignal();
  const hostRef = useRef(null);
  const engineRef = useRef(null);
  const scene = resolveScene(state, signal);
  const active = Boolean(scene);
  const light = colorMode === 'light';
  const latest = useRef({});

  useEffect(() => { latest.current = { scene, light }; });

  useEffect(() => {
    if (!active || !hostRef.current) return undefined;
    const { scene: s, light: l } = latest.current;
    const engine = attachEngine(hostRef.current, 'v2-wfx-preview', {
      state: s.state, intensity: s.intensity, isNight: s.isNight, windMs: s.windMs,
      light: l, zoom: 0.64, floor: 24,
    });
    engineRef.current = engine;
    return () => {
      engineRef.current = null;
      engine.destroy();
    };
  }, [active]);

  const key = sceneKey(scene);
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !scene) return;
    engine.setState(scene.state, scene);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => { engineRef.current?.setLight(light); }, [light, active]);

  return <div ref={hostRef} className="v2-wfx-preview-host" aria-hidden="true" />;
}
