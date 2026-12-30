/** Spreadsheet download as CSV, which Excel opens directly. */
export function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows.map((r) => r.map((v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Annual giving statement in a print window; the browser's "Save as PDF" makes the file. Returns false if the window was blocked. */
export function printStatement(s: { church: { name: string; address: string; phone: string }; member: string; membershipNo?: string; year: string; reference?: string; rows: { date: string; category: string; method: string; amount: string }[]; imported?: string; total: string }) {
  const w = window.open('', '_blank', 'width=820,height=900');
  if (!w) return false;
  const rows = s.rows.map((r) => `<tr><td>${esc(r.date)}</td><td>${esc(r.category)}</td><td>${esc(r.method)}</td><td class="n">${esc(r.amount)}</td></tr>`).join('');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Giving statement ${esc(s.year)} · ${esc(s.member)}</title>
<style>body{font:13px/1.5 system-ui,sans-serif;color:#1B2A4E;margin:40px}h1{font-size:20px;margin:0}p{margin:2px 0;color:#5C636B}table{width:100%;border-collapse:collapse;margin-top:24px}th,td{text-align:left;padding:10px 8px;border-bottom:1px solid #DDE0E6}th{font-size:12px;color:#5C636B}.n{text-align:right;font-variant-numeric:tabular-nums}tfoot td{font-weight:700;border-top:2px solid #1B2A4E}.note{margin-top:16px;font-size:11.5px}</style></head>
<body><h1>${esc(s.church.name)}</h1><p>${esc(s.church.address)} · ${esc(s.church.phone)}</p>
<h2 style="font-size:16px;margin-top:28px">Giving statement, January to December ${esc(s.year)}</h2>
<p><strong style="color:#1B2A4E">${esc(s.member)}</strong>${s.membershipNo ? ` · ${esc(s.membershipNo)}` : ''}</p>${s.reference ? `<p>Reference ${esc(s.reference)} · Period 1 January to 31 December ${esc(s.year)}</p>` : ''}
<table><thead><tr><th>Date</th><th>Category</th><th>Method</th><th class="n">Amount</th></tr></thead><tbody>${s.imported ? `<tr><td>Jan to Sep</td><td>Monthly totals from the paper books</td><td></td><td class="n">${esc(s.imported)}</td></tr>` : ''}${rows}</tbody>
<tfoot><tr><td colspan="3">Total</td><td class="n">${esc(s.total)}</td></tr></tfoot></table>
<p class="note">Anonymous gifts are not shown. Issued ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}. Thank you for your faithful giving.</p>
<script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
  return true;
}

/** A simple church document (certificate, letter, consent record) with the church header, ready to print or save as PDF. */
export function printLetter(s: { church: { name: string; address: string; phone: string }; title: string; to: string; reference: string; lines: string[] }) {
  const w = window.open('', '_blank', 'width=820,height=900');
  if (!w) return false;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(s.title)} · ${esc(s.to)}</title>
<style>body{font:14px/1.6 system-ui,sans-serif;color:#1B2A4E;margin:40px}h1{font-size:20px;margin:0}p{margin:6px 0;color:#363F48}.q{color:#5C636B;font-size:12.5px}</style></head>
<body><h1>${esc(s.church.name)}</h1><p class="q">${esc(s.church.address)} · ${esc(s.church.phone)}</p>
<h2 style="font-size:17px;margin-top:28px">${esc(s.title)}</h2><p class="q">Reference ${esc(s.reference)}</p>
<p><strong>${esc(s.to)}</strong></p>${s.lines.map((l) => `<p>${esc(l)}</p>`).join('')}
<p class="q" style="margin-top:24px">Issued ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}.</p>
<script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
  return true;
}

const today = () => new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const logo = () => new URL('brand/gracefields-logo.png', document.baseURI).href;

/** A member's statement for a date range, confirmed entries by type. Waiting payments are never on it. */
export function printGivingStatement(s: { church: { name: string; address: string; phone: string }; member: string; membershipNo?: string; branch?: string; signatory?: string; period: string; groups: { label: string; rows: { date: string; detail: string; method: string; amount: string }[]; total: string }[]; total: string }) {
  const w = window.open('', '_blank', 'width=820,height=900');
  if (!w) return false;
  const groups = s.groups
    .map((g) => `<tbody><tr class="g"><td colspan="4">${esc(g.label)}</td></tr>${g.rows.map((r) => `<tr><td>${esc(r.date)}</td><td>${esc(r.detail)}</td><td>${esc(r.method)}</td><td class="n">${esc(r.amount)}</td></tr>`).join('')}<tr class="st"><td colspan="3">Total ${esc(g.label.toLowerCase())}</td><td class="n">${esc(g.total)}</td></tr></tbody>`)
    .join('');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Giving statement · ${esc(s.member)}</title>
<style>body{font:13px/1.5 system-ui,sans-serif;color:#1B2A4E;margin:40px}header{display:flex;gap:16px;align-items:center}header img{width:56px;height:56px;object-fit:contain}h1{font-size:20px;margin:0}p{margin:2px 0;color:#5C636B}table{width:100%;border-collapse:collapse;margin-top:24px}th,td{text-align:left;padding:8px;border-bottom:1px solid #DDE0E6}th{font-size:12px;color:#5C636B}.n{text-align:right;font-variant-numeric:tabular-nums}.g td{font-weight:700;background:#F2F4F8;padding-top:12px}.st td{font-weight:700}tfoot td{font-weight:700;border-top:2px solid #1B2A4E;font-size:14px}.note{margin-top:16px;font-size:11.5px}</style></head>
<body><header><img src="${esc(logo())}" alt=""><div><h1>${esc(s.church.name)}</h1><p>${esc(s.church.address)} · ${esc(s.church.phone)}</p></div></header>
<h2 style="font-size:16px;margin-top:28px">Giving statement, ${esc(s.period)}</h2>
<p><strong style="color:#1B2A4E">${esc(s.member)}</strong>${s.membershipNo ? ` · ${esc(s.membershipNo)}` : ''}${s.branch ? ` · ${esc(s.branch)}` : ''}</p>
<table><thead><tr><th>Date paid</th><th>For</th><th>Method</th><th class="n">Amount</th></tr></thead>${groups || '<tbody><tr><td colspan="4">No confirmed giving in this period.</td></tr></tbody>'}
<tfoot><tr><td colspan="3">Total</td><td class="n">${esc(s.total)}</td></tr></tfoot></table>
<p class="note">Confirmed giving only. Payments still waiting to be confirmed are not included. Produced ${today()}. Thank you for your faithful giving.</p>${s.signatory ? `<p style="margin-top:40px;color:#1B2A4E">______________________________<br>${esc(s.signatory)}</p>` : ''}
<script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
  return true;
}

/** A report of several tables with the church header, ready to print or save as PDF. */
export function printTables(s: { church: { name: string }; title: string; subtitle: string; tables: { title: string; head: string[]; rows: string[][]; numeric?: number[] }[] }) {
  const w = window.open('', '_blank', 'width=1000,height=900');
  if (!w) return false;
  const tables = s.tables
    .map((t) => {
      const n = (i: number) => (t.numeric?.includes(i) ? ' class="n"' : '');
      return `<h3>${esc(t.title)}</h3><table><thead><tr>${t.head.map((h, i) => `<th${n(i)}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((c, i) => `<td${n(i)}>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    })
    .join('');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(s.title)}</title>
<style>body{font:12.5px/1.5 system-ui,sans-serif;color:#1B2A4E;margin:36px}h1{font-size:19px;margin:0}h3{font-size:14px;margin:26px 0 6px}p{margin:2px 0;color:#5C636B}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid #DDE0E6}th{font-size:11.5px;color:#5C636B}.n{text-align:right;font-variant-numeric:tabular-nums}</style></head>
<body><h1>${esc(s.church.name)}</h1><h2 style="font-size:16px;margin:16px 0 0">${esc(s.title)}</h2><p>${esc(s.subtitle)} · Produced ${today()}</p>${tables}
<script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
  return true;
}
