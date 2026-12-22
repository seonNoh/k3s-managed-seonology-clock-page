import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { getSafeExternalUrl, openExternalUrl } from '../../api/client.js';
import Clock from '../../components/Clock.jsx';
import CursorCanvas from '../../components/CursorCanvas.jsx';
import { SpeedTestMini } from '../../components/SpeedTestMini.jsx';
import { DASHBOARD_LINK_GROUPS } from '../../features/dashboard/dashboardLinks.js';
import { isWebUrl, useIdeLinks } from '../../features/dashboard/ideLinks.js';
import CursorGlow from '../../features/effects/CursorGlow.jsx';
import { SHELL_TEXT, pick } from './i18n.js';
import { Icon, ICON_NAMES } from './icons.jsx';
import { paletteStyle } from './palette.js';
import SettingsPanel from './SettingsPanel.jsx';
import { CATEGORIES, SURFACES, getSurface, hashForSurface, searchSurfaces, surfaceIdFromHash, surfacesInCategory } from './surfaces.js';
import SurfaceView from './SurfaceView.jsx';
import { useHomeData, useSearchSuggestions } from './useHomeData.js';
import { useWeatherSignal } from './useWeatherSignal.js';
import WeatherFxLayer from './WeatherFxLayer.jsx';
import './v2.css';

const categories = CATEGORIES.filter(({ id }) => id !== 'settings');
const tools = SURFACES.filter(({ kind }) => kind === 'tool');
const fortuneId = 'pulse';
const routeHash = (id) => id === 'home' ? '#/' : hashForSurface(id);

const isDirectory = (id) => id === 'tools' || id.startsWith('category:');
const categoryFor = (id) => id.startsWith('category:') ? id.slice(9) : getSurface(id)?.category;
const allToolsLabel = (lang) => SHELL_TEXT[lang].allTools.replace('{count}', tools.length);

function titleFor(id, lang) {
  if (id === 'tools') return allToolsLabel(lang);
  if (id.startsWith('category:')) return pick(categories.find((c) => c.id === categoryFor(id))?.title, lang);
  return pick(getSurface(id)?.title, lang) || SHELL_TEXT[lang][id] || id;
}

function hintFor(id, lang) {
  const group = categoryFor(id);
  return [group && group !== id && SHELL_TEXT[lang][group], titleFor(id, lang)].filter(Boolean).join(' › ');
}

function currentRoute() {
  const id = surfaceIdFromHash(location.hash) ?? 'home';
  const entry = history.state?.sonoma;
  return { id, depth: entry?.depth ?? 0, filter: entry?.filter ?? '', top: entry?.top ?? 0, page: entry?.page ?? 0 };
}

function useNavigation() {
  const stage = useRef(null);
  const [route, setRoute] = useState(currentRoute);
  const directories = useRef(new Map());

  useLayoutEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    if (!history.state?.sonoma) {
      const initial = currentRoute();
      const home = { sonoma: { depth: 0 } };
      if (initial.id !== 'home') {
        history.replaceState(home, '', '#/');
        history.pushState({ sonoma: { depth: 1 } }, '', routeHash(initial.id));
      } else {
        history.replaceState({ ...history.state, ...home }, '');
      }
    }
    function restore() {
      if (!history.state?.sonoma) history.replaceState({ sonoma: { depth: location.hash === '#/' ? 0 : 1 } }, '');
      setRoute(currentRoute());
    }
    window.addEventListener('popstate', restore);
    window.addEventListener('hashchange', restore);
    return () => {
      history.scrollRestoration = previous;
      window.removeEventListener('popstate', restore);
      window.removeEventListener('hashchange', restore);
    };
  }, []);

  const remember = useCallback((filter) => {
    const entry = history.state?.sonoma;
    if (!entry) return;
    const id = surfaceIdFromHash(location.hash) ?? 'home';
    const saved = { ...entry, top: stage.current?.scrollTop ?? 0, page: window.scrollY };
    if (filter !== undefined) saved.filter = filter;
    if (isDirectory(id)) directories.current.set(id, saved);
    history.replaceState({ ...history.state, sonoma: saved }, '');
  }, []);

  useLayoutEffect(() => {
    const panel = stage.current;
    if (route.top) panel?.scrollTo(0, route.top);
    window.scrollTo(0, route.page);
    let frame;
    const save = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (currentRoute().id === route.id) remember();
      });
    };
    panel?.addEventListener('scroll', save);
    window.addEventListener('scroll', save);
    return () => {
      panel?.removeEventListener('scroll', save);
      window.removeEventListener('scroll', save);
      cancelAnimationFrame(frame);
    };
  }, [route, remember]);

  const navigate = useCallback((target) => {
    const { id, depth } = currentRoute();
    if (target === 'back' && depth > 0) {
      remember();
      history.back();
      return;
    }
    const next = !target || target === 'back' ? 'home' : target;
    if (next === id || !routeHash(next)) return;
    remember();
    const saved = directories.current.get(next);
    const page = id === 'home' && !narrow.matches ? 0 : window.scrollY;
    history.pushState({ sonoma: { ...saved, page, depth: next === 'home' ? 0 : depth + 1 } }, '', routeHash(next));
    setRoute(currentRoute());
  }, [remember]);

  return { stage, route, navigate, remember };
}

