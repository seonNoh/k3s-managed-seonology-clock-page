// 날씨 연동 배경 효과 캔버스 엔진.
// 출처: clock-seonology-proposals/proposals/01-sonoma-ambient-island/weather-fx.js (연출 값은 그대로 옮김).
// 시안과 다른 점: window 전역·localStorage 키를 쓰지 않고(선호값은 prefs.weatherEffect),
// 밝은 테마 여부를 문서 속성이 아니라 setLight() 로 받고, 크기를 캔버스 박스에서 읽어
// 전체 화면 레이어와 설정 화면 미리보기가 같은 렌더러를 쓴다.

export const STATES = Object.freeze(['clear', 'cloudy', 'rain', 'snow', 'typhoon']);

export const LABELS = Object.freeze({
  ko: Object.freeze({ auto: '날씨 연동(자동)', off: '기존 배경', clear: '맑음', cloudy: '흐림', rain: '비', snow: '눈', typhoon: '태풍' }),
  ja: Object.freeze({ auto: '自動（天気連動）', off: '標準', clear: '晴れ', cloudy: '曇り', rain: '雨', snow: '雪', typhoon: '台風' }),
  en: Object.freeze({ auto: 'Auto (weather)', off: 'Default', clear: 'Clear', cloudy: 'Cloudy', rain: 'Rain', snow: 'Snow', typhoon: 'Typhoon' }),
});

const clamp = (n) => Math.max(0, Math.min(1, n));
const numeric = (v) => (typeof v === 'number' || (typeof v === 'string' && v.trim())) && Number.isFinite(+v);

// WMO weather_code -> 상태와 강도 (시안 표)
const wmo = {
  clear: { 0: 1, 1: 0.8 },
  cloudy: { 2: 0.5, 3: 0.85, 45: 0.75, 48: 1 },
  rain: {
    51: 0.15, 53: 0.25, 55: 0.4, 56: 0.2, 57: 0.4, 61: 0.35, 63: 0.65, 65: 1,
    66: 0.4, 67: 0.9, 80: 0.45, 81: 0.75, 82: 1, 95: 0.8, 96: 0.9, 97: 1, 99: 1,
  },
  snow: { 71: 0.35, 73: 0.65, 75: 1, 77: 0.45, 85: 0.5, 86: 0.95 },
};
const byCode = (code) => numeric(code) && STATES.find((s) => wmo[s]?.[+code] !== undefined);

// 폭풍 경보 판정 (시안 hasStorm). 정규화된 JMA 경보 본문(areaTypes[].areas[].warnings[]) 또는 headlineText 를 본다.
export function hasStorm(w, areaCode) {
  if (!w || w.active === false || /解除|発表警報・注意報はなし|해제|cancel/i.test(w.status)) return false;
  if (Array.isArray(w)) return w.some((item) => hasStorm(item, areaCode));
  if (w.areaTypes?.length) {
    return w.areaTypes.some((type) => type.areas?.some((a) =>
      (!areaCode || String(a.code) === String(areaCode)) && hasStorm(a.warnings, areaCode)));
  }
  if (w.warnings) return hasStorm(w.warnings, areaCode);
  if (w.code != null && ['05', '5', '35'].includes(String(w.code))) return w.status !== '';
  const text = String(w.headlineText ?? w.name ?? w.ja ?? w.ko ?? w.en ?? w);
  return text.split(/[。\n]/).some((line) =>
    /暴風(?:特別)?警報|태풍경보|typhoon warning/i.test(line) &&
    !/解除|発表なし|可能性|切り替え|해제|cancel/i.test(line));
}

