import { MENU_PAGES, pageMeta, SETTINGS } from './registry';
import { PageId } from './types';

export interface SearchResult {
  id: string;
  label: string;
  context: string;
  path: string;
  page: PageId;
  key?: string;
}

const pageLabel = (p: PageId) => (p === 'features' ? 'Branch features' : pageMeta(p)?.label ?? p);

export const settingPath = (key: string, page: PageId) => `/settings/${page}?focus=${encodeURIComponent(key)}`;

/** "Search settings": finds settings by label, help, keywords and list values, plus whole pages. */
export function searchSettings(query: string, limit = 12): SearchResult[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const scored: (SearchResult & { score: number; order: number })[] = [];
  SETTINGS.forEach((d, order) => {
    const label = d.label.toLowerCase();
    const keywordList = (d.keywords ?? []).map((k) => k.toLowerCase());
    const keywords = keywordList.join(' ');
    const values = Array.isArray(d.default) ? d.default.join(' ').toLowerCase() : String(d.default).toLowerCase();
    const rest = `${d.help} ${d.card}`.toLowerCase();
    const score = label.replace(/s$/, '') === q ? 7 : label.startsWith(q) ? 6 : keywordList.includes(q) ? 5 : label.includes(q) ? 4 : keywords.includes(q) ? 3 : values.includes(q) ? 2 : rest.includes(q) ? 1 : 0;
    if (score) scored.push({ id: d.key, key: d.key, label: d.label, context: `${pageLabel(d.page)} · ${d.card}`, path: settingPath(d.key, d.page), page: d.page, score, order });
  });
  // Ties keep registry order, so the main setting for a word comes first.
  MENU_PAGES.forEach((p) => {
    if (p.label.toLowerCase().includes(q) || p.intro.toLowerCase().includes(q)) {
      scored.push({ id: `page-${p.id}`, label: p.label, context: 'Settings page', path: p.id === 'overview' ? '/settings' : `/settings/${p.id}`, page: p.id, score: 3.5, order: -1 });
    }
  });
  return scored.sort((a, b) => b.score - a.score || a.order - b.order).slice(0, limit);
}
