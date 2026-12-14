// Open tabs page. Production BrowserStats only renders a chip with a dropdown, so this wrapper reads the
// same endpoint (/api/browser-stats, every 10 s) and sends the same 'seonology-activate-tab' message,
// laid out as the proposal's tabs page (shared/clock-widgets.js renderBrowserStatsHTML).
import { useEffect, useState } from 'react';

import { requestJson } from '../../../api/client.js';
import LoadingProgress from '../../../components/LoadingProgress.jsx';
import { pick } from '../i18n.js';

const TEXT = {
  loading: { ko: '열린 탭을 불러오는 중입니다.', en: 'Loading open tabs.', ja: '開いているタブを読み込んでいます。' },
  unavailable: {
    ko: '브라우저 확장 프로그램이 연결되지 않아 탭 정보를 받을 수 없습니다.',
    en: 'The browser extension is not connected, so tab information is unavailable.',
    ja: 'ブラウザ拡張機能が接続されていないため、タブ情報を取得できません。',
  },
  search: { ko: '열린 탭 제목·도메인 검색', en: 'Search tab titles and domains', ja: 'タブのタイトル・ドメインを検索' },
  empty: { ko: '검색 결과가 없습니다.', en: 'No results found.', ja: '検索結果がありません。' },
  active: { ko: '활성 탭', en: 'Active tab', ja: 'アクティブなタブ' },
};

const summary = (lang, tabs, windows) => ({
  ko: [`열린 탭 ${tabs}개`, `창 ${windows}개`],
  en: [`${tabs} Open Tabs`, `${windows} Windows`],
  ja: [`開いているタブ ${tabs}件`, `ウィンドウ ${windows}件`],
}[lang] ?? [`열린 탭 ${tabs}개`, `창 ${windows}개`]);

const windowName = (lang, index) => ({ ko: `창 ${index}`, en: `Window ${index}`, ja: `ウィンドウ ${index}` }[lang] ?? `창 ${index}`);
const tabCount = (lang, count) => ({ ko: `${count}개`, en: `${count} tabs`, ja: `${count}件` }[lang] ?? `${count}개`);

function domainOf(url) {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return '';
  }
}

function faviconOf(tab) {
  return tab.favIconUrl && !tab.favIconUrl.startsWith('chrome://') ? tab.favIconUrl : null;
}

function activateTab(tab, windowId) {
  window.postMessage({ type: 'seonology-activate-tab', tabId: tab.id, windowId }, window.location.origin);
}

export default function BrowserTabsSurface({ lang }) {
  const [stats, setStats] = useState(undefined);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let controller;
    const load = async () => {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      try {
        const data = await requestJson('/api/browser-stats', { signal });
        if (!signal.aborted) setStats(data?.available ? data : null);
      } catch {
        if (!signal.aborted) setStats(null);
      }
    };
    load();
    const interval = setInterval(load, 10000);
    return () => {
      clearInterval(interval);
      controller.abort();
    };
  }, []);

  if (stats === undefined) return <LoadingProgress label={pick(TEXT.loading, lang)} compact />;
  if (!stats) return <p className="v2-tabs-status" role="status">{pick(TEXT.unavailable, lang)}</p>;

  const needle = query.trim().toLowerCase();
  const groups = (stats.tabs?.byWindow ?? []).map((win, index) => ({
    ...win,
    index: index + 1,
    tabs: (win.tabs ?? []).filter((tab) => !needle
      || String(tab.title ?? '').toLowerCase().includes(needle)
      || domainOf(tab.url).toLowerCase().includes(needle)),
  })).filter((win) => win.tabs.length);
  const [tabsLabel, windowsLabel] = summary(lang, stats.tabs?.total ?? 0, stats.windows ?? 0);

  return (
    <div className="cw-brief-panel v2-tabs">
      <div className="ct-row-between">
        <div>
          <strong className="mono v2-tabs-total">{tabsLabel}</strong> <span className="v2-tabs-sub">· {windowsLabel}</span>
        </div>
        <input
          type="search"
          className="cw-todo-input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={pick(TEXT.search, lang)}
          aria-label={pick(TEXT.search, lang)}
        />
      </div>
      {groups.map((win) => (
        <section className="ct-subcard" key={win.windowId}>
          <div className="ct-row-between ct-sec-label">
            <strong>{windowName(lang, win.index)}</strong>
            <span className="mono cw-btag">{tabCount(lang, win.tabs.length)}</span>
          </div>
          <div className="ct-table">
            {win.tabs.map((tab) => {
              const favicon = faviconOf(tab);
              return (
                <button
                  type="button"
                  className="ct-trow"
                  key={tab.id}
                  title={tab.url}
                  aria-current={tab.active ? 'true' : undefined}
                  onClick={() => activateTab(tab, win.windowId)}
                >
                  <span>
                    {favicon
                      ? <img src={favicon} alt="" width="16" height="16" onError={(event) => { event.currentTarget.hidden = true; }} />
                      : <span className={`ct-dot ${tab.active ? 'on' : 'off'}`} />}
                    <strong>{tab.title}</strong>
                  </span>
                  <span className="mono">{domainOf(tab.url)}{tab.active ? ` · ${pick(TEXT.active, lang)}` : ''}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
      {!groups.length && <p className="v2-tabs-status" role="status">{pick(TEXT.empty, lang)}</p>}
    </div>
  );
}
