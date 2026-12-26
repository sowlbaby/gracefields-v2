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