function MenuBar({ surface, navigate, lang, weather, data, inert }) {
  const t = SHELL_TEXT[lang];
  const { date, rate, quickLinks, stats } = data;
  const condition = { cloudy: 'cloud', typhoon: 'wind', clear: weather.isDay === false ? 'moon' : 'sun' };
  function pill(id, children) {
    const active = id === surface || (id === 'settings' && surface.startsWith('settings:'));
    return <button type="button" data-open-surface={id} title={hintFor(id, lang)}
      className={'s1-mpill' + (active ? ' active' : '')} onClick={() => navigate(id)}>{children}</button>;
  }
  return (
    <header id="s1-menubar" className="s1-glass s1-menubar" inert={inert}>
      <div className="s1-menu-group">
        {pill('services', <><img className="s1-brand-mark" src="/mark.svg?v=20261222v3" alt="" width="32" height="32" /><strong>SEONOLOGY</strong></>)}
        {pill('bookmarks', <><Icon name="zap" /><span>{t.quickLinks} ({quickLinks?.length ?? '--'})</span></>)}
        {pill('weather', <>
          <Icon name={condition[weather.condition] ?? weather.condition ?? 'sun'} />
          <strong className="mono">{weather.temperature ?? '--'}°C</strong>
          <span>{weather.source ?? '--'} · AQI {weather.aqi ?? '--'}</span>
        </>)}
        {pill('exchange', <><Icon name="exchange" /><span className="mono">₩100 = ¥{rate ?? '--'}</span></>)}
        {pill('tabs', <><Icon name="tabs" /><span className="mono">{stats?.tabs?.total ?? '--'} {t.tabs} · {stats?.windows ?? '--'} {t.windows}</span></>)}
        {pill('calendar', <><Icon name="calendar" /><span className="mono">{date}</span></>)}
      </div>
      <div className="s1-menu-group">
        {pill('settings', <><Icon name="sliders" /><span>{t.settings}</span></>)}
      </div>
    </header>
  );
}

function MorphStrip({ id, group, children }) {
  return (
    <div id={id} className="s1-morph-strip">
      <span className="s1-morph-indicator" data-morph-ind="1" />
      {group ? <div id={group} style={{ display: 'contents' }}>{children}</div> : children}
    </div>
  );
}

function Choice({ active, children, ...props }) {
  return <button type="button" className={'s1-morph-btn' + (active ? ' active' : '')} aria-pressed={active} {...props}>{children}</button>;
}

// 시계 스타일은 설정 › 시간에서 고른다. 홈에는 시계만 둔다.
function ClockStage({ prefs }) {
  return (
    <div className="s1-clock-stage">
      <div id="s1-live-clock">
        <Clock key={prefs.clockTheme}
          theme={prefs.clockTheme} timeZone={prefs.timeZone} showThemeControl={false} />
      </div>
    </div>
  );
}

function suggestionsFor(query, lang, links, google) {
  const command = query.startsWith('/');
  const term = query.toLowerCase();
  const matches = searchSurfaces(query, lang);
  const screens = matches.map(({ id, category }) => ({ id, label: titleFor(id, lang), sub: SHELL_TEXT[lang][category] }));
  if (command) return screens;
  const pins = (links ?? []).filter(({ name, url }) => [name, url].some((s) => s.toLowerCase().includes(term)));
  return [
    ...screens.slice(0, 5),
    ...pins.slice(0, 4).map(({ name, url }) => ({ label: name, url, sub: SHELL_TEXT[lang].bookmarks })),
    ...google.map((label) => ({ label, sub: 'Google' })),
  ];
}

