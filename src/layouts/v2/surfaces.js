// v2 surface registry: every production screen and tool, grouped by the proposal's categories.
// Category: { id, title: {ko,en,ja}, icon, hash, subgroups?: [{ id, title }] }
// Surface:  { id, category, subgroup?, title: {ko,en,ja}, icon, hash, keywords: string[],
//             kind: 'widget'|'tool'|'settings', toolId?, section?, code?, directory? }
// Titles, grouping and hashes follow proposals/01-sonoma-ambient-island/app.js (navText, categories, routes,
// pageAliases) and shared/clock-domain.js (UI_TEXT, TOOL_CATALOG). Production tool names and aliases are
// merged into the keywords from @seonology/toolkit-core/catalog, so search also finds the v1 names.
import { getToolMetadata } from '@seonology/toolkit-core/catalog';

const t = (ko, en, ja) => Object.freeze({ ko, en, ja });

export const CATEGORIES = Object.freeze([
  { id: 'today', title: t('오늘', 'Today', '今日'), icon: 'brief', hash: '#/today' },
  { id: 'life', title: t('생활 정보', 'Daily info', '生活情報'), icon: 'sun', hash: '#/life' },
  { id: 'ops', title: t('운영', 'Operations', '運用'), icon: 'infra', hash: '#/tools/ops' },
  { id: 'work', title: t('작업 도구', 'Workspace', '作業ツール'), icon: 'notes', hash: '#/tools/work' },
  {
    id: 'dev',
    title: t('개발·네트워크', 'Dev & network', '開発・ネットワーク'),
    icon: 'layers',
    hash: '#/tools/dev',
    subgroups: Object.freeze([
      Object.freeze({ id: 'utilities', title: t('개발 유틸', 'Dev utilities', '開発ツール') }),
      Object.freeze({ id: 'network', title: t('네트워크', 'Network', 'ネットワーク') }),
      Object.freeze({ id: 'delivery', title: t('배포·SRE', 'Delivery & SRE', 'デプロイ・SRE') }),
    ]),
  },
  { id: 'settings', title: t('설정', 'Settings', '設定'), icon: 'sliders', hash: '#/settings' },
].map((category) => Object.freeze(category)));

// The all-tools directory (proposal route 'tools', drawn by the shell like a category directory).
export const TOOLS_DIRECTORY = Object.freeze({
  id: 'tools', title: t('전체 30종 도구', 'All 30 Tools', '全30種ツール'), icon: 'grid', hash: '#/tools',
});

const PAGES = [
  // today: proposal pages briefing, todo, calendar, pulse (pulse = Fortune + TodayInHistory)
  ['briefing', 'today', t('모닝 브리핑', 'Morning Briefing', 'モーニングブリーフィング'), 'brief',
    ['아침 요약', 'daily summary', '朝のまとめ', 'ブリーフィング', 'briefing', '브리핑', '메일', '일정', 'mail', 'schedule']],
  ['todo', 'today', t('할 일', 'Todo', 'タスク'), 'check',
    ['할일 목록', 'tasks', 'to-do', 'やること', 'todo list']],
  ['calendar', 'today', t('캘린더 · 휴일', 'Calendar', 'カレンダー'), 'calendar',
    ['달력', '휴일', 'holidays', '予定', '祝日', '일정', 'events']],
  ['pulse', 'today', t('오늘의 운세 · 역사', 'Fortune · History', '今日の運勢 · 歴史'), 'star',
    ['운세', '역사', 'horoscope', 'history', '占い', '歴史', 'fortune', '오늘의 역사', 'today in history']],
  // life: proposal pages weather, exchange, tabs, bookmarks (+ services route #/life/services)
  ['weather', 'life', t('날씨 · JMA', 'Weather · JMA', '天気 · 気象庁'), 'sun',
    ['기상', '일기예보', 'forecast', 'JMA', '天気予報', '날씨', 'weather', '미세먼지', 'AQI', '대기질']],
  ['exchange', 'life', t('환율', 'Exchange', '為替レート'), 'exchange',
    ['환전', 'currency', 'rates', 'forex', '為替', 'JPY', 'KRW', '엔화']],
  ['tabs', 'life', t('열린 탭', 'Open Tabs', '開いているタブ'), 'tabs',
    ['브라우저 탭', 'browser tabs', '開いたタブ', 'タブ一覧', 'windows', '창']],
  ['bookmarks', 'life', t('즐겨찾기', 'Bookmarks', 'ブックマーク'), 'bookmark',
    ['북마크', '바로가기', 'favorites', 'quick links', 'お気に入り', '퀵 링크', 'クイックリンク']],
  ['services', 'life', t('서비스', 'Services', 'サービス'), 'grid',
    ['SEONOLOGY', '서비스 허브', 'service hub', 'サービス一覧', 'apps'], { directory: false, hash: '#/life/services' }],
];

