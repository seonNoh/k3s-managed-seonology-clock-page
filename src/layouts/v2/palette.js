export const PALETTES = [
  { id: "sapphire", label: { ko: "Sky Sapphire", en: "Sky Sapphire", ja: "Sky Sapphire" }, sub: "코발트 · 아이스 시안", swatches: ["#051129", "#087cf8", "#1ab3f2"] },
  { id: "aurora", label: { ko: "Abyssal Aurora", en: "Abyssal Aurora", ja: "Abyssal Aurora" }, sub: "어비설 틸 · 민트", swatches: ["#04151c", "#0d9488", "#2dd4bf"] },
  { id: "amethyst", label: { ko: "Orchid Dusk", en: "Orchid Dusk", ja: "Orchid Dusk" }, sub: "딥 플럼 · 오키드", swatches: ["#120921", "#9333ea", "#c084fc"] },
  { id: "crimson", label: { ko: "Obsidian Ruby", en: "Obsidian Ruby", ja: "Obsidian Ruby" }, sub: "옵시디언 · 루비", swatches: ["#0d080c", "#e11d48", "#fb7185"] },
  { id: "amber", label: { ko: "Solar Espresso", en: "Solar Espresso", ja: "Solar Espresso" }, sub: "에스프레소 · 앰버", swatches: ["#140e09", "#ea580c", "#f59e0b"] },
  { id: "emerald", label: { ko: "Forest Pine", en: "Forest Pine", ja: "Forest Pine" }, sub: "포레스트 · 에메랄드", swatches: ["#061710", "#059669", "#34d399"] },
  { id: "graphite", label: { ko: "Cyber Lime", en: "Cyber Lime", ja: "Cyber Lime" }, sub: "차콜 · 일렉트릭 라임", swatches: ["#0b0e13", "#65a30d", "#a3e635"] }
];

export const QUICK_ACCENTS = [
  "#1ab3f2", "#3b82f6", "#6366f1", "#a855f7", "#ec4899",
  "#f43f5e", "#f97316", "#eab308", "#10b981", "#14b8a6"
];

export const ZOOM_PRESETS = [
  { val: 1, label: { ko: "크게 (기본 100%)", en: "Large (100%)", ja: "大 (標準 100%)" } },
  { val: 1.08, label: { ko: "더 크게 (108%)", en: "Larger (108%)", ja: "特大 (108%)" } },
  { val: 1.16, label: { ko: "초대형 (116%)", en: "Extra Large (116%)", ja: "最大 (116%)" } }
];

function hexToHsl(hex) {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.slice(1) : "38bdf8";
  const num = parseInt(clean, 16);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function paletteStyle({ uiZoom, palette, accent, colorMode }) {
  const style = { "--s1-zoom": String(uiZoom) };
  if (palette !== "custom") return style;

  const hsl = hexToHsl(accent);
  const h = hsl.h;
  const h2 = (h + 28) % 360;
  if (colorMode === "dark") {
    style["--bg-a"] = "hsl(" + h + " 58% 7%)";
    style["--bg-b"] = "hsl(" + h + " 54% 15%)";
    style["--glow-1"] = "hsla(" + h + ", 88%, 54%, 0.40)";
    style["--glow-2"] = "hsla(" + h2 + ", 86%, 58%, 0.26)";
    style["--glow-3"] = "hsla(" + ((h + 320) % 360) + ", 78%, 55%, 0.20)";
    style["--glass"] = "hsla(" + h + ", 48%, 13%, 0.60)";
    style["--glass-hi"] = "hsla(" + h + ", 52%, 10%, 0.88)";
    style["--edge"] = "hsla(" + h + ", 85%, 74%, 0.25)";
    style["--ink"] = "#f5f8ff";
    style["--muted"] = "rgba(228, 238, 255, 0.78)";
    style["--accent"] = accent;
    style["--accent-2"] = "hsl(" + h + " 82% 46%)";
    style["--accent-ink"] = hsl.l > 52 ? "#06111f" : "#ffffff";
    style["--ck-accent"] = "hsl(" + h + " 92% 76%)";
    style["--cw-dropdown-bg"] = "hsl(" + h + " 52% 11%)";
    style["--cw-code-bg"] = "hsla(" + h + ", 55%, 7%, 0.78)";
  } else {
    style["--bg-a"] = "hsl(" + h + " 68% 90%)";
    style["--bg-b"] = "hsl(" + h + " 65% 97%)";
    style["--glow-1"] = "hsla(" + h + ", 84%, 50%, 0.20)";
    style["--glow-2"] = "hsla(" + h2 + ", 80%, 54%, 0.16)";
    style["--glow-3"] = "hsla(" + ((h + 320) % 360) + ", 72%, 56%, 0.12)";
    style["--glass"] = "rgba(255, 255, 255, 0.74)";
    style["--glass-hi"] = "rgba(255, 255, 255, 0.92)";
    style["--edge"] = "hsla(" + h + ", 72%, 34%, 0.20)";
    style["--ink"] = "hsl(" + h + " 62% 13%)";
    style["--muted"] = "hsla(" + h + ", 52%, 18%, 0.74)";
    style["--accent"] = "hsl(" + h + " 82% 42%)";
    style["--accent-2"] = "hsl(" + h + " 84% 34%)";
    style["--accent-ink"] = "#ffffff";
    style["--ck-accent"] = "hsl(" + h + " 82% 42%)";
    style["--cw-dropdown-bg"] = "#ffffff";
    style["--cw-code-bg"] = "hsl(" + h + " 58% 93%)";
  }
  return style;
}

export function activeSwatches({ palette, accent }) {
  if (palette === "custom") return [accent, "#ffffff", "#0f172a"];
  return (PALETTES.find(item => item.id === palette) ?? PALETTES[0]).swatches;
}
