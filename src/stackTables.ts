/*
 * On phones, tables show each row as a card (see "Tables on phones" in index.css). The card lines need
 * their column heading, so this copies each <th> text onto the matching body cells as data-label.
 * It runs again whenever the page changes, because tables render and re-render at any time.
 */

function headings(table: HTMLTableElement): string[] {
  const row = table.tHead?.rows[table.tHead.rows.length - 1];
  if (!row) return [];
  const out: string[] = [];
  for (const cell of Array.from(row.cells)) {
    const text = (cell.textContent ?? '').replace(/\s+/g, ' ').trim();
    for (let i = 0; i < cell.colSpan; i++) out.push(text);
  }
  return out;
}

function label(table: HTMLTableElement) {
  if (table.classList.contains('gf-keep-table')) return;
  const heads = headings(table);
  if (!heads.length) return;
  for (const body of [...Array.from(table.tBodies), ...(table.tFoot ? [table.tFoot] : [])]) {
    for (const row of Array.from(body.rows)) {
      let col = 0;
      for (const cell of Array.from(row.cells)) {
        const text = cell.colSpan > 1 ? '' : heads[col] ?? '';
        if (cell.getAttribute('data-label') !== text) cell.setAttribute('data-label', text);
        col += cell.colSpan;
      }
    }
  }
}

export function startStackTables() {
  let queued = false;
  const run = () => {
    queued = false;
    document.querySelectorAll<HTMLTableElement>('#root table').forEach(label);
  };
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(run);
  };
  run();
  new MutationObserver(queue).observe(document.getElementById('root') ?? document.body, { childList: true, subtree: true, characterData: true });
}
