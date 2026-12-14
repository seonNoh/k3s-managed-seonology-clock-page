import { useLayoutEffect, useRef } from 'react';
import { CLOCK_TEMPLATES } from '../../features/clock/clockCatalog.js';
import { CURSOR_ANIMATIONS, CURSOR_GLOW_EFFECTS } from '../../features/effects/effectCatalog.js';
import { CLOCK_LABELS, pick } from './i18n.js';
import { Icon } from './icons.jsx';
import { PALETTES, QUICK_ACCENTS, ZOOM_PRESETS } from './palette.js';
import { WEATHER_EFFECT_LABELS, WEATHER_EFFECT_STATES, WeatherFxPreview } from './WeatherFxLayer.jsx';
import './v2-settings.css';

const languages = { ko: '한국어', en: 'English', ja: '日本語' };
const labels = {
  version: ['디자인 버전', 'Design version', 'デザインバージョン'],
  layout: ['v1 레이아웃', 'v1 layout', 'v1 レイアウト'],
  theme: ['화면 모드', 'Appearance', '画面モード'],
  light: ['라이트', 'Light', 'ライト'], dark: ['다크', 'Dark', 'ダーク'],
  palette: ['Sonoma 컬러 팔레트 & 화면 배율 스튜디오', 'Sonoma color palette & display scale', 'Sonoma カラーパレットと表示倍率'],
  hint: ['색상을 고르면 배경과 유리 반사광, 시계, 도식에 바로 적용됩니다.', 'Colors apply instantly to the background, reflections, clock and charts.', '選んだ色は背景、ガラスの反射光、時計、図にすぐに反映されます。'],
  accent: ['사용자 지정 강조색', 'Custom accent', 'アクセントカラー'],
  uiZoom: ['글자 크기', 'Text size', '文字サイズ'],
  effects: ['배경 효과', 'Background effects', '背景エフェクト'],
  weatherEffect: ['날씨 효과', 'Weather effects', '天気エフェクト'],
  snowEnabled: ['기존 배경 눈 내림', 'Snow on default background', '標準背景の雪'],
  true: ['켜기', 'On', 'オン'], false: ['끄기', 'Off', 'オフ'],
  cursorGlow: ['커서 조명', 'Cursor glow', 'カーソルの光'],
  cursorAnimation: ['커서 애니메이션', 'Cursor animation', 'カーソルのアニメーション'],
  none: ['없음', 'None', 'なし'],
  time: ['시간', 'Time', '時刻'], timeZone: ['시간대', 'Time zone', 'タイムゾーン'],
  local: ['기기 시간대', 'Local time', '端末のタイムゾーン'],
  'Asia/Tokyo': ['일본 표준시 JST', 'Tokyo JST', '日本標準時 JST'],
  'Asia/Seoul': ['한국 표준시 KST', 'Seoul KST', '韓国標準時 KST'],
  UTC: ['협정세계시 UTC', 'UTC', '協定世界時 UTC'],
  clockTheme: ['시계 스타일', 'Clock style', '時計のスタイル'],
  wordLanguage: ['워드 클락 언어', 'Word clock language', 'ワードクロックの言語'],
  ledStyle: ['LED 색상', 'LED color', 'LED の色'], ledShape: ['LED 모양', 'LED shape', 'LED の形'],
  amber: ['호박색', 'Amber', 'アンバー'], green: ['초록색', 'Green', '緑'], red: ['빨간색', 'Red', '赤'],
  cyan: ['청록색', 'Cyan', 'シアン'], blue: ['파란색', 'Blue', '青'], white: ['흰색', 'White', '白'],
  round: ['원형', 'Round', '丸'], square: ['사각형', 'Square', '四角'], diamond: ['마름모', 'Diamond', 'ひし形'],
  bar: ['막대', 'Bar', 'バー'], segment: ['7세그먼트', '7-segment', '7セグメント'],
  language: ['언어', 'Language', '言語'],
};

const subtitles = {
  en: ['Cobalt · Ice cyan', 'Abyssal teal · Mint', 'Deep plum · Orchid', 'Obsidian · Ruby', 'Espresso · Amber', 'Forest · Emerald', 'Charcoal · Electric lime'],
  ja: ['コバルト・アイスシアン', 'ディープティール・ミント', 'ディーププラム・オーキッド', '黒曜石・ルビー', 'エスプレッソ・アンバー', 'フォレスト・エメラルド', 'チャコール・ライム'],
};

function Choices({ name, value, options, setPref, title, buttonClass = 's1-mpill' }) {
  return (
    <div role="group" aria-label={title} className="v2-choices">
      {Object.entries(options).map(([id, label]) => {
        const active = String(value) === id;
        return (
          <button type="button" key={id} aria-pressed={active}
            className={active ? buttonClass + ' active' : buttonClass}
            onClick={() => setPref(name, id)}>{label}</button>
        );
      })}
    </div>
  );
}