function Omnibox({ lang, navigate, links, surface }) {
  const t = SHELL_TEXT[lang];
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [index, setIndex] = useState(-1);
  const input = useRef(null);
  const list = useRef(null);
  const term = focused ? query.trim() : '';
  const google = useSearchSuggestions(term);
  const options = term ? suggestionsFor(term, lang, links, google) : [];
  const selected = options[index];

  useLayoutEffect(() => {
    const menu = list.current;
    if (!menu) return;
    const fit = () => {
      if (surface !== 'home' || !sheet.matches) return;
      const viewport = window.visualViewport;
      const limit = Math.min(document.querySelector('.v2-root .s1-dock-wrap').getBoundingClientRect().top,
        viewport ? viewport.height + viewport.offsetTop : innerHeight);
      menu.style.setProperty('--s1-suggest-height', Math.max(80, limit - (viewport?.offsetTop || 0) - 96) + 'px');
      const delta = menu.getBoundingClientRect().bottom - limit + 16;
      if (delta > 0) window.scrollBy(0, delta);
    };
    fit();
    window.visualViewport?.addEventListener('resize', fit);
    return () => window.visualViewport?.removeEventListener('resize', fit);
  }, [options.length, surface]);

  useLayoutEffect(() => {
    const item = list.current?.children[index];
    if (item) list.current.scrollTop = Math.max(0, item.offsetTop - list.current.clientHeight / 2);
  }, [index]);

  function change(value) {
    setQuery(value);
    setFocused(true);
    setIndex(-1);
  }

  function choose(item) {
    const value = (item?.label ?? query).trim();
    if (!value) return;
    if (item?.id) navigate(item.id);
    else openExternalUrl(item?.url ?? 'https://www.google.com/search?q=' + encodeURIComponent(value));
    change('');
    input.current.blur();
  }

  function onKeyDown(event) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' && (options.length || surface === 'home')) {
      event.preventDefault();
      input.current.blur();
    } else if (options.length && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      const start = index < 0 && event.key === 'ArrowUp' ? 0 : index;
      setIndex((start + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
    }
  }
  return (
    <div id="s1-search-host" className="s1-search-row">
      <div className="cw-search-wrap s1-search-box" onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) { setFocused(false); setIndex(-1); }
      }}>
        <form className="cw-search-form" role="search" onSubmit={(event) => {
          event.preventDefault();
          choose(selected ?? (term.startsWith('/') ? options[0] : undefined));
        }}>
          <span className="cw-search-icon"><Icon name="search" size={22} /></span>
          <input ref={input} data-omnibox-input="1" className="cw-search-input" autoComplete="off" name="q"
            role="combobox" aria-label={t.searchPlaceholder} aria-expanded={!!options.length}
            aria-controls="s1-suggestions" aria-autocomplete="list" aria-activedescendant={selected ? 's1-option-' + index : undefined}
            onKeyDown={onKeyDown} value={query} onFocus={() => setFocused(true)} onChange={(event) => change(event.target.value)} />
          {query && <button type="button" className="cw-search-clear" aria-label={t.clear}
            onClick={() => { change(''); input.current.focus(); }}>×</button>}
          <button type="submit" className="cw-todo-add">{t.searchBtn}</button>
        </form>
        {options.length > 0 && <div id="s1-suggestions" className="cw-suggest-list" ref={list} role="listbox">
          {options.map((item, i) => (
            <button key={i} id={'s1-option-' + i} type="button" role="option" aria-selected={i === index}
              className={'cw-suggest-item' + (i === index ? ' selected' : '')}
              onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => setIndex(i)} onClick={() => choose(item)}>
              <strong>{item.label}</strong><span className="mono cw-btag">{item.sub}</span>
            </button>
          ))}
        </div>}
      </div>
      <button className="s1-speed-pill" type="button" title={hintFor('tool:speedtest', lang)}
        data-open-surface="tool:speedtest" onClick={() => navigate('tool:speedtest')}>
        <SpeedTestMini />
        {lang !== 'en' && <span className="mono">{t.speedtest}</span>}
      </button>
    </div>
  );
}

const shortcutIcons = {
  Gmail: 'gmail', Papago: 'papago', Notion: 'notes', Claude: 'chat', Gemini: 'spark', YouTube: 'youtube',
  'VS Code': 'vscode', IntelliJ: 'intellij', Kiro: 'zap', 'Anti Gravity': 'spark',
};

const schemeIcons = { vscode: 'vscode', jetbrains: 'intellij', kiro: 'zap', antigravity: 'spark' };

function ideIcon(name, url) {
  return shortcutIcons[name] ?? schemeIcons[url.split(':')[0].toLowerCase()] ?? 'link';
}

