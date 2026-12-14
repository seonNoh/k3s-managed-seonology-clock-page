// Renders one non-settings surface inline inside the v2 panel with the production components.
// Widgets mount their production component directly; the 30 tools mount the production tool from
// toolRegistry.web.js inside .v2-tool-host, which turns the tool's overlay/modal pair into panel flow.
import { lazy, Suspense } from 'react';

import LoadingProgress from '../../components/LoadingProgress.jsx';
import { getWebTool } from '../../features/tool-launcher/toolRegistry.web.js';
import { pick } from './i18n.js';
import { getSurface } from './surfaces.js';
import './v2-tool-host.css';

const BriefingPanel = lazy(() => import('../../components/BriefingPanel.jsx'));
const TodoList = lazy(() => import('../../components/TodoList.jsx'));
const Calendar = lazy(() => import('../../components/Calendar.jsx'));
const DailyPulseSurface = lazy(() => import('./surfaces/DailyPulseSurface.jsx'));
const Weather = lazy(() => import('../../components/Weather.jsx'));
const ExchangeRate = lazy(() => import('../../components/ExchangeRate.jsx'));
const BrowserTabsSurface = lazy(() => import('./surfaces/BrowserTabsSurface.jsx'));
const ServiceHub = lazy(() => import('../../features/dashboard/ServiceHub.jsx'));

// Same production component each v1 layout opens for these screens (SplitConsoleDashboard dialogs,
// ClassicDashboard modals). ServiceHub keeps its own Services/Bookmarks tabs.
const WIDGETS = Object.freeze({
  briefing: { Component: BriefingPanel },
  todo: { Component: TodoList },
  calendar: { Component: Calendar },
  pulse: { Component: DailyPulseSurface },
  weather: { Component: Weather },
  exchange: { Component: ExchangeRate },
  tabs: { Component: BrowserTabsSurface, withLang: true },
  bookmarks: { Component: ServiceHub, props: { initialTab: 'bookmarks' } },
  services: { Component: ServiceHub, props: { initialTab: 'services' } },
});

const TEXT = {
  loading: { ko: '화면을 불러오는 중입니다.', en: 'Loading the screen.', ja: '画面を読み込んでいます。' },
  loadingTool: { ko: '도구를 불러오는 중입니다.', en: 'Loading the tool.', ja: 'ツールを読み込んでいます。' },
  missing: { ko: '이 화면을 찾을 수 없습니다.', en: 'This screen could not be found.', ja: 'この画面が見つかりません。' },
};

function Loading({ label }) {
  return <div className="v2-tool-loading"><LoadingProgress label={label} compact /></div>;
}

function ToolSurface({ surface, lang, colorMode, onNavigate }) {
  const tool = getWebTool(surface.toolId);
  if (!tool) return <p role="alert">{pick(TEXT.missing, lang)}</p>;
  const Tool = tool.component;
  return (
    <section className="v2-tool-host v2-tool-host--tool" data-tool={tool.id} data-color-mode={colorMode} aria-label={pick(surface.title, lang)}>
      <Suspense fallback={<Loading label={pick(TEXT.loadingTool, lang)} />}>
        <Tool isOpen onClose={() => onNavigate?.('back')} {...(tool.props ?? {})} />
      </Suspense>
    </section>
  );
}

export default function SurfaceView({ id, lang = 'ko', colorMode, onNavigate }) {
  const surface = getSurface(id);
  if (surface?.kind === 'tool') {
    // gdrive and onedrive share CloudBrowser; the key remounts it when the provider changes.
    return <ToolSurface key={surface.id} surface={surface} lang={lang} colorMode={colorMode} onNavigate={onNavigate} />;
  }
  const widget = surface ? WIDGETS[surface.id] : null;
  if (!widget) return <p className="v2-tabs-status" role="alert">{pick(TEXT.missing, lang)}</p>;
  const { Component, props, withLang } = widget;
  return (
    <section key={surface.id} className="v2-tool-host v2-tool-host--widget" data-surface={surface.id} data-color-mode={colorMode} aria-label={pick(surface.title, lang)}>
      <Suspense fallback={<Loading label={pick(TEXT.loading, lang)} />}>
        <Component {...props} {...(withLang ? { lang } : {})} />
      </Suspense>
    </section>
  );
}