function PaletteStudio({ prefs, setPref, lang, t }) {
  function selectAccent(hex) {
    setPref('accent', hex);
    setPref('palette', 'custom');
  }
  return (
    <>
      <div className="v2-studio-title">
        <Icon name="palette" size={22} />
        <div><strong>{t('palette')}</strong><span>{t('hint')}</span></div>
      </div>
      <div className="s1-palette-grid">
        {PALETTES.map(({ id, label, sub, swatches }, index) => (
          <button key={id} type="button" aria-pressed={prefs.palette === id}
            className={'s1-pal-card' + (prefs.palette === id ? ' active' : '')}
            onClick={() => setPref('palette', id)}>
            <div>{pick(label, lang)}<div className="v2-subtitle">{subtitles[lang]?.[index] ?? sub}</div></div>
            <div className="s1-pal-swatches">
              {swatches.map(hex => <span key={hex} style={{ background: hex }} />)}
            </div>
          </button>
        ))}
      </div>
      <div className="s1-custom-bar">
        <div className="v2-accents">
          <strong>{t('accent')}</strong>
          <input type="color" value={prefs.accent} aria-label={t('accent')}
            onChange={event => selectAccent(event.target.value)} />
          {QUICK_ACCENTS.map(hex => {
            const active = prefs.palette === 'custom' && prefs.accent === hex;
            return <button key={hex} type="button" title={hex} aria-label={hex} aria-pressed={active}
              className={'s1-accent-dot' + (active ? ' active' : '')}
              style={{ background: hex }} onClick={() => selectAccent(hex)} />;
          })}
        </div>
        <div className="v2-choices">
          <strong>{t('uiZoom')}</strong>
          <Choices name="uiZoom" title={t('uiZoom')} value={prefs.uiZoom} setPref={setPref}
            options={Object.fromEntries(ZOOM_PRESETS.map(({ val, label }) => [val, pick(label, lang)]))} />
        </div>
      </div>
    </>
  );
}

function WeatherControls({ prefs, setPref, t, options, lang }) {
  const states = ['auto', ...WEATHER_EFFECT_STATES, 'off'];
  const weatherOptions = Object.fromEntries(states.map(id => [id, WEATHER_EFFECT_LABELS[lang][id]]));
  return (
    <div className="cw-fx-card">
      <div className="ct-sec-label">{t('weatherEffect')}</div>
      <Choices name="weatherEffect" title={t('weatherEffect')} value={prefs.weatherEffect}
        options={weatherOptions} setPref={setPref} buttonClass="cw-btab" />
      {prefs.weatherEffect !== 'off' && <WeatherFxPreview state={prefs.weatherEffect} colorMode={prefs.colorMode} />}
      {prefs.weatherEffect === 'off' && (
        <div className="v2-choices s1-weather-hint">
          <strong>{t('snowEnabled')}</strong>
          <Choices name="snowEnabled" title={t('snowEnabled')} value={prefs.snowEnabled}
            options={options(['true', 'false'])} setPref={setPref} />
        </div>
      )}
    </div>
  );
}

export default function SettingsPanel({ prefs, setPref, section, lang = prefs.uiLanguage }) {
  const root = useRef(null);
  useLayoutEffect(() => {
    const target = Array.from(root.current.children).find(el => el.dataset.section === section);
    const panel = root.current.closest('.s1-stage-body');
    if (panel) panel.scrollTop = target ? target.offsetTop - root.current.offsetTop : 0;
    else target?.scrollIntoView?.({ block: 'start' });
  }, [section]);

  const index = { ko: 0, en: 1, ja: 2 }[lang] ?? 0;
  const t = key => labels[key][index];
  const options = ids => Object.fromEntries(ids.map(id => [id, t(id)]));
  const effects = items => Object.fromEntries(items.map(({ id, name }) => [id, name === 'None' ? t('none') : name]));
  const choices = (name, items, title = t(name)) => (
    <Choices name={name} title={title} value={prefs[name]} options={items} setPref={setPref} />
  );
  const row = (name, items) => (
    <div><div className="ct-sec-label">{t(name)}</div>{choices(name, items)}</div>
  );

  return (
    <div className="v2-settings" ref={root} lang={lang}>
      <section data-section="version" className="ct-subcard">
        <strong>{t('version')}</strong>
        {choices('designVersion', { v2: 'v2', v1: 'v1' }, t('version'))}
        {row('layout', { split: 'Split', classic: 'Classic' })}
      </section>
      <section data-section="theme" className="ct-subcard">
        <strong>{t('theme')}</strong>
        {choices('colorMode', options(['light', 'dark']), t('theme'))}
      </section>
      <section data-section="palette" className="ct-subcard s1-palette-sheet">
        <PaletteStudio prefs={prefs} setPref={setPref} lang={lang} t={t} />
      </section>
      <section data-section="effects" className="ct-subcard">
        <strong>{t('effects')}</strong>
        <WeatherControls lang={lang} prefs={prefs} setPref={setPref} t={t} options={options} />
        {row('cursorGlow', effects(CURSOR_GLOW_EFFECTS))}
        {row('cursorAnimation', effects(CURSOR_ANIMATIONS))}
      </section>
      <section data-section="time" className="ct-subcard">
        <strong>{t('time')}</strong>
        {row('timeZone', options(['local', 'Asia/Tokyo', 'Asia/Seoul', 'UTC']))}
        {row('clockTheme', Object.fromEntries(CLOCK_TEMPLATES.map(({ id, name }) => [id, pick(CLOCK_LABELS[id], lang) || name])))}
        {row('wordLanguage', languages)}
        {row('ledStyle', options(['amber', 'green', 'red', 'cyan', 'blue', 'white']))}
        {row('ledShape', options(['round', 'square', 'diamond', 'bar', 'segment']))}
      </section>
      <section data-section="language" className="ct-subcard">
        <strong>{t('language')}</strong>
        {choices('uiLanguage', languages, t('language'))}
      </section>
    </div>
  );
}