function Shortcuts({ links }) {
  const ideLinks = useIdeLinks();
  return (
    <div id="s1-shortcuts-host" className="s1-shortcuts-stack">
      {[false, true].map((build) => (
        <div key={String(build)} className="s1-shortcut-row">
          {!build && DASHBOARD_LINK_GROUPS.filter((group) => group.id !== 'build').flatMap(({ links }) => links)
            .map(({ href, name }) => (
              <a className="s1-app-icon" key={href} href={href} target="_blank" rel="noopener noreferrer">
                <Icon name={shortcutIcons[name] ?? 'link'} /><span>{name}</span>
              </a>
            ))}
          {build && ideLinks.map(({ id, name, url }) => (
            <a className="s1-app-icon" key={id} href={url} {...(isWebUrl(url) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
              <Icon name={ideIcon(name, url)} /><span>{name}</span>
              <span className="s1-ide-tag mono">IDE</span>
            </a>
          ))}
          {!build && links?.slice(0, 4).map(({ id, name, url, color, icon }) => (
            <a className="s1-app-icon s1-pin" key={id} href={getSafeExternalUrl(url)} target="_blank" rel="noopener noreferrer"
              style={{ '--pin': color || 'var(--accent)' }}>
              <Icon name={ICON_NAMES.includes(icon) ? icon : 'bookmark'} size={19} /><span>{name}</span>
            </a>
          ))}
        </div>
      ))}
    </div>
  );
}

function FortuneWave({ scores }) {
  const min = Math.min(...scores) * 0.94;
  const span = Math.max(1, Math.max(...scores) * 1.03 - min);
  const points = scores.map((value, i) => [
    (i / (scores.length - 1) * 220).toFixed(1), (32 - 8 - (value - min) / span * (32 - 18)).toFixed(1),
  ]);
  const line = 'M ' + points.map((p) => p.join(' ')).join(' L ');
  return (
    <svg viewBox="0 0 220 32" preserveAspectRatio="none" aria-hidden="true" className="s1-wave">
      <path d={line + ' L 220 32 L 0 32 Z'} fill="var(--accent)" opacity="0.16" />
      <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="220" cy={points.at(-1)[1]} r="4" fill="var(--accent)" />
    </svg>
  );
}

function Glances({ surface, navigate, lang, data }) {
  const { briefing, pending, percent, fortune } = data;
  const t = SHELL_TEXT[lang];
  const { fresh, run, counts, headline } = briefing;
  function card(id, icon, title, badge, content) {
    return (
      <button className={'s1-glass s1-glance-card' + (surface === id ? ' active' : '')}
        type="button" data-open-surface={id} onClick={() => {
          if (id === 'briefing' && window.Notification?.permission === 'default') {
            Notification.requestPermission().catch(() => {});
          }
          navigate(id);
        }}>
        <span className="ct-row-between">
          <span className="s1-glance-title"><Icon name={icon} /><span>{title}</span></span>
          {badge}
        </span>
        {content}
      </button>
    );
  }
  return (
    <div id="s1-glance-host" className="s1-glance-strip">
      {card('briefing', 'brief', t.briefing,
        fresh ? <span className="s1-new-badge">{t.fresh}</span>
          : run && <span className="cw-btag mono">{run.target_date}</span>,
        <>
          {counts && <span className="s1-mini-spectrum" aria-hidden="true">
            {counts.map((value, i) => <span key={i} hidden={!value} style={{ flex: value }} />)}
          </span>}
          <span className="s1-summary">{counts ? counts.map((n, i) => t.sections[i] + ' ' + n).join(' · ')
            : run ? [run.status, run.error_code].filter(Boolean).join(' ') : t.noBriefing}</span>
          {headline && <span className="s1-headline">{headline.slice(0, 46)}{headline.length > 46 && '…'}</span>}
        </>)}
      {card('todo', 'check', t.todo,
        <span className="mono cw-btag">{pending ? pending.length + ' ' + t.pending + ' · ' + percent + '%' : '--'}</span>,
        <>
          <span className="ck-prog-track"><span className="ck-prog-fill" style={{ width: percent + '%' }} /></span>
          {pending?.slice(0, 2).map(({ id, text }) => <span className="s1-task" key={id}>· {text.slice(0, 32)}</span>)}
          {pending?.length === 0 && <span className="s1-task s1-empty">{t.noTodos}</span>}
        </>)}
      {card(fortuneId, 'star', t.fortune,
        <span className="mono cw-btag s1-score">{fortune.score}{t.points}</span>,
        <><FortuneWave scores={fortune.scores} /><span className="s1-fortune">{fortune.overall}</span></>)}
    </div>
  );
}

function Directory({ route, lang, navigate, remember }) {
  const [filter, setFilter] = useState(route.filter);
  const query = filter.trim();
  const category = categoryFor(route.id);
  const matches = query ? searchSurfaces(query, lang) : route.id === 'tools' ? tools : surfacesInCategory(category);
  const t = SHELL_TEXT[lang];

  function tiles(items) {
    return (
      <div className="cw-tool-launcher-grid">
        {items.map(({ id, title, kind, toolId, code }) => (
          <button type="button" key={id} className="cw-tool-tile" data-open-surface={id} onClick={() => navigate(id)}>
            {kind === 'tool' && <span className="mono cw-btag">{code ?? toolId}</span>}
            <span>{pick(title, lang)}</span>
            {kind !== 'tool' && <Icon name="chevronDown" />}
          </button>
        ))}
      </div>
    );
  }

  return (
    <>
      <div className="s1-tool-search">
        <input type="search" className="cw-todo-input s1-tool-filter" aria-label={t.find}
          placeholder={t.find} value={filter} onChange={(event) => {
            const value = event.target.value;
            setFilter(value);
            event.target.closest('.s1-stage-body').scrollTop = 0;
            remember(value);
          }} />
        {route.id !== 'tools' && <button type="button" className="cw-btab" onClick={() => navigate('tools')}>{allToolsLabel(lang)}</button>}
      </div>
      {!matches.length && <p role="status">{t.empty}</p>}
      {[...categories, { id: 'settings' }].map((group) => {
        const items = matches.filter((item) => item.category === group.id);
        if (!items.length) return null;
        const groupId = group.id === 'settings' ? 'settings' : 'category:' + group.id;
        const sections = group.subgroups ?? [];
        const other = items.filter((item) => !sections.some(({ id }) => id === item.subgroup));
        return (
          <Fragment key={group.id}>
            {(query || route.id === 'tools') && (
              <button type="button" className="cw-btab" onClick={() => navigate(groupId)}>{titleFor(groupId, lang)}</button>
            )}
            {other.length > 0 && tiles(other)}
            {sections.map(({ id, title }) => {
              const subset = items.filter((item) => item.subgroup === id);
              return subset.length ? <Fragment key={id}>
                <strong className="s1-section-label">{pick(title, lang)}</strong>{tiles(subset)}
              </Fragment> : null;
            })}
          </Fragment>
        );
      })}
    </>
  );
}

const modePaths = { panel: 'M3 4h18v16H3z M14 4v16', full: 'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6' };

function Panel({ stage, route, navigate, remember, prefs, setPref }) {
  const handle = useRef(null);
  const { uiLanguage: lang, panelMode, colorMode } = prefs;
  const t = SHELL_TEXT[lang];
  const { id } = route;
  const open = id !== 'home';
  const category = categoryFor(id);
  const groupId = category === 'settings' ? 'settings' : category && 'category:' + category;
  const path = ['home', ...(groupId && groupId !== id ? [groupId] : []), id];
  const close = () => navigate('home');

  return (
    <>
      <div className="s1-sheet-scrim" onClick={close} aria-hidden="true" />
      <div id="s1-slideover-wrap" className="s1-slideover-wrap" inert={!open}>
        <aside className="s1-slideover" aria-label={titleFor(id, lang)}>
          <div className="s1-slide-head">
            <button type="button" id="s1-back" className="s1-mpill" title={t.back} aria-label={t.back}
              onClick={() => navigate('back')}><Icon name="chevronDown" /><span>{t.back}</span></button>
            <nav id="s1-path" aria-label={t.path}>
              {open && path.map((part, i) => {
                const title = titleFor(part, lang);
                return <Fragment key={part}>
                  {i > 0 && <span aria-hidden="true">›</span>}
                  <button type="button" title={title} aria-label={title} aria-current={part === id ? 'page' : undefined}
                    onClick={() => navigate(part)}>{title}</button>
                </Fragment>;
              })}
            </nav>
            <MorphStrip id="s1-slide-strip" group="s1-slide-tabs">
              {categories.map(({ id, title }) => (
                <Choice key={id} active={category === id} data-open-surface={'category:' + id}
                  onClick={() => navigate('category:' + id)}>{pick(title, lang)}</Choice>
              ))}
            </MorphStrip>
            <MorphStrip id="s1-mode-strip">
              {Object.entries(modePaths).map(([mode, d]) => (
                <Choice key={mode} title={t[mode]} active={panelMode === mode} data-slide-mode={mode}
                  onClick={() => setPref('panelMode', mode)}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d={d} /></svg>
                  <span>{t[mode]}</span>
                </Choice>
              ))}
            </MorphStrip>
            <button type="button" id="s1-close-btn" className="s1-mpill active" onClick={close}>{t.homeReturn} (Esc)</button>
          </div>
          <div id="s1-stage-body" ref={stage} key={id} className="s1-stage-body is-swapping" data-surface={id}>
            {open && (isDirectory(id) ? <Directory {...{ route, lang, navigate, remember }} />
              : id === 'settings' || id.startsWith('settings:')
                ? <SettingsPanel prefs={prefs} setPref={setPref} section={id.split(':')[1]} lang={lang} onNavigate={navigate} />
                : <SurfaceView id={id} lang={lang} colorMode={colorMode} prefs={prefs} onNavigate={navigate} />)}
          </div>
          <div className="s1-sheet-handle" aria-hidden="true" onPointerDown={(event) => {
            handle.current = event.clientY;
            event.currentTarget.setPointerCapture(event.pointerId);
          }} onPointerUp={(event) => {
            if (handle.current !== null && event.clientY - handle.current > 40) close();
            handle.current = null;
          }} onPointerCancel={() => { handle.current = null; }} />
        </aside>
      </div>
    </>
  );
}

const dockItems = [
  ['tool:infra', 'infra', 'Infra'], ['tool:repos', 'repos', 'Repos'], ['tool:nas', 'folder', 'NAS'],
  ['tool:gdrive', 'gdrive', 'GDrive'], ['tool:onedrive', 'onedrive', 'OneDrive'],
  ['tool:clipboard', 'clipboard', 'Clipboard'], ['tool:notes', 'notes', 'Notes'], ['tool:chat', 'chat', 'AI Chat'],
  ['tool:speedtest', 'zap', 'Speed'], ['tool:subnet', 'layers', 'CIDR'], ['tool:cicd', 'activity', 'CI/CD'],
  ['tools', 'grid'],
].map(([id, icon, label]) => ({ id, icon, label, group: categoryFor(id) }));
const rank = ({ group }) => group ? categories.findIndex(({ id }) => id === group) : categories.length;
dockItems.sort((a, b) => rank(a) - rank(b));

function Dock({ lang, surface, navigate, inert }) {
  return (
    <footer className="s1-dock-wrap" inert={inert}>
      <nav id="s1-dock" className="s1-glass s1-dock" aria-label={SHELL_TEXT[lang].dock}>
        {dockItems.map(({ id, icon, label, group }, i) => {
          const split = i > 0 && group !== dockItems[i - 1].group;
          return (
            <button type="button" key={id} title={hintFor(id, lang)} data-open-surface={id} data-dock-item="1"
              className={'s1-dock-btn' + (split ? ' s1-dock-start' : '') + (surface === id ? ' active' : '')}
              onClick={(event) => {
                const button = event.currentTarget;
                navigate(id);
                requestAnimationFrame(() => button.classList.add('is-bouncing'));
              }} onAnimationEnd={(event) => event.currentTarget.classList.remove('is-bouncing')}>
              <Icon name={icon} /><span>{label ?? allToolsLabel(lang)}</span>
            </button>
          );
        })}
      </nav>
    </footer>
  );
}

const sheet = window.matchMedia('(max-width: 768px)');
const narrow = window.matchMedia('(max-width: 1260px)');
function observeWidth(callback) {
  sheet.addEventListener('change', callback);
  narrow.addEventListener('change', callback);
  return () => {
    sheet.removeEventListener('change', callback);
    narrow.removeEventListener('change', callback);
  };
}
const viewport = () => sheet.matches ? 'sheet' : narrow.matches ? 'drawer' : 'desktop';

function syncMorphStrip(stripId) {
  const strip = document.getElementById(stripId);
  if (!strip) return;
  const ind = strip.querySelector("[data-morph-ind]");
  const active = strip.querySelector(".s1-morph-btn.active");
  if (!ind || !active) {
    if (ind) ind.style.opacity = "0";
    return;
  }
  if (!active.offsetWidth) return;
  // offsetParent is the strip, including when an ancestor is scaled or scrolled.
  const x = active.offsetLeft;
  const y = active.offsetTop;
  if (strip.scrollWidth > strip.clientWidth) {
    if (x < strip.scrollLeft || x + active.offsetWidth > strip.scrollLeft + strip.clientWidth) {
      strip.scrollLeft = x + (active.offsetWidth - strip.clientWidth) / 2;
    }
  }
  ind.style.opacity = "1";
  ind.style.width = active.offsetWidth + "px";
  ind.style.height = active.offsetHeight + "px";
  ind.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
}

function balanceDock() {
  const dock = document.getElementById("s1-dock");
  if (!dock || !dock.children.length) return;
  if (narrow.matches) {
    dock.style.removeProperty("max-width");
    return;
  }
  const style = getComputedStyle(dock);
  const gap = parseFloat(style.columnGap);
  const edges = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) +
    parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
  // Layout widths exclude the transient hover transform.
  const widths = Array.from(dock.children, function (btn) { return parseFloat(getComputedStyle(btn).width); });
  const rowWidth = function (items) {
    return edges + items.reduce(function (sum, width) { return sum + width; }, 0) + gap * (items.length - 1);
  };
  const available = dock.parentElement.clientWidth;
  const half = Math.ceil(widths.length / 2);
  const limit = Math.ceil(Math.max(rowWidth(widths.slice(0, half)), rowWidth(widths.slice(half))));
  dock.style.maxWidth = rowWidth(widths) > available && limit <= available ? limit + "px" : "";
}

function fitPanelHeader() {
  const strip = document.getElementById("s1-slide-strip");
  const tabs = document.getElementById("s1-slide-tabs").children;
  const style = getComputedStyle(strip);
  const available = strip.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const needed = Array.from(tabs).reduce((sum, tab) => sum + parseFloat(getComputedStyle(tab).width), 0)
    + (tabs.length - 1) * parseFloat(style.columnGap);
  strip.classList.toggle("is-wrapped", sheet.matches && needed > available);

  const path = document.getElementById("s1-path");
  const category = path.querySelector("button:nth-child(3):not([aria-current])");
  if (!category) return;
  // Measure the complete path before giving the current page priority.
  if (category.textContent !== category.title) category.textContent = category.title;
  if ([category, path.lastElementChild].some(el => el.scrollWidth > el.clientWidth)) {
    category.textContent = "…";
  }
}

function ripple(ev) {
  const target = ev.target.closest(".s1-mpill, .s1-pal-card, .s1-app-icon, .s1-glance-card, .s1-dock-btn, .s1-speed-pill");
  if (!target) return;
  target.classList.add("s1-ripple-host");
  const rect = target.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 1.15;
  const rip = document.createElement("span");
  rip.className = "s1-ripple";
  rip.style.width = size + "px";
  rip.style.height = size + "px";
  rip.style.left = (ev.clientX - rect.left) + "px";
  rip.style.top = (ev.clientY - rect.top) + "px";
  target.appendChild(rip);
  setTimeout(function () {
    rip.remove();
    if (!target.querySelector('.s1-ripple')) target.classList.remove('s1-ripple-host');
  }, 580);
}

function trackPointer(ev) {
  const glass = ev.target.closest(".s1-glass");
  if (glass) {
    const r = glass.getBoundingClientRect();
    glass.style.setProperty("--mx", ((ev.clientX - r.left) / Math.max(1, r.width) * 100).toFixed(1) + "%");
    glass.style.setProperty("--my", ((ev.clientY - r.top) / Math.max(1, r.height) * 100).toFixed(1) + "%");
  }

  const dock = document.getElementById("s1-dock");
  if (dock) {
    const dRect = dock.getBoundingClientRect();
    const insideDock = ev.clientY >= dRect.top - 32 && ev.clientY <= dRect.bottom + 18 &&
      ev.clientX >= dRect.left - 24 && ev.clientX <= dRect.right + 24;
    if (sheet.matches) return;
    // Use unscaled button centers so moving the neighbors cannot feed back
    // into the magnification. Each wrapped row keeps its own center.
    const rows = [];
    dock.querySelectorAll(".s1-dock-btn").forEach(function (btn) {
      const top = btn.offsetTop;
      const cx = dRect.left + dock.clientLeft + btn.offsetLeft + btn.offsetWidth / 2;
      const dist = Math.abs(ev.clientX - cx);
      const cy = top + btn.offsetHeight / 2;
      const last = rows[rows.length - 1];
      if (!last || Math.abs(last.cy - cy) > btn.offsetHeight / 2) {
        rows.push({ cy, items: [], distance: Math.abs(ev.clientY - dRect.top - cy) });
      }
      rows[rows.length - 1].items.push({ btn, dist, width: btn.offsetWidth, height: btn.offsetHeight });
    });
    const nearest = Math.min(...rows.map(function (row) { return row.distance; }));
    let clearance = 0;
    rows.reverse().forEach(function (line) {
      const row = line.items;
      const active = insideDock && line.distance === nearest;
      let offset = 0;
      let rise = 0;
      row.forEach(function (item, i) {
        item.factor = active && item.dist < 155 ? Math.cos(item.dist / 155 * Math.PI / 2) : 0;
        item.extra = item.width * 0.07 * item.factor;
        rise = Math.max(rise, (7 + item.height * 0.14) * item.factor);
        if (i) offset += Math.max(0, row[i - 1].extra + item.extra - 7);
        item.shift = offset;
      });
      row.forEach(function (item) {
        item.btn.style.setProperty("--dock-scale", (1 + 0.14 * item.factor).toFixed(3));
        item.btn.style.setProperty("--dock-lift", (-7 * item.factor - clearance).toFixed(1) + "px");
        item.btn.style.setProperty("--dock-shift", (item.shift - offset / 2).toFixed(1) + "px");
      });
      clearance = Math.max(0, rise - 7);
    });
  }
}

function useShellLayout(root, prefs, surface) {
  const { uiLanguage: lang, uiZoom, colorMode, palette, accent, panelMode, clockTheme } = prefs;
  useLayoutEffect(() => {
    // rem and the viewport scrollbar resolve against the document, outside the main element.
    const doc = document.documentElement.style;
    const css = getComputedStyle(root.current);
    const names = ['--s1-zoom', '--ease-spring', '--edge', '--bg-a', '--accent'];
    const previous = names.map((name) => doc.getPropertyValue(name));
    names.forEach((name) => doc.setProperty(name, css.getPropertyValue(name)));
    return () => names.forEach((name, i) => doc.setProperty(name, previous[i]));
  }, [root, uiZoom, colorMode, palette, accent]);

  useLayoutEffect(() => {
    const shell = root.current;
    const input = shell.querySelector('[data-omnibox-input]');
    const ctx = document.createElement('canvas').getContext('2d');
    const t = SHELL_TEXT[lang];
    let frame;
    function sync() {
      frame = 0;
      syncMorphStrip('s1-clock-strip');
      if (surface !== 'home') {
        fitPanelHeader();
        syncMorphStrip('s1-slide-strip');
        syncMorphStrip('s1-mode-strip');
      }
      if (input.clientWidth && ctx) {
        const style = getComputedStyle(input);
        const width = input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
        const hints = [t.searchPlaceholder, t.shortHint + ' (Cmd+K)', t.shortHint, 'Google'];
        input.placeholder = hints.find((text) => ctx.measureText(text).width + 2 <= width) ?? '';
        input.title = t.searchPlaceholder;
      }
      balanceDock();
      for (const button of shell.querySelectorAll('.s1-dock-start')) {
        const previous = button.previousElementSibling;
        button.classList.toggle('is-row-start', Math.abs(button.offsetTop - previous.offsetTop) > button.offsetHeight / 2);
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(sync);
    }
    const observer = new ResizeObserver(schedule);
    shell.querySelectorAll('.s1-morph-strip, .s1-body, .s1-home-hero, .s1-slide-head, .s1-dock-wrap, .cw-search-input')
      .forEach((node) => observer.observe(node));
    const cards = shell.querySelectorAll('.s1-stage-body .ct-subcard, .s1-stage-body .cw-fx-card');
    cards.forEach((node, i) => node.style.setProperty('--stagger', Math.min(i, 10)));
    document.fonts.addEventListener('loadingdone', schedule);
    window.addEventListener('resize', schedule);
    function onTransition(event) {
      if (event.target.matches('.s1-body, .s1-slideover-wrap')) schedule();
    }
    shell.addEventListener('transitionend', onTransition);
    sync();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.fonts.removeEventListener('loadingdone', schedule);
      window.removeEventListener('resize', schedule);
      shell.removeEventListener('transitionend', onTransition);
    };
  }, [root, lang, surface, uiZoom, panelMode, clockTheme]);
}

function AmbientParticles({ paused }) {
  const canvas = useRef(null);
  useEffect(() => {
    const el = canvas.current;
    const ctx = el.getContext('2d');
    const flakes = Array.from({ length: 56 }, () => ({
      x: Math.random(), y: Math.random(), r: 1.3 + Math.random() * 2.5,
      v: 0.0007 + Math.random() * 0.0015, drift: (Math.random() - 0.5) * 0.0005,
    }));
    let frame, tick = 0;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    function draw() {
      tick += 1;
      ctx.clearRect(0, 0, el.width, el.height);
      ctx.fillStyle = 'rgba(226, 238, 255, 0.58)';
      for (const f of flakes) {
        f.y += f.v;
        f.x += f.drift + Math.sin(tick * 0.015 + f.r) * 0.00025;
        if (f.y > 1) { f.y = 0; f.x = Math.random(); }
        if (f.x < 0) f.x = 1;
        if (f.x > 1) f.x = 0;
        ctx.beginPath();
        ctx.arc(f.x * el.width, f.y * el.height, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!motion.matches && !el.closest('[data-paused]')) frame = requestAnimationFrame(draw);
    }
    function sync() {
      cancelAnimationFrame(frame);
      const resized = el.width !== innerWidth || el.height !== innerHeight;
      if (resized) { el.width = innerWidth; el.height = innerHeight; }
      if (resized || !el.closest('[data-paused]')) draw();
    }
    const observer = new MutationObserver(sync);
    observer.observe(el, { attributes: true, attributeFilter: ['data-paused'] });
    window.addEventListener('resize', sync);
    motion.addEventListener('change', sync);
    sync();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', sync);
      motion.removeEventListener('change', sync);
    };
  }, []);
  return <canvas ref={canvas} className="s1-particles" aria-hidden="true" data-paused={paused || undefined} />;
}

function useEffectsVisible(surface, stage) {
  const [visible, setVisible] = useState(null);
  useLayoutEffect(() => {
    const target = stage.current.querySelector('.v2-settings [data-section="effects"]');
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting ? surface : null), { root: stage.current });
    observer.observe(target);
    return () => observer.disconnect();
  }, [surface, stage]);
  return surface === 'settings:effects' || visible === surface;
}

