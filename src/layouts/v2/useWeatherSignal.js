// 메뉴바 칩과 날씨 배경 효과가 함께 쓰는 실시간 날씨 신호.
// 운영 src/components/Weather.jsx 의 흐름을 따른다: geolocation -> 역지오코딩 -> 일본이면 JMA 사무소 코드, 아니면 Open-Meteo,
// 위치를 못 얻으면 서울 좌표로 폴백. 모듈 단위 공유 저장소라서 몇 곳에서 불러도 요청은 한 번만 나간다.
//
// 반환: { status: 'loading'|'ready'|'error', temperature, code, condition: 'clear'|'cloudy'|'rain'|'snow'|'typhoon'|null,
//         isDay, windSpeed(m/s), aqi, warningStorm, source: 'JMA'|'Open-Meteo'|null, place }
import { useSyncExternalStore } from 'react';
import { API_BASE, apiFetch } from '../../api/client.js';
import { resolveJmaOffice } from '../../utils/jmaArea.js';
import { describeWeather, hasStorm } from './weatherFx.js';

const SEOUL = { lat: 37.5665, lon: 126.978, name: '서울' };
const REFRESH_MS = 10 * 60 * 1000; // 날씨·대기질 갱신
const RETRY_MS = 60 * 1000;        // 실패 후 재시도
const WARNING_POLL_MS = 60 * 1000; // 경보 점검(SSE 가 열려 있으면 서버가 1분 폴링 후 변경 시에만 보낸다)
const STOP_GRACE_MS = 3000;        // 구독자가 0 이 된 뒤 정리를 미루는 시간(화면 전환·StrictMode 재구독에서 재요청 방지)

const EMPTY = Object.freeze({
  status: 'loading', temperature: null, code: null, condition: null, isDay: true,
  windSpeed: null, aqi: null, warningStorm: false, source: null, place: null,
});

let snapshot = EMPTY;
const listeners = new Set();
let started = false;
let stopTimer = 0;
let refreshTimer = 0;
let warningTimer = 0;
let lastOkAt = 0;
let generation = 0;
let eventSource = null;
let sseOffice = null;
let office = null;
let stormOffice = null;
let inflight = false;

function publish(patch) {
  const next = { ...snapshot, ...patch };
  next.condition = next.code == null
    ? null
    : describeWeather({ code: next.code, isDay: next.isDay, windSpeed: next.windSpeed, warningStorm: next.warningStorm }).state;
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function getSnapshot() { return snapshot; }
function getServerSnapshot() { return EMPTY; }

function getPosition() {
  return new Promise((resolve) => {
    const fallback = () => resolve(SEOUL);
    if (typeof navigator === 'undefined' || !navigator.geolocation) { fallback(); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude, name: null }),
      fallback,
      { timeout: 10000, maximumAge: REFRESH_MS },
    );
  });
}

async function readJson(settled) {
  if (settled.status !== 'fulfilled' || !settled.value.ok) return null;
  try { return await settled.value.json(); } catch { return null; }
}

function closeStream() {
  if (eventSource) { eventSource.close(); eventSource = null; }
  sseOffice = null;
}

function applyWarning(body) {
  publish({ warningStorm: hasStorm(body) });
}

function openStream(code) {
  if (eventSource && sseOffice === code) return;
  closeStream();
  if (stormOffice !== code) { stormOffice = code; publish({ warningStorm: false }); }
  if (!code || typeof EventSource === 'undefined') return;
  const es = new EventSource(`${API_BASE}/api/jma/warning/stream?code=${code}`);
  es.addEventListener('warning', (e) => {
    try { applyWarning(JSON.parse(e.data)); } catch { /* 형식 오류는 무시 */ }
  });
  es.onerror = () => { /* 브라우저가 자동 재연결한다 */ };
  eventSource = es;
  sseOffice = code;
}

// SSE 가 끊겨 있을 때만 단발 조회로 보충한다.
async function pollWarning() {
  if (!office || (eventSource && eventSource.readyState === 1)) return;
  const code = office;
  try {
    const r = await apiFetch(`${API_BASE}/api/jma/warning?code=${code}`);
    if (r.ok && code === office) applyWarning(await r.json());
  } catch { /* 다음 주기에 재시도 */ }
}

async function load() {
  const run = ++generation;
  const pos = await getPosition();
  if (run !== generation || !started) return false;
  const { lat, lon } = pos;
  const omUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m,is_day&wind_speed_unit=ms&timezone=auto`;
  const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm10,pm2_5,us_aqi&timezone=auto`;
  const geoUrl = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&addressdetails=1&accept-language=ko`;
  const [omR, aqR, geoR] = await Promise.allSettled([fetch(omUrl), fetch(aqUrl), fetch(geoUrl)]);
  const om = await readJson(omR);
  const aq = await readJson(aqR);
  const geo = await readJson(geoR);
  if (run !== generation || !started) return false;

  if (!om?.current || om.current.weather_code == null) {
    if (snapshot.status !== 'ready') publish({ status: 'error' });
    return false;
  }

  const addr = geo?.address || {};
  const code = resolveJmaOffice(addr, lat, lon);
  office = code;
  const place = addr.city || addr.town || addr.village || addr.county || pos.name || '현재 위치';

  let jmaOk = false;
  if (code) {
    try {
      const r = await apiFetch(`${API_BASE}/api/jma/forecast?code=${code}`);
      jmaOk = r.ok;
    } catch { /* JMA 실패 -> Open-Meteo 로 표기 */ }
    if (run !== generation || !started) return false;
  }

  const cur = om.current;
  publish({
    status: 'ready',
    temperature: Math.round(cur.temperature_2m),
    code: cur.weather_code,
    isDay: cur.is_day == null ? true : Number(cur.is_day) === 1,
    windSpeed: Number.isFinite(+cur.wind_speed_10m) ? +cur.wind_speed_10m : null,
    aqi: aq?.current?.us_aqi ?? null,
    source: jmaOk ? 'JMA' : 'Open-Meteo',
    place,
  });
  openStream(code);
  return true;
}

function scheduleRefresh(delay) {
  clearTimeout(refreshTimer);
  if (!started) return;
  refreshTimer = setTimeout(async () => {
    if (inflight) { scheduleRefresh(RETRY_MS); return; }
    inflight = true;
    let ok = false;
    try { ok = await load(); } catch { ok = false; } finally { inflight = false; }
    if (ok) lastOkAt = Date.now();
    scheduleRefresh(ok ? REFRESH_MS : RETRY_MS);
  }, delay);
}

function onVisibility() {
  if (!started || document.hidden) return;
  if (Date.now() - lastOkAt >= REFRESH_MS) scheduleRefresh(0);
}

function start() {
  if (started) return;
  started = true;
  const age = Date.now() - lastOkAt;
  scheduleRefresh(lastOkAt && age < REFRESH_MS ? REFRESH_MS - age : 0);
  if (snapshot.status === 'ready' && office) openStream(office);
  warningTimer = setInterval(pollWarning, WARNING_POLL_MS);
  document.addEventListener('visibilitychange', onVisibility);
}

function stop() {
  if (!started) return;
  started = false;
  generation += 1;
  clearTimeout(refreshTimer);
  clearInterval(warningTimer);
  document.removeEventListener('visibilitychange', onVisibility);
  closeStream();
}

function subscribe(listener) {
  listeners.add(listener);
  clearTimeout(stopTimer);
  start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearTimeout(stopTimer);
      stopTimer = setTimeout(() => { if (listeners.size === 0) stop(); }, STOP_GRACE_MS);
    }
  };
}

export function useWeatherSignal() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