// 신호(WMO 코드·낮밤·풍속 m/s·폭풍경보) -> 장면 { state, intensity, isNight, windMs }.
// 시안 fromWeather 의 규칙: 폭풍경보가 있거나, 비 상태에서 풍속 17.2m/s 이상이면 태풍.
export function describeWeather({ code, isDay, windSpeed, warningStorm, now = new Date() } = {}) {
  const minutes = now.getHours() * 60 + now.getMinutes();
  const isNight = typeof isDay === 'boolean' ? !isDay : (isDay != null && numeric(isDay) ? +isDay === 0 : minutes < 360 || minutes >= 1080);
  const windMs = numeric(windSpeed) ? Math.max(0, +windSpeed) : 0;
  let state = byCode(code) || 'cloudy';
  let intensity = wmo[state]?.[+code] ?? 0.65;
  if (warningStorm || (state === 'rain' && windMs >= 17.2)) {
    state = 'typhoon';
    intensity = Math.max(0.75, intensity, clamp(windMs / 30));
  }
  return { state, intensity, isNight, windMs };
}

const tau = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (n) => n * n * (3 - 2 * n);
const wrap = (x, width) => ((x % width) + width) % width;
const random = Math.random;

// 이어 붙여도 이음새가 없는 알파 텍스처. 한 번만 만들어 모든 캔버스가 공유한다.
function cloudMap() {
  const map = new ImageData(512, 192);
  const values = new Float32Array(512 * 192);
  for (let step = 64; step >= 2; step /= 2) {
    const cols = 512 / step;
    const grid = Float32Array.from({ length: cols * (1 + Math.ceil(192 / step)) }, random);
    const weight = 0.48 * Math.pow(step / 64, 0.75);
    for (let y = 0; y < 192; y++) {
      const row = Math.floor(y / step) * cols;
      const fy = smooth((y % step) / step);
      for (let x = 0; x < 512; x++) {
        const i = Math.floor(x / step);
        const a = row + i;
        const b = row + ((i + 1) % cols);
        const fx = smooth((x % step) / step);
        values[y * 512 + x] += weight * mix(mix(grid[a], grid[b], fx), mix(grid[a + cols], grid[b + cols], fx), fy);
      }
    }
  }
  for (let i = 0; i < values.length; i++) {
    const y = Math.floor(i / 512) / 192;
    const density = smooth(clamp((values[i] - 0.31) * 3.4));
    const shade = 145 + density * 78;
    map.data.set([shade, shade + 12, shade + 27, 255 * density * Math.sin(y * Math.PI) ** 2], i * 4);
  }
  return createImageBitmap(map);
}

let cloudsPromise = null;
function sharedClouds() {
  if (!cloudsPromise) {
    cloudsPromise = cloudMap().catch(() => { cloudsPromise = null; return null; });
  }
  return cloudsPromise;
}