function useShortcuts(open, navigate) {
  useEffect(() => {
    function onKey(event) {
      if (event.defaultPrevented || event.isComposing) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        const panelSearch = document.querySelector('.v2-root .s1-tool-filter');
        if (open && !panelSearch) navigate('tools');
        requestAnimationFrame(() => {
          const field = document.querySelector(open ? '.v2-root .s1-tool-filter' : '.v2-root .cw-search-input');
          field?.focus();
          field?.select();
        });
      } else if (open && event.key === 'Escape') {
        event.preventDefault();
        navigate('home');
      } else if (open && ((event.altKey && event.key === 'ArrowLeft') || (event.metaKey && event.code === 'BracketLeft'))) {
        event.preventDefault();
        navigate('back');
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, navigate]);
}

export default function SonomaDashboard({ prefs, setPref }) {
  const root = useRef(null);
  const { stage, route, navigate, remember } = useNavigation();
  const surface = route.id;
  const lang = prefs.uiLanguage;
  const size = useSyncExternalStore(observeWidth, viewport);
  const open = surface !== 'home';
  const full = open && size !== 'sheet' && prefs.panelMode === 'full';
  const inert = full || (open && size !== 'desktop');
  const weather = useWeatherSignal();
  const data = useHomeData(surface, lang, prefs.timeZone);
  const preview = useEffectsVisible(surface, stage);
  const paused = open && !preview;
  useShellLayout(root, prefs, surface);
  useShortcuts(open, navigate);

  return (
    <main className="v2-root" ref={root} lang={lang} data-theme={prefs.colorMode} data-palette={prefs.palette}
      style={paletteStyle(prefs)} onPointerDown={ripple} onMouseMove={trackPointer}>
      <div className="s1-ambient-aurora" aria-hidden="true" data-paused={paused || undefined}>
        <div className="s1-aurora-orb o1" /><div className="s1-aurora-orb o2" /><div className="s1-aurora-orb o3" />
      </div>
      {prefs.weatherEffect === 'off' && prefs.snowEnabled && <AmbientParticles paused={paused} />}
      <WeatherFxLayer mode={prefs.weatherEffect} signal={weather} colorMode={prefs.colorMode} paused={paused} fade={open} />
      <CursorGlow effect={prefs.cursorGlow} paused={paused} />
      <CursorCanvas effect={prefs.cursorAnimation} paused={paused} />
      <div className="s1-shell">
        <MenuBar {...{ surface, navigate, lang, weather, data, inert }} />
        <div id="s1-body" className={'s1-body' + (open ? ' split-open' : '') + (full ? ' is-full' : '')}>
          <section className="s1-home-hero" aria-label={SHELL_TEXT[lang].home} inert={inert}>
            <ClockStage prefs={prefs} />
            <Omnibox {...{ lang, navigate, surface }} links={data.quickLinks} />
            <Shortcuts links={data.quickLinks} />
            <Glances {...{ surface, navigate, lang, data }} />
          </section>
          <Panel {...{ stage, route, navigate, remember, prefs, setPref }} />
        </div>
        <Dock {...{ lang, navigate, surface, inert }} />
        <footer className="s1-credit" inert={inert}>
          <span>Craft by seon <span>(<a href="mailto:dark.pearl.nst@gmail.com">dark.pearl.nst@gmail.com</a>)</span></span>
          <span className="s1-credit-sep"> | </span><span>React + Vite</span>
          <span className="s1-credit-sep"> | </span><span>v{import.meta.env.VITE_APP_VERSION}</span>
        </footer>
      </div>
    </main>
  );
}
