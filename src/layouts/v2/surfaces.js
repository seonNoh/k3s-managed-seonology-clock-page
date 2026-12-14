// STUB (W2 replaces): surface registry.
// Category: { id, title: {ko,en,ja}, icon, subgroups?: [{ id, title }] }
// Surface:  { id, category, subgroup?, title: {ko,en,ja}, icon, keywords: string[], kind: 'widget'|'tool'|'settings', section?: string }
export const CATEGORIES = Object.freeze([
  { id: 'today', title: { ko: '오늘', en: 'Today', ja: '今日' }, icon: 'brief' },
]);
export const SURFACES = Object.freeze([
  { id: 'briefing', category: 'today', title: { ko: '브리핑', en: 'Briefing', ja: 'ブリーフィング' }, icon: 'brief', keywords: [], kind: 'widget' },
]);
export function getSurface(id) { return SURFACES.find((s) => s.id === id) ?? null; }
export function searchSurfaces(query, lang = 'ko') { const q = String(query).trim().toLowerCase(); return q ? SURFACES.filter((s) => (s.title[lang] ?? s.title.ko).toLowerCase().includes(q)) : []; }
export function surfacesInCategory(categoryId) { return SURFACES.filter((s) => s.category === categoryId); }
