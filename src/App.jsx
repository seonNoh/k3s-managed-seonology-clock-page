import { lazy, Suspense, useLayoutEffect } from 'react';
import LoadingProgress from './components/LoadingProgress.jsx';
import SplitConsoleDashboard from './layouts/SplitConsoleDashboard.jsx';
import { usePreferences } from './hooks/usePreferences.js';
import { startUiTransition } from './ui/startUiTransition.js';
import EmbeddedTool from './features/embed/EmbeddedTool.jsx';
import { currentEmbedRequest } from './features/embed/embedRequest.js';
import './app-shell.css';
import './styles/modal-system.css';

const SonomaDashboard = lazy(() => import('./layouts/v2/SonomaDashboard.jsx'));
const ClassicDashboard = lazy(() => import('./layouts/ClassicDashboard.jsx'));

// Read once at startup: embed mode renders a single tool without the dashboard shell,
// so layout-wide effects (geolocation, notifications, briefing SSE, background effects) never start.
const EMBED_REQUEST = currentEmbedRequest();

function App() {
  if (EMBED_REQUEST) return <EmbeddedTool toolId={EMBED_REQUEST.toolId} />;
  return <DashboardApp />;
}

function DashboardApp() {
  const [prefs, setPref] = usePreferences();
  const { designVersion, layout, colorMode, clockTheme, snowEnabled } = prefs;

  useLayoutEffect(() => {
    document.documentElement.dataset.design = designVersion;
    document.documentElement.dataset.colorMode = colorMode;
  }, [designVersion, colorMode]);

  if (designVersion === 'v2') {
    return (
      <Suspense fallback={null}>
        <SonomaDashboard prefs={prefs} setPref={setPref} />
      </Suspense>
    );
  }

  const updateViewPreference = (name, value) => {
    startUiTransition(() => setPref(name, value));
  };

  return (
    <div className="app-shell" data-color-mode={colorMode}>
      <nav className="view-controls" aria-label="화면 설정">
        <div className="view-control-group" aria-label="레이아웃 선택">
          <button
            type="button"
            aria-label="Split Console 레이아웃"
            aria-pressed={layout === 'split'}
            onClick={() => updateViewPreference('layout', 'split')}
          >
            Split
          </button>
          <button
            type="button"
            aria-label="Classic 레이아웃"
            aria-pressed={layout === 'classic'}
            onClick={() => updateViewPreference('layout', 'classic')}
          >
            Classic
          </button>
        </div>
        <div className="view-control-group" aria-label="색상 모드 선택">
          <button
            type="button"
            aria-label="Light mode"
            aria-pressed={colorMode === 'light'}
            onClick={() => updateViewPreference('colorMode', 'light')}
          >
            Light
          </button>
          <button
            type="button"
            aria-label="Dark mode"
            aria-pressed={colorMode === 'dark'}
            onClick={() => updateViewPreference('colorMode', 'dark')}
          >
            Dark
          </button>
        </div>
        <button type="button" onClick={() => updateViewPreference('designVersion', 'v2')}>v2</button>
      </nav>

      {layout === 'classic' ? (
        <Suspense fallback={<div className="app-layout-loading"><LoadingProgress label="Classic 화면을 불러오는 중입니다." detail="레이아웃 모듈을 준비하고 있습니다." /></div>}>
          <ClassicDashboard colorMode={colorMode} />
        </Suspense>
      ) : (
        <SplitConsoleDashboard
          colorMode={colorMode}
          clockTheme={clockTheme}
          onClockThemeChange={value => setPref('clockTheme', value)}
          snowEnabled={snowEnabled}
          onSnowEnabledChange={value => setPref('snowEnabled', value)}
        />
      )}
    </div>
  );
}

export default App;
