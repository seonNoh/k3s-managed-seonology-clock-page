import { useEffect, useEffectEvent, useState } from 'react';
import { requestJson } from '../../api/client.js';
import { loadBookmarks, selectQuickLinks } from '../../features/bookmarks/bookmarkApi.js';
import { useExchangeStatus } from '../../features/dashboard/DashboardWidgets.jsx';
import { FORTUNE_TEXT, SHELL_TEXT } from './i18n.js';

const loadTodos = ({ signal }) => requestJson('/api/todos', { signal });
const loadTabs = ({ signal }) => requestJson('/api/browser-stats', { signal });
const loadBriefing = ({ signal }) => requestJson('/api/briefing/latest', { signal });

function useResource(load, interval, refreshKey) {
  const [value, setValue] = useState(null);
  useEffect(() => {
    let controller;
    const refresh = async () => {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      try {
        const next = await load({ signal });
        if (!signal.aborted) setValue(next);
      } catch {
        if (!signal.aborted) setValue(null);
      }
    };
    refresh();
    const timer = setInterval(refresh, interval);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [load, interval, refreshKey]);
  return value;
}

function useBriefing(open, lang) {
  const [revision, setRevision] = useState(0);
  const latest = useResource(loadBriefing, 600000, revision);
  const notify = useEffectEvent((date) => {
    if (window.Notification?.permission === 'granted') {
      const t = SHELL_TEXT[lang];
      try { new Notification(t.briefing, { body: [date, t.arrival].filter(Boolean).join(' ') }); }
      catch { /* Some browsers require a service worker for notifications. */ }
    }
  });
  useEffect(() => {
    if (!window.EventSource) return;
    const source = new EventSource('/api/briefing/stream');
    source.addEventListener('briefing', (event) => {
      let payload;
      try { payload = JSON.parse(event.data); } catch { return; }
      setRevision((n) => n + 1);
      if (payload?.event === 'completed') notify(payload.target_date);
    });
    return () => source.close();
  }, []);
  const run = latest?.run;
  const id = run?.status === 'succeeded' ? String(run.id) : null;
  useEffect(() => {
    if (!open || !id) return;
    try { localStorage.setItem('briefing-last-seen-run', id); } catch { /* Storage disabled */ }
  }, [open, id]);
  let seen = null;
  try { seen = localStorage.getItem('briefing-last-seen-run'); } catch { /* Storage disabled */ }
  const result = latest?.detail?.structured_result;
  const sections = ['schedule_preparation', 'risks', 'action_items', 'decisions'].map((key) => result?.[key] ?? []);
  return {
    run, fresh: Boolean(id && id !== seen && !open),
    counts: result && sections.map((items) => items.length),
    headline: sections.flat().find((item) => item?.text)?.text,
  };
}

// Fortune.jsx uses the browser's calendar date, independently of the clock zone.
function dailyFortune(day, lang) {
  const seed = day.getFullYear() * 10000 + (day.getMonth() + 1) * 100 + day.getDate();
  const fraction = (offset) => {
    const x = Math.sin(seed + offset) * 10000;
    return x - Math.floor(x);
  };
  const messages = FORTUNE_TEXT[lang];
  return {
    score: Math.floor(fraction(8) * 40) + 60,
    overall: messages[Math.floor(fraction(1) * messages.length)],
  };
}

export function useHomeData(surface, lang, timeZone) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);
  const date = now.toLocaleDateString('en-US', {
    timeZone: timeZone === 'local' ? undefined : timeZone, month: 'numeric', day: 'numeric',
  });
  const rate = useExchangeStatus();
  const bookmarks = useResource(loadBookmarks, 60000, surface === 'bookmarks' || surface === 'services');
  const quickLinks = bookmarks ? selectQuickLinks(bookmarks) : null;
  const stats = useResource(loadTabs, 10000);
  const briefing = useBriefing(surface === 'briefing', lang);
  const todos = useResource(loadTodos, 10000, surface === 'todo')?.todos;
  const pending = todos?.filter((item) => !item.completed);
  const percent = todos?.length ? Math.round((todos.length - pending.length) / todos.length * 100) : 0;
  const fortunes = Array.from({ length: 8 }, (_, index) => {
    const day = new Date(now);
    day.setDate(now.getDate() - 7 + index);
    return dailyFortune(day, lang);
  });
  return {
    date, rate, quickLinks, stats: stats?.available ? stats : null, briefing, pending, percent,
    fortune: { ...fortunes.at(-1), scores: fortunes.map(({ score }) => score) },
  };
}

export function useSearchSuggestions(query) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!query || query.startsWith('/')) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const items = await requestJson('/api/suggest?q=' + encodeURIComponent(query), { signal: controller.signal });
        if (!controller.signal.aborted && Array.isArray(items)) {
          setResult({ query, items: items.filter((item) => typeof item === 'string').slice(0, 8) });
        }
      } catch { /* Local matches remain available when Google is unreachable. */ }
    }, 200);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query]);
  return result?.query === query ? result.items : [];
}
