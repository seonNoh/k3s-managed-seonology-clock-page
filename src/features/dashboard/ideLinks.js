import { useEffect, useState } from 'react';

import { API_BASE, apiFetch } from '../../api/client.js';
import { DASHBOARD_LINK_GROUPS } from './dashboardLinks.js';

export const MAX_IDE_LINKS = 12;
export const IDE_LINKS_EVENT = 'seonology:ide-links-changed';
const CACHE_KEY = 'clock-ide-links';
const BLOCKED_PROTOCOLS = new Set(['javascript:', 'data:', 'vbscript:', 'file:', 'blob:', 'about:', 'filesystem:']);

export const DEFAULT_IDE_LINKS = Object.freeze(
  DASHBOARD_LINK_GROUPS.find((group) => group.id === 'build').links
    .map(({ name, href }) => Object.freeze({ id: `ide-${name.toLowerCase().replace(/[^a-z\d]+/g, '')}`, name, url: href })),
);

// 앱 실행 링크(vscode:// 등)와 HTTP(S)를 허용하고, 스크립트·로컬 자원 스킴은 막는다. 서버 정책과 같다.
export function getSafeLaunchUrl(value) {
  if (typeof value !== 'string') return null;
  const candidate = value.trim();
  if (!candidate || candidate.length > 2048 || !/^[a-z][a-z\d+.-]*:/i.test(candidate)) return null;
  try {
    const parsed = new URL(candidate);
    if (BLOCKED_PROTOCOLS.has(parsed.protocol) || parsed.username || parsed.password) return null;
    return candidate;
  } catch {
    return null;
  }
}

export function isWebUrl(value) {
  return /^https?:/i.test(value ?? '');
}

async function requestIdeLinks(options = {}) {
  const response = await apiFetch(`${API_BASE}/api/ide-links`, {
    ...options,
    headers: { Accept: 'application/json', ...options.headers },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `IDE 숏컷 요청이 실패했습니다(${response.status}).`);
  return (data.links ?? []).filter((link) => getSafeLaunchUrl(link.url));
}

function readCache() {
  try {
    const cached = JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? 'null');
    return Array.isArray(cached) ? cached.filter((link) => getSafeLaunchUrl(link?.url) && link.name) : null;
  } catch {
    return null;
  }
}

function publish(links) {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(links));
  } catch {
    // 저장소를 쓸 수 없어도 화면 갱신은 계속한다.
  }
  window.dispatchEvent(new CustomEvent(IDE_LINKS_EVENT, { detail: links }));
}

export async function loadIdeLinks({ signal } = {}) {
  const links = await requestIdeLinks({ signal });
  publish(links);
  return links;
}

export async function saveIdeLinks(links) {
  const saved = await requestIdeLinks({
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ links: links.map(({ id, name, url }) => ({ id, name: String(name).trim(), url: String(url).trim() })) }),
  });
  publish(saved);
  return saved;
}

// 홈 화면용: 마지막으로 받은 목록을 먼저 보여 주고 서버 값으로 갱신한다.
export function useIdeLinks() {
  const [links, setLinks] = useState(() => readCache() ?? DEFAULT_IDE_LINKS);

  useEffect(() => {
    const controller = new AbortController();
    const onChange = (event) => setLinks(event.detail);
    window.addEventListener(IDE_LINKS_EVENT, onChange);
    loadIdeLinks({ signal: controller.signal }).catch(() => {});
    return () => {
      controller.abort();
      window.removeEventListener(IDE_LINKS_EVENT, onChange);
    };
  }, []);

  return links;
}