// Proposal TOOL_CATALOG order and names; grouping from app.js categories.
const TOOLS = [
  ['ops', null, 'infra', 'IF', t('인프라 대시보드', 'Infrastructure', 'インフラ監視'), 'infra', ['k3s', 'kubernetes', 'cluster', 'mesh']],
  ['ops', null, 'repos', 'RP', t('저장소 카탈로그', 'Repositories', 'リポジトリ'), 'repos', ['git', 'gitea', 'github']],
  ['ops', null, 'nas', 'NS', t('NAS 파일 탐색기', 'NAS Browser', 'NASファイル'), 'folder', ['synology', 'storage', 'files']],
  ['ops', null, 'gdrive', 'GD', t('Google Drive', 'Google Drive', 'Google Drive'), 'gdrive', ['cloud', 'drive']],
  ['ops', null, 'onedrive', 'OD', t('OneDrive', 'OneDrive', 'OneDrive'), 'onedrive', ['microsoft', 'cloud']],
  ['work', null, 'clipboard', 'CB', t('클립보드 이미지', 'Clipboard Images', 'クリップ画像'), 'clipboard', ['paste', 'screenshot', 'image']],
  ['work', null, 'notes', 'NT', t('빠른 노트', 'Notes', 'クイックノート'), 'notes', ['memo', 'scratch']],
  ['work', null, 'chat', 'AI', t('AI 멀티모델 챗', 'AI Chat', 'AIチャット'), 'chat', ['assistant', 'translate', 'claude', 'gemini']],
  ['work', null, 'markdown', 'MD', t('Markdown 프리뷰', 'Markdown Studio', 'Markdownプレビュー'), 'edit', ['md', 'preview']],
  ['work', null, 'mermaid', 'MM', t('Mermaid 다이어그램', 'Mermaid Editor', 'Mermaid図'), 'compass', ['diagram', 'graph']],
  ['work', null, 'excel', 'XL', t('Excel -> Markdown', 'Excel to Markdown', '表->Markdown'), 'grid', ['csv', 'tsv', 'table']],
  ['work', null, 'textcounter', 'TC', t('텍스트 카운터', 'Text Counter', '文字バイト数'), 'info', ['words', 'bytes', 'chars']],
  ['work', null, 'archicon', 'AR', t('아키텍처 아이콘 검색', 'Arch Icon Search', '構成図アイコン'), 'search', ['svg', 'icon']],
  ['dev', 'utilities', 'json', 'JS', t('JSON 포매터', 'JSON Formatter', 'JSON整形'), 'copy', ['pretty', 'minify']],
  ['dev', 'utilities', 'base64', 'B6', t('Base64 코덱', 'Base64 Codec', 'Base64変換'), 'swap', ['encode', 'decode']],
  ['dev', 'utilities', 'epoch', 'EP', t('Epoch 타임스탬프', 'Epoch Converter', 'Epoch変換'), 'clock', ['unix', 'timestamp']],
  ['dev', 'utilities', 'cron', 'CR', t('Cron 스케줄 편집기', 'Cron Editor', 'Cron編集'), 'calendar', ['schedule', 'crontab']],
  ['dev', 'utilities', 'regex', 'RX', t('정규식 테스터', 'Regex Tester', '正規表現'), 'search', ['regexp', 'pattern']],
  ['dev', 'utilities', 'password', 'RG', t('난수 키 생성기', 'Random Generator', '乱数生成'), 'shield', ['random', 'pw']],
  ['dev', 'utilities', 'color', 'CL', t('컬러 · 명도 대비', 'Color Picker', 'カラーピッカー'), 'palette', ['hex', 'rgb', 'contrast']],
  ['dev', 'utilities', 'unit', 'UN', t('단위 변환기', 'Unit Converter', '単位変換'), 'exchange', ['convert', 'mib', 'gib', 'pyeong']],
  ['dev', 'network', 'speedtest', 'SP', t('네트워크 속도 측정', 'Speed Test', '回線速度測定'), 'zap', ['bandwidth', 'ping']],
  ['dev', 'network', 'subnet', 'SN', t('CIDR 서브넷 시각화', 'CIDR / Subnet', 'CIDR可視化'), 'layers', ['cidr', 'netmask', 'vpc']],
  ['dev', 'network', 'dns', 'DN', t('DNS 레코드 조회', 'DNS Lookup', 'DNS照会'), 'compass', ['domain', 'dig']],
  ['dev', 'network', 'ip', 'IP', t('IP · 헤더 분석기', 'IP & Header Lookup', 'IP · ヘッダ確認'), 'link', ['network', 'asn']],
  ['dev', 'delivery', 'slo', 'SL', t('SLO 에러 버짓', 'SLO / SLI Calc', 'SLOバジェット'), 'alert', ['sli', 'availability']],
  ['dev', 'delivery', 'cicd', 'CI', t('CI/CD 파이프라인 뷰어', 'CI/CD Visualizer', 'CI/CD可視化'), 'activity', ['pipeline', 'dag']],
  ['dev', 'delivery', 'rbac', 'RB', t('K8s RBAC 시각화', 'RBAC Visualizer', 'RBAC権限図'), 'shield', ['role', 'serviceaccount']],
  ['dev', 'delivery', 'terraform', 'TF', t('IaC State 파서', 'IaC State Parser', 'IaC状態解析'), 'layers', ['tf', 'state']],
  ['dev', 'delivery', 'gl2gh', 'GG', t('CI YAML 변환기', 'GitLab to GitHub', 'CI定義変換'), 'refresh', ['actions', 'yaml']],
];