// zoom: 논리 좌표 = 박스 크기 / zoom (미리보기는 시안의 0.64 배율). floor: 입자 수 하한(전체 화면 110, 미리보기 24).
function renderer(canvas, { zoom, floor, measure }) {
  const ctx = canvas.getContext('2d');
  let width = 0, height = 0, scale = 1, light = false, clouds = null;
  const points = [];
  const splashes = [];
  const count = (n) => Math.round(n * scale);

  function resize() {
    const box = measure();
    if (!(box.width > 0 && box.height > 0)) { width = 0; height = 0; return; }
    width = box.width / zoom;
    height = box.height / zoom;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, 0, 0);
    scale = Math.min(2.5, (width * height) / (1440 * 900));
    while (points.length < Math.max(floor, count(670))) {
      points.push({
        x: random(), y: random(), depth: random(), phase: random() * tau,
        floor: 0.91 + random() * 0.09, drops: [{ x: random(), y: random() }, { x: random(), y: random() }],
      });
    }
    splashes.length = 0;
  }

  function wash(color, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, width, height);
  }

  function sun(t, a) {
    const x = width * (0.88 + 0.01 * Math.sin(t * 0.13)), y = height * 0.055;
    const r = Math.min(width * 0.84, Math.max(width * 0.41, height * 0.55));
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, 'rgba(255,249,219,1)');
    glow.addColorStop(0.08, 'rgba(255,223,163,.92)');
    glow.addColorStop(0.34, 'rgba(255,191,103,.48)');
    glow.addColorStop(1, 'rgba(255,191,103,0)');
    ctx.globalAlpha = a;
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.14 + 0.04 * Math.sin(t * 0.17));
    for (const angle of [0.03, 0.28, 0.39, 0.72, 0.94]) {
      ctx.save();
      ctx.rotate(angle);
      const ray = ctx.createLinearGradient(0, 0, 0, r);
      ray.addColorStop(0, 'rgba(255,249,219,.055)');
      ray.addColorStop(1, 'rgba(255,223,163,0)');
      ctx.fillStyle = ray;
      for (let i = 1; i <= 6; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-r * 0.015 * i, r);
        ctx.lineTo(r * 0.015 * i, r);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // 전체 레이어를 흐리게 하는 대신 초점 깊이 3단계의 부드러운 가장자리를 캐시한다.
  const flakes = new Map();
  function flake(depth) {
    const key = depth + (light ? 3 : 0);
    if (flakes.has(key)) return flakes.get(key);
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 64;
    const brush = sprite.getContext('2d');
    const g = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#ffffff');
    g.addColorStop([0.55, 0.48, 0.21][depth], '#f4f8ff');
    g.addColorStop(0.65, light ? 'rgba(36,43,52,.20)' : 'rgba(244,248,255,.30)');
    g.addColorStop(1, light ? 'rgba(36,43,52,0)' : 'rgba(244,248,255,0)');
    brush.fillStyle = g;
    brush.fillRect(0, 0, 64, 64);
    flakes.set(key, sprite);
    return sprite;
  }

  function snowfall(t, a, wind) {
    const n = Math.max(floor, count(290));
    for (let i = 0; i < n; i++) {
      const p = points[i], z = p.depth ** 2;
      const r = 2.4 + 11 * z;
      const drift = Math.sin(p.phase + t * (0.74 + 0.46 * z)) * (18 + 38 * z);
      const x = wrap(p.x * width + drift + t * (4 + Math.min(18, wind) * 2) * (0.55 + z), width + 32) - 16;
      const fall = wrap(p.y + (t * (36 + z * 84)) / (height + 32), 1);
      const y = (1 - (1 - fall) ** 1.45) * (height + 32) - 16;
      ctx.globalAlpha = a * (0.64 + 0.35 * z);
      ctx.drawImage(flake(z < 0.22 ? 0 : z < 0.7 ? 1 : 2), x - r, y - r, 2 * r, 2 * r);
    }
  }

  function stars(t, a) {
    for (let i = 0; i < count(185); i++) {
      const p = points[i], z = p.depth ** 2;
      const x = p.x * width, y = p.y * height, r = 0.48 + 1.04 * z;
      ctx.globalAlpha = a * (0.55 + 0.25 * Math.sin(t * 0.88 + p.phase));
      ctx.fillStyle = '#f4f8ff';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, tau);
      if (light) {
        ctx.strokeStyle = 'rgba(36,43,52,.42)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.fill();
      if (z > 0.74) {
        ctx.globalAlpha *= 0.14;
        ctx.beginPath();
        ctx.arc(x, y, 2.1 * r, 0, tau);
        ctx.fill();
      }
    }
  }

  function overcast(t, a, wind, storm) {
    wash('#0b0e13', a * (storm ? 0.42 : 0.16));
    if (!clouds) return;
    const span = Math.max(width, height * 1.35);
    const velocity = storm ? 65 + wind : 6 + wind * 0.5;
    for (let i = 0; i < 2; i++) {
      const x = wrap(t * velocity * (i ? 1.6 : 1) + span * 0.4 * i, span);
      const h = height * (i ? 0.69 : 0.91);
      const y = height * (i ? 0.01 : -0.32);
      ctx.globalAlpha = a * (storm ? 0.24 : light ? 0.5 : 0.29);
      ctx.drawImage(clouds, x - span, y, span, h);
      ctx.drawImage(clouds, x, y, span, h);
    }
  }

  function rain(t, dt, a, wind, amount, storm) {
    const gust = (0.5 + 0.5 * Math.sin((t * tau) / 4.8)) ** 3;
    const vx = storm ? 1100 + 20 * wind + 860 * gust : 145 + 24 * wind;
    const vy = storm ? 355 - 115 * gust : 830;
    const n = count((storm ? 670 : 460) * (0.12 + 0.88 * amount));
    const pad = storm ? 128 : 36;
    const color = light ? '#242b34' : '#eaeef2';
    ctx.strokeStyle = color;
    for (let k = 0; k < 3; k++) {
      const depth = 0.65 + k * 0.25;
      const trail = (storm ? 0.032 : 0.021) * depth;
      ctx.lineWidth = 0.65 + k * 0.32;
      ctx.globalAlpha = a * (0.17 + 0.105 * k);
      ctx.beginPath();
      for (let i = k; i < n; i += 3) {
        const p = points[i];
        const drop = p.drops[storm ? 1 : 0];
        const speed = depth + 0.18 * p.depth;
        const bottom = storm ? height + pad : height * p.floor;
        drop.x = wrap(drop.x + (vx * speed * dt) / (width + pad * 2), 1);
        drop.y += (vy * speed * dt) / (bottom + pad);
        const x = drop.x * (width + pad * 2) - pad;
        if (drop.y >= 1) {
          drop.y %= 1;
          if (!storm && k === 2 && splashes.length < count(54)) {
            splashes.push({ x, y: bottom, start: t });
          }
        }
        const y = drop.y * (bottom + pad) - pad;
        ctx.moveTo(x, y);
        ctx.lineTo(x - vx * trail * speed, y - vy * trail * speed);
      }
      ctx.stroke();
    }
    if (storm) return;
    ctx.lineWidth = 1;
    for (let i = splashes.length - 1; i >= 0; i--) {
      const s = splashes[i], u = (t - s.start) / 0.24;
      if (u >= 1) { splashes.splice(i, 1); continue; }
      ctx.globalAlpha = a * 0.55 * (1 - u);
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, 1 + 9 * u, 0.5 + 1.8 * u, 0, 0, tau);
      const h = 22 * u * (1 - u);
      ctx.moveTo(s.x - 8 * u, s.y - h);
      ctx.lineTo(s.x - 8 * u - 1, s.y - h - 1);
      ctx.moveTo(s.x + 10 * u, s.y - h);
      ctx.lineTo(s.x + 10 * u + 1, s.y - h - 1);
      ctx.stroke();
    }
  }

  function paint(layers, t, dt) {
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    for (const { key, alpha, intensity, windMs } of layers) {
      if (alpha <= 0) continue;
      const a = alpha * (0.38 + 0.62 * intensity);
      const wind = Math.min(50, windMs);
      if (key === 'clear') sun(t, a);
      if (key === 'night' || key === 'snow') {
        wash('#171f28', a * (key === 'night' ? (light ? 0.38 : 0.21) : (light ? 0.19 : 0.08)));
        if (key === 'snow') snowfall(t, a, wind);
        else stars(t, a);
      }
      if (key === 'cloudy' || key === 'typhoon') overcast(t, a, wind, key === 'typhoon');
      if (key === 'rain') wash('#171f28', a * 0.17);
      if (key === 'rain' || key === 'typhoon') rain(t, dt, alpha, wind, intensity, key === 'typhoon');
    }
  }

  function prepare(redraw) {
    sharedClouds().then((bitmap) => {
      if (bitmap) { clouds = bitmap; redraw(); }
    });
  }

  return {
    resize,
    paint,
    prepare,
    setLight(value) { light = Boolean(value); },
    dispose() { clouds = null; },
  };
}

