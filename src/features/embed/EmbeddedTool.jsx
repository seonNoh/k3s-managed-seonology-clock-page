import { Component, lazy, Suspense, useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';

import LoadingProgress from '../../components/LoadingProgress.jsx';
import { getLoadedWebToolComponent, getWebTool } from '../tool-launcher/toolRegistry.web.js';
import {
  EMBED_READY_EVENT,
  EMBED_THEME_EVENT,
  isAllowedParentOrigin,
  mergeEmbedThemePayload,
  readEmbedTheme,
  readPreferredColorMode,
  resolveParentOrigin,
  subscribePreferredColorMode,
} from './embedRequest.js';
import './embed-typefaces.css';
import './embed-tool.css';
import './embed-tools-core.css';
import './embed-tools-infra.css';

// The embedding window owns the close control, so the tool's own close action is inert.
const noop = () => {};

function ToolError({ message, onRetry, canReload = false }) {
  const [dismissed, setDismissed] = useState(false);
  // Only dismiss this notice. The embedding console owns the window.
  if (dismissed) {
    return (
      <button className="embed-error-reopen" type="button" onClick={() => setDismissed(false)}>
        오류 안내 다시 보기
      </button>
    );
  }

  return (
    <div className="embed-error-scroll">
      <section className="embed-error">
        <h1 className={onRetry ? 'embed-tool-failed' : 'embed-tool-missing'} role="alert">{message}</h1>
        {onRetry && <button type="button" onClick={onRetry}>다시 시도</button>}
        {canReload && <button type="button" onClick={() => window.location.reload()}>페이지 새로고침</button>}
        <button type="button" onClick={() => setDismissed(true)}>닫기</button>
      </section>
    </div>
  );
}

class ToolErrorBoundary extends Component {
  state = { failed: false, Tool: this.props.tool.component };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  retry = () => {
    // React.lazy remembers the rejection. Let the registry choose the retry URL.
    this.setState({ failed: false, Tool: lazy(this.props.tool.load) });
  };

  render() {
    const { tool } = this.props;
    const { failed, Tool } = this.state;
    if (failed) {
      const loadFailed = !getLoadedWebToolComponent(tool.id);
      const message = loadFailed
        ? '도구를 불러오지 못했습니다.'
        : '도구 실행 중 오류가 발생했습니다.';
      return <ToolError message={message} onRetry={this.retry} canReload={loadFailed} />;
    }
    return (
      <div className="embed-tool-host">
        <Suspense fallback={<div className="embed-tool-loading"><LoadingProgress label={`${tool.name} 도구를 불러오는 중입니다.`} compact /></div>}>
          <Tool isOpen onClose={noop} {...(tool.props ?? {})} />
        </Suspense>
      </div>
    );
  }
}

function usePreferredColorMode() {
  return useSyncExternalStore(
    subscribePreferredColorMode,
    () => readPreferredColorMode(),
    () => 'light',
  );
}

function EmbeddedTool({ toolId }) {
  const preferredColorMode = usePreferredColorMode();
  const [embedState, setEmbedState] = useState(() => {
    const search = typeof window === 'undefined' ? '' : window.location.search;
    const initial = readEmbedTheme(search, preferredColorMode);
    return {
      theme: initial,
      hasParentTheme: initial.hasExplicitAppearance,
    };
  });
  const tool = getWebTool(toolId);

  const effectiveTheme =
    !embedState.hasParentTheme &&
    embedState.theme.uiTheme !== 'hud' &&
    embedState.theme.appearance !== preferredColorMode
      ? { ...embedState.theme, appearance: preferredColorMode }
      : embedState.theme;

  // Apply before paint so the tool never flashes in the other color mode or theme.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.embed = 'tool';
    root.dataset.uiTheme = effectiveTheme.uiTheme;
    root.dataset.colorMode = effectiveTheme.appearance;
    root.dataset.hudSpectrum = effectiveTheme.hudSpectrum;
    root.dataset.hudMotion = effectiveTheme.hudMotion;
    root.dataset.hudGlass = effectiveTheme.hudGlass;
    root.lang = effectiveTheme.locale;

    if (effectiveTheme.uiTheme === 'hud') {
      root.style.setProperty('--ui-scale', String(effectiveTheme.uiScale));
    } else {
      root.style.removeProperty('--ui-scale');
    }
  }, [
    effectiveTheme.uiTheme,
    effectiveTheme.appearance,
    effectiveTheme.hudSpectrum,
    effectiveTheme.hudMotion,
    effectiveTheme.hudGlass,
    effectiveTheme.locale,
    effectiveTheme.uiScale,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleMessage = (event) => {
      if (!window.parent || window.parent === window) return;
      if (event.source !== window.parent) return;
      if (!isAllowedParentOrigin(event.origin, window.location.origin)) return;
      if (!event.data || typeof event.data !== 'object') return;
      if (event.data.type !== EMBED_THEME_EVENT) return;

      setEmbedState((prev) => ({
        theme: mergeEmbedThemePayload(prev.theme, event.data),
        hasParentTheme: true,
      }));
    };

    window.addEventListener('message', handleMessage);

    if (window.parent && window.parent !== window) {
      const targetOrigin = resolveParentOrigin(window);
      if (targetOrigin) {
        window.parent.postMessage({ type: EMBED_READY_EVENT, toolId }, targetOrigin);
      }
    }

    return () => window.removeEventListener('message', handleMessage);
  }, [toolId]);

  useEffect(() => {
    document.title = tool ? tool.name : 'Tool not found';
  }, [tool]);

  return (
    <div
      className="embed-shell"
      data-embed-tool={tool?.id ?? ''}
      data-ui-theme={effectiveTheme.uiTheme}
      data-color-mode={effectiveTheme.appearance}
      data-hud-spectrum={effectiveTheme.hudSpectrum}
    >
      {tool ? (
        <ToolErrorBoundary key={tool.id} tool={tool} />
      ) : (
        <ToolError key={toolId} message={`도구를 찾을 수 없습니다: ${toolId}`} />
      )}
    </div>
  );
}

export default EmbeddedTool;