// Settings sections drawn by SettingsPanel (W3). Titles match its section headings.
const SETTINGS = [
  ['settings', null, t('설정', 'Settings', '設定'), 'sliders',
    ['설정', 'settings', 'preferences', '環境設定', 'options']],
  ['settings:version', 'version', t('디자인 버전', 'Design version', 'デザインバージョン'), 'layers',
    ['v1', 'v2', 'Split', 'Classic', '레이아웃', 'layout', 'レイアウト', '디자인', 'design', 'デザイン']],
  ['settings:theme', 'theme', t('화면 모드', 'Appearance', '画面モード'), 'moon',
    ['다크', '라이트', 'dark', 'light', 'ダーク', 'ライト', '테마', 'theme', 'テーマ', '색상 모드', 'color mode']],
  ['settings:palette', 'palette', t('컬러 팔레트', 'Color Palette', 'カラーパレット'), 'palette',
    ['색상', '색상표', '화면 배율', 'colors', 'colour palette', 'zoom', '配色', '拡大率', '글자 크기', 'text size', '文字サイズ', 'accent', '강조색']],
  ['settings:effects', 'effects', t('배경 효과', 'Effects', '背景エフェクト'), 'spark',
    ['날씨 효과', '배경 설정', 'background effects', 'weather effects', '背景効果', '눈', 'snow', '雪',
      '커서', 'cursor', 'glow', 'animation', 'カーソル']],
  ['settings:time', 'time', t('시간', 'Time', '時刻'), 'clock',
    ['시간대', 'timezone', 'time zone', 'tz', 'UTC', 'KST', 'JST', 'タイムゾーン', '시계', 'clock', '時計',
      '시계 스타일', 'clock style', 'LED', '워드 클락', 'word clock']],
  ['settings:language', 'language', t('언어', 'Language', '言語'), 'compass',
    ['언어', 'language', '言語', '한국어', 'English', '日本語', 'ko', 'en', 'ja']],
];

function toolKeywords(id, code, aliases) {
  const meta = getToolMetadata(id);
  return Object.freeze([...new Set([id, code, ...aliases, ...(meta ? [meta.name, ...meta.aliases] : [])])]);
}

export const SURFACES = Object.freeze([
  ...PAGES.map(([id, category, title, icon, keywords, extra = {}]) => Object.freeze({
    id, category, title, icon,
    hash: extra.hash ?? `${CATEGORIES.find((c) => c.id === category).hash}/${id}`,
    keywords: Object.freeze([id, ...keywords]),
    kind: 'widget',
    ...(extra.directory === false ? { directory: false } : {}),
  })),
  ...TOOLS.map(([category, subgroup, toolId, code, title, icon, aliases]) => Object.freeze({
    id: `tool:${toolId}`, category, ...(subgroup ? { subgroup } : {}), title, icon,
    hash: `${CATEGORIES.find((c) => c.id === category).hash}/${toolId}`,
    keywords: toolKeywords(toolId, code, aliases),
    kind: 'tool', toolId, code,
  })),
  ...SETTINGS.map(([id, section, title, icon, keywords]) => Object.freeze({
    id, category: 'settings', title, icon,
    hash: section ? `#/settings/${section}` : '#/settings',
    keywords: Object.freeze(keywords),
    kind: 'settings',
    ...(section ? { section } : {}),
  })),
]);

