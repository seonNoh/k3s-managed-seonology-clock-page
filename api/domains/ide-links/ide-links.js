// 홈 화면 IDE 숏컷 목록. 앱 실행 링크(vscode://, jetbrains:// 등)를 허용하되
// 스크립트를 실행하거나 로컬 자원을 여는 스킴은 막는다.
const MAX_IDE_LINKS = 12;
const MAX_NAME_LENGTH = 40;
const MAX_URL_LENGTH = 2048;
const BLOCKED_PROTOCOLS = new Set(['javascript:', 'data:', 'vbscript:', 'file:', 'blob:', 'about:', 'filesystem:']);

const DEFAULT_IDE_LINKS = Object.freeze([
  Object.freeze({ id: 'ide-vscode', name: 'VS Code', url: 'vscode://' }),
  Object.freeze({ id: 'ide-intellij', name: 'IntelliJ', url: 'jetbrains://idea/' }),
  Object.freeze({ id: 'ide-kiro', name: 'Kiro', url: 'kiro://' }),
  Object.freeze({ id: 'ide-antigravity', name: 'Anti Gravity', url: 'antigravity://' }),
]);

function normalizeLaunchUrl(value) {
  if (typeof value !== 'string') return null;
  const candidate = value.trim();
  if (!candidate || candidate.length > MAX_URL_LENGTH) return null;
  if (!/^[a-z][a-z\d+.-]*:/i.test(candidate)) return null;
  try {
    const parsed = new URL(candidate);
    if (BLOCKED_PROTOCOLS.has(parsed.protocol)) return null;
    if (parsed.username || parsed.password) return null;
    return candidate;
  } catch {
    return null;
  }
}

function normalizeIdeLink(value, index) {
  if (!value || typeof value !== 'object') return null;
  const name = typeof value.name === 'string' ? value.name.trim().slice(0, MAX_NAME_LENGTH) : '';
  const url = normalizeLaunchUrl(value.url);
  if (!name || !url) return null;
  const id = typeof value.id === 'string' && /^[\w-]{1,64}$/.test(value.id) ? value.id : `ide-${Date.now()}-${index}`;
  return { id, name, url };
}

// 저장된 값을 읽을 때: 잘못된 항목은 버리고 나머지를 돌려준다.
function sanitizeIdeLinks(value) {
  if (!Array.isArray(value)) return DEFAULT_IDE_LINKS.map((link) => ({ ...link }));
  return value.slice(0, MAX_IDE_LINKS).map(normalizeIdeLink).filter(Boolean);
}

// 사용자가 저장할 때: 항목 하나라도 잘못되면 거부한다.
function parseIdeLinksInput(value) {
  if (!Array.isArray(value)) return { error: 'links 배열이 필요합니다.' };
  if (value.length > MAX_IDE_LINKS) return { error: `IDE 숏컷은 ${MAX_IDE_LINKS}개까지 저장할 수 있습니다.` };
  const links = value.map(normalizeIdeLink);
  if (links.some((link) => !link)) return { error: '이름과 실행 링크(예: vscode://)를 확인해 주세요.' };
  const ids = new Set();
  for (const link of links) {
    if (ids.has(link.id)) link.id = `${link.id}-${ids.size}`;
    ids.add(link.id);
  }
  return { links };
}

module.exports = {
  DEFAULT_IDE_LINKS,
  MAX_IDE_LINKS,
  normalizeLaunchUrl,
  parseIdeLinksInput,
  sanitizeIdeLinks,
};
