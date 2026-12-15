import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';

import BrowserStats from '../components/BrowserStats.jsx';
import BriefingPanel from '../components/BriefingPanel.jsx';
import Clock from '../components/Clock.jsx';
import CursorCanvas from '../components/CursorCanvas.jsx';
import LoadingProgress from '../components/LoadingProgress.jsx';
import CursorGlow from '../features/effects/CursorGlow.jsx';
import SnowField from '../components/SnowField.jsx';
import { usePersistentPreference } from '../hooks/usePersistentPreference.js';
import { getClockTemplate } from '../features/clock/clockCatalog.js';
import { CURSOR_ANIMATIONS, CURSOR_GLOW_EFFECTS } from '../features/effects/effectCatalog.js';
import { DASHBOARD_LINK_GROUPS } from '../features/dashboard/dashboardLinks.js';
import { useIdeLinks } from '../features/dashboard/ideLinks.js';
import {
  GoogleSearch,
  BriefingSummary,
  StatusSummary,
  TodoSummary,
} from '../features/dashboard/DashboardWidgets.jsx';
import ServiceHub from '../features/dashboard/ServiceHub.jsx';
import ToolDock from '../features/tool-launcher/ToolDock.jsx';
import ToolsLauncher from '../features/tool-launcher/ToolsLauncher.jsx';
import {
  getLoadedWebToolComponent,
  getWebTool,
  preloadWebTool,
} from '../features/tool-launcher/toolRegistry.web.js';
import './split-console.css';

const Calendar = lazy(() => import('../components/Calendar.jsx'));
const ExchangeRate = lazy(() => import('../components/ExchangeRate.jsx'));
const TodoList = lazy(() => import('../components/TodoList.jsx'));
const Weather = lazy(() => import('../components/Weather.jsx'));

const APP_VERSION = import.meta.env.VITE_APP_VERSION || '1.0.0';
function DashboardDialog({ title, eyebrow, onClose, children, compact = false }) {
  return (
    <div className="split-overlay" onMouseDown={onClose}>
      <section className={`split-dialog${compact ? ' split-dialog--compact' : ''}`} role="dialog" aria-modal="true" aria-labelledby="split-dialog-title" onMouseDown={(event) => event.stopPropagation()}>
        <header>
          <div><span>{eyebrow}</span><h2 id="split-dialog-title">{title}</h2></div>
          <button type="button" className="split-dialog-close" onClick={onClose}>Close</button>
        </header>
        <div className="split-dialog-body">
          <Suspense fallback={<div className="split-dialog-loading"><LoadingProgress label="내용을 불러오는 중입니다." detail="필요한 화면 모듈을 준비하고 있습니다." compact /></div>}>
            {children}
          </Suspense>
        </div>
      </section>
    </div>
  );
}