// 캔버스 하나에 장면을 그리는 엔진.
// options: { state, intensity, isNight, windMs, paused, light, fade, zoom, floor }
// 반환: { setState(state, opts), setPaused(bool), setLight(bool), destroy({ fade }) }
export function createWeatherEngine(canvas, options = {}) {
  const zoom = options.zoom ?? 1;
  const view = renderer(canvas, {
    zoom,
    floor: options.floor ?? 110,
    measure: () => ({
      width: canvas.clientWidth || (zoom === 1 ? window.innerWidth : 0),
      height: canvas.clientHeight || (zoom === 1 ? window.innerHeight : 0),
    }),
  });
  const motion = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false, addEventListener() {}, removeEventListener() {} };
  let paused = Boolean(options.paused);
  let frame = 0, last = null, time = 0, elapsed = 1;
  let layers = [], target;
  let destroyed = false;

  view.setLight(options.light);

  const draw = (dt) => view.paint(layers, time, dt);
  const blocked = () => paused || document.hidden || motion.matches;

  function schedule() {
    if (!frame && !blocked() && !destroyed) frame = requestAnimationFrame(tick);
  }

  function tick(stamp) {
    frame = 0;
    if (blocked() || destroyed) return;
    const dt = last === null ? 0 : Math.min(0.1, (stamp - last) / 1000);
    last = stamp;
    time += dt;
    if (elapsed < 1) {
      elapsed = Math.min(1, elapsed + dt / 0.6);
      const progress = smooth(elapsed);
      for (const layer of layers) {
        const selected = layer.key === target.key;
        layer.alpha = mix(layer.startAlpha, selected ? 1 : 0, progress);
        if (selected) {
          layer.intensity = mix(layer.startIntensity, target.intensity, progress);
          layer.windMs = mix(layer.startWind, target.windMs, progress);
        }
      }
      if (elapsed === 1) layers = [{ ...target, alpha: 1 }];
    }
    draw(dt);
    schedule();
  }

  function sync() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    last = null;
    canvas.classList.toggle('is-paused', paused);
    if (motion.matches && target) {
      elapsed = 1;
      layers = [{ ...target, alpha: 1 }];
    }
    if (!document.hidden && (!paused || motion.matches)) draw(0);
    schedule();
  }

  function setState(state, opts = {}) {
    if (!STATES.includes(state)) throw new RangeError('Unknown weather state');
    const key = state === 'clear' && opts.isNight ? 'night' : state;
    const intensity = numeric(opts.intensity) ? clamp(+opts.intensity) : 0.8;
    const windMs = numeric(opts.windMs) ? Math.max(0, +opts.windMs) : state === 'typhoon' ? 21 : 4;
    if (target?.key === key && target.intensity === intensity && target.windMs === windMs) return;
    target = { key, intensity, windMs };
    if (!layers.length || blocked()) {
      elapsed = 1;
      layers = [{ ...target, alpha: 1 }];
      sync();
      return;
    }
    layers = layers.filter((l) => l.alpha > 0);
    if (!layers.some((l) => l.key === key)) layers.push({ ...target, alpha: 0 });
    for (const l of layers) {
      l.startAlpha = l.alpha;
      l.startWind = l.windMs;
      l.startIntensity = l.intensity;
    }
    elapsed = 0;
    schedule();
  }

  function resize() {
    view.resize();
    if (paused) draw(0);
    sync();
  }

  function setPaused(value) {
    if (paused !== Boolean(value)) { paused = Boolean(value); sync(); }
  }

  function setLight(value) {
    view.setLight(value);
    if (paused || motion.matches) draw(0);
  }

  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  observer?.observe(canvas);
  if (!observer) window.addEventListener('resize', resize);
  motion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);

  function destroy({ fade = false } = {}) {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(frame);
    observer?.disconnect();
    if (!observer) window.removeEventListener('resize', resize);
    motion.removeEventListener('change', sync);
    document.removeEventListener('visibilitychange', sync);
    view.dispose();
    if (fade && !motion.matches && canvas.isConnected && typeof canvas.animate === 'function') {
      canvas.classList.remove('v2-wfx');
      canvas.classList.add('v2-wfx-retiring');
      try {
        canvas.animate([{ opacity: getComputedStyle(canvas).opacity }, { opacity: 0 }], 600)
          .finished.then(() => canvas.remove(), () => canvas.remove());
      } catch { canvas.remove(); }
    } else {
      canvas.remove();
    }
  }

  view.resize();
  if (options.state) setState(options.state, options);
  if (paused) draw(0);
  if (options.fade && !motion.matches && canvas.isConnected && typeof canvas.animate === 'function') {
    try { canvas.animate([{ opacity: 0 }, { opacity: getComputedStyle(canvas).opacity }], 600); } catch { /* 페이드만 생략 */ }
  }
  view.prepare(() => { if (paused || motion.matches) draw(0); });

  return { setState, setPaused, setLight, destroy };
}