const SURFACES_BY_ID = new Map(SURFACES.map((surface) => [surface.id, surface]));

export function getSurface(id) {
  return SURFACES_BY_ID.get(id) ?? null;
}

// Directory order. Surfaces with directory:false (services) stay routable and searchable,
// as in the proposal, where 'services' has a route but no tile.
export function surfacesInCategory(categoryId) {
  return SURFACES.filter((surface) => surface.category === categoryId && surface.directory !== false);
}

// Links shared before the proposal moved these entries keep working (app.js surfaceByHash aliases).
const HASH_ALIASES = Object.freeze({
  '#/life/effects': 'settings:effects',
  '#/tools/ops/clipboard': 'tool:clipboard',
  '#/tools/dev/archicon': 'tool:archicon',
});

const SURFACE_BY_HASH = new Map([
  ...CATEGORIES.map((category) => [category.hash, `category:${category.id}`]),
  [TOOLS_DIRECTORY.hash, TOOLS_DIRECTORY.id],
  ...SURFACES.map((surface) => [surface.hash, surface.id]),
  ...Object.entries(HASH_ALIASES),
]);

// '#/today/briefing' -> 'briefing', '#/tools/dev' -> 'category:dev', '#/tools' -> 'tools', unknown -> null.
export function surfaceIdFromHash(hash) {
  return SURFACE_BY_HASH.get(String(hash ?? '')) ?? null;
}

export function hashForSurface(id) {
  if (!id) return '#/';
  if (id === TOOLS_DIRECTORY.id) return TOOLS_DIRECTORY.hash;
  if (id.startsWith('category:')) return CATEGORIES.find((c) => `category:${c.id}` === id)?.hash ?? null;
  return getSurface(id)?.hash ?? null;
}

const LANGS = ['ko', 'en', 'ja'];
const searchKey = (value) => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[\s·・\-_/]/g, '');
// '/json', '/도구 json', '/tools json', '/ツール json' search tools only (proposal installSuggestions).
const TOOL_PREFIX = /^\/(?:도구|tools?|ツール)?(?:\s+|$)/i;

const SEARCH_INDEX = SURFACES.map((surface) => {
  const category = CATEGORIES.find((c) => c.id === surface.category);
  const subgroup = category?.subgroups?.find((g) => g.id === surface.subgroup);
  return {
    surface,
    exact: [surface.id, surface.toolId, surface.code, ...LANGS.map((lang) => surface.title[lang])].filter(Boolean).map(searchKey),
    words: surface.keywords.map(searchKey),
    groups: [category, subgroup].filter(Boolean).flatMap((group) => LANGS.map((lang) => searchKey(group.title[lang]))),
  };
});

// Ranked: exact id/code/title, title prefix, title or keyword substring, category name. Registry order breaks ties.
export function searchSurfaces(query, lang = 'ko') {
  const raw = String(query ?? '').trim();
  const toolsOnly = raw.startsWith('/');
  const key = searchKey(toolsOnly ? raw.replace(TOOL_PREFIX, '') : raw);
  if (!key && !toolsOnly) return [];
  const own = (entry) => searchKey(entry.surface.title[lang] ?? entry.surface.title.ko);
  const ranked = [];
  SEARCH_INDEX.forEach((entry, order) => {
    if (toolsOnly && entry.surface.kind !== 'tool') return;
    let rank;
    if (!key) rank = 3;
    else if (entry.exact.includes(key)) rank = 0;
    else if (own(entry).startsWith(key) || entry.exact.some((word) => word.startsWith(key))) rank = 1;
    else if (entry.exact.some((word) => word.includes(key)) || entry.words.some((word) => word.includes(key))) rank = 2;
    else if (entry.groups.some((word) => word.includes(key))) rank = 3;
    else return;
    ranked.push({ rank, order, surface: entry.surface });
  });
  return ranked.sort((a, b) => a.rank - b.rank || a.order - b.order).map((item) => item.surface);
}