function SplitConsoleDashboard({
  colorMode,
  clockTheme,
  onClockThemeChange,
  snowEnabled,
  onSnowEnabledChange,
}) {
  const ideLinks = useIdeLinks();
  const [activeModal, setActiveModal] = useState(null);
  const [activeToolId, setActiveToolId] = useState(null);
  const [toolReturnTarget, setToolReturnTarget] = useState(null);
  const [pendingToolId, setPendingToolId] = useState(null);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [effectsOpen, setEffectsOpen] = useState(false);
  const [toolQuery, setToolQuery] = useState('');
  const [cursorGlow, setCursorGlow] = usePersistentPreference('cursorGlow');
  const [cursorAnimation, setCursorAnimation] = usePersistentPreference('cursorAnimation');
  const toolLoadRequest = useRef(0);
  const template = getClockTemplate(clockTheme);
  const activeTool = getWebTool(activeToolId);
  const ActiveToolComponent = getLoadedWebToolComponent(activeToolId) ?? activeTool?.component ?? null;
  const backgroundEffectsPaused = Boolean(toolsOpen || effectsOpen || activeModal || activeToolId || pendingToolId);
  const dateLabel = useMemo(() => new Intl.DateTimeFormat('en-CA', {
    year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short',
  }).format(new Date()).toUpperCase(), []);

  const closeSurfaces = () => {
    toolLoadRequest.current += 1;
    setActiveModal(null);
    setActiveToolId(null);
    setToolReturnTarget(null);
    setPendingToolId(null);
    setToolsOpen(false);
    setEffectsOpen(false);
  };

  const transitionSurface = (update) => update();

  const openTool = async (id, returnTarget = toolsOpen ? 'launcher' : 'dashboard') => {
    const requestId = ++toolLoadRequest.current;
    setPendingToolId(id);

    try {
      await preloadWebTool(id);
      if (requestId !== toolLoadRequest.current) return;
      transitionSurface(() => {
        setActiveModal(null);
        setActiveToolId(id);
        setToolReturnTarget(returnTarget);
        setPendingToolId(null);
        setToolsOpen(false);
        setEffectsOpen(false);
      });
    } catch {
      if (requestId === toolLoadRequest.current) setPendingToolId(null);
    }
  };

  const openModal = (id, returnTarget = toolsOpen ? 'launcher' : 'dashboard') => {
    transitionSurface(() => {
      closeSurfaces();
      setActiveModal(id);
      setToolReturnTarget(returnTarget);
    });
  };

  const closeModal = () => {
    setActiveModal(null);
    setToolReturnTarget(null);
    setToolsOpen(toolReturnTarget === 'launcher');
  };

  const closeToolsLauncher = () => {
    toolLoadRequest.current += 1;
    setPendingToolId(null);
    setToolsOpen(false);
  };

  const closeTopSurface = () => {
    toolLoadRequest.current += 1;
    setPendingToolId(null);
    if (activeToolId) {
      setActiveToolId(null);
      setToolReturnTarget(null);
      setToolsOpen(toolReturnTarget === 'launcher');
      return;
    }
    if (toolsOpen) {
      setToolsOpen(false);
      return;
    }
    if (activeModal) {
      setActiveModal(null);
      setToolReturnTarget(null);
      setToolsOpen(toolReturnTarget === 'launcher');
      return;
    }
    if (effectsOpen) setEffectsOpen(false);
  };

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') transitionSurface(closeTopSurface);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        document.querySelector('[aria-label="Google 검색"]')?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <main
      className="split-console"
      data-dashboard-layout="split"
      data-color-mode={colorMode}
      data-clock-layout={template.layout}
    >
      <SnowField enabled={snowEnabled} paused={backgroundEffectsPaused} />
      <CursorGlow effect={cursorGlow} paused={backgroundEffectsPaused} />
      <CursorCanvas effect={cursorAnimation} paused={backgroundEffectsPaused} />

      <section className="split-clock-zone" aria-label="현재 시간">
        <header className="split-zone-head">
          <button type="button" onClick={() => openModal('services')}>
            <img src="/favicon.svg?v=20261115v2" alt="" width="18" height="18" aria-hidden="true" />
            SEONOLOGY
          </button>
          <span>LOCAL CLOCK / {template.name.toUpperCase()}</span>
        </header>
        <div className="split-clock-frame">
          <Clock theme={clockTheme} onThemeChange={onClockThemeChange} />
        </div>
        <StatusSummary onOpenWeather={() => openModal('weather')} onOpenExchange={() => openModal('exchange')} />
      </section>

      <section className="split-work-zone" aria-label="검색과 바로가기">
        <header className="split-work-head">
          <div><span>WORKSPACE</span><h1>Shift Console</h1></div>
          <div className="split-work-status"><span>{dateLabel}</span><BrowserStats /></div>
        </header>

        <GoogleSearch />

        <div className="split-link-sections">
          {DASHBOARD_LINK_GROUPS.map((group) => (
            <section className="split-link-group" key={group.id}>
              <header><span>{group.index}</span><h2>{group.name}</h2></header>
              <div>
                {(group.id === 'build' ? ideLinks.map(({ name, url }) => ({ name, href: url })) : group.links).map((link) => {
                  const external = link.href.startsWith('http');
                  return <a key={link.name} href={link.href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{link.name}</a>;
                })}
              </div>
            </section>
          ))}
        </div>

        <div className="split-work-actions">
          <TodoSummary onOpen={() => openModal('todo')} />
          <BriefingSummary onOpen={() => openModal('briefing')} />
          <button type="button" className="split-summary-card" onClick={() => openTool('speedtest')}><span>SPEED TEST</span><b>네트워크 측정</b></button>
          <button type="button" className="split-summary-card" data-capability="bookmarks-manage" onClick={() => openModal('bookmarks')}><span>BOOKMARKS</span><b>즐겨찾기 관리</b></button>
        </div>
      </section>

      <ToolDock
        activeToolId={activeToolId}
        onOpenTool={openTool}
        onOpenTools={() => transitionSurface(() => { closeSurfaces(); setToolQuery(''); setToolsOpen(true); })}
        onOpenEffects={() => transitionSurface(() => { closeSurfaces(); setEffectsOpen(true); })}
      />

      {pendingToolId && !toolsOpen && (
        <div className="tool-preload-status">
          <LoadingProgress label="도구를 불러오는 중입니다." detail="현재 화면을 유지하면서 작업 공간을 준비하고 있습니다." compact />
        </div>
      )}

      <footer className="split-footer"><span>Craft by seon</span><span>React + Vite</span><span>v{APP_VERSION}</span></footer>

      <ToolsLauncher
        open={toolsOpen}
        query={toolQuery}
        onQueryChange={setToolQuery}
        onClose={() => transitionSurface(closeToolsLauncher)}
        onOpenTool={openTool}
        onOpenCalendar={() => openModal('calendar', 'launcher')}
        pendingToolId={pendingToolId}
      />

      {effectsOpen && (
        <DashboardDialog compact title="Effects" eyebrow="DISPLAY" onClose={() => transitionSurface(() => setEffectsOpen(false))}>
          <div className="split-effect-settings">
            <div><span>Snow field</span><button type="button" aria-pressed={snowEnabled} onClick={() => onSnowEnabledChange(!snowEnabled)}>{snowEnabled ? 'On' : 'Off'}</button></div>
            <label><span>Cursor glow</span><select aria-label="Cursor glow" value={cursorGlow} onChange={(event) => setCursorGlow(event.target.value)}>{CURSOR_GLOW_EFFECTS.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</select></label>
            <label><span>Cursor animation</span><select value={cursorAnimation} onChange={(event) => setCursorAnimation(event.target.value)}>{CURSOR_ANIMATIONS.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</select></label>
          </div>
        </DashboardDialog>
      )}

      {activeModal === 'services' && <DashboardDialog title="Services" eyebrow="SEONOLOGY" onClose={() => transitionSurface(closeModal)}><ServiceHub initialTab="services" /></DashboardDialog>}
      {activeModal === 'bookmarks' && <DashboardDialog title="Bookmarks" eyebrow="SEONOLOGY" onClose={() => transitionSurface(closeModal)}><ServiceHub initialTab="bookmarks" /></DashboardDialog>}
      {activeModal === 'weather' && <DashboardDialog title="Weather" eyebrow="LIVE STATUS" onClose={() => transitionSurface(closeModal)}><Weather /></DashboardDialog>}
      {activeModal === 'exchange' && <DashboardDialog title="Exchange Rate" eyebrow="LIVE STATUS" onClose={() => transitionSurface(closeModal)}><ExchangeRate /></DashboardDialog>}
      {activeModal === 'todo' && <DashboardDialog title="Todo" eyebrow="WORKSPACE" onClose={() => transitionSurface(closeModal)}><TodoList /></DashboardDialog>}
      {activeModal === 'briefing' && <DashboardDialog title="Morning Briefing" eyebrow="WORKSPACE" onClose={() => transitionSurface(closeModal)}><BriefingPanel /></DashboardDialog>}
      {activeModal === 'calendar' && <DashboardDialog title="Calendar" eyebrow="WORKSPACE" onClose={() => transitionSurface(closeModal)}><Calendar /></DashboardDialog>}

      {ActiveToolComponent && (
        <Suspense fallback={<div className="tool-loading-overlay"><LoadingProgress label="도구를 불러오는 중입니다." detail="작업 공간을 준비하고 있습니다." /></div>}>
          <ActiveToolComponent
            isOpen
            onClose={() => transitionSurface(() => {
              setActiveToolId(null);
              setToolReturnTarget(null);
            })}
            {...(activeTool.props ?? {})}
          />
        </Suspense>
      )}
    </main>
  );
}

export default SplitConsoleDashboard;
