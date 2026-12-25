/**
 * A small Excel (.xlsx) writer with no dependencies: a stored (uncompressed) ZIP of SpreadsheetML.
 * Numbers and dates are real values, headers are bold and frozen, and every sheet has filters.
 * Text that Excel could read as a formula (= + - @) is stored as text with a quote prefix.
 */

export type XCell = string | number | null | { date: string } | { pct: number } | { money: number };

export interface XSheet {
  name: string;
  /** Rows above the table, e.g. a title. The table header is the first row after them. */
  preamble?: XCell[][];
  headers?: string[];
  rows: XCell[][];
  /** Column widths in characters; worked out from the content when left out. */
  widths?: number[];
}

export interface XBook {
  sheets: XSheet[];
  creator: string;
  /** ISO timestamp of the export. */
  created: string;
  title: string;
}

/* ---------------- zip ---------------- */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Files stored without compression, which every spreadsheet program reads. */
export function zip(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  // 24 Dec 2026, 12:00 in DOS date and time.
  const time = (12 << 11) | (0 << 5);
  const date = ((2026 - 1980) << 9) | (12 << 5) | 24;
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint16(8, 0, true);
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, f.data.length, true);
    local.setUint32(22, f.data.length, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    chunks.push(new Uint8Array(local.buffer), name, f.data);
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(4, 20, true);
    cd.setUint16(6, 20, true);
    cd.setUint16(8, 0x0800, true);
    cd.setUint16(10, 0, true);
    cd.setUint16(12, time, true);
    cd.setUint16(14, date, true);
    cd.setUint32(16, crc, true);
    cd.setUint32(20, f.data.length, true);
    cd.setUint32(24, f.data.length, true);
    cd.setUint16(28, name.length, true);
    cd.setUint32(42, offset, true);
    central.push(new Uint8Array(cd.buffer), name);
    offset += 30 + name.length + f.data.length;
  }
  const cdSize = central.reduce((n, c) => n + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true);
  end.setUint32(16, offset, true);
  const all = [...chunks, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const c of all) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/* ---------------- sheets ---------------- */

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

/** Text starting like a formula would run if someone retyped the cell; it is kept as text. */
export const looksLikeFormula = (s: string) => /^[=+\-@\t\r]/.test(s);

/** Excel's day number: days since 30 Dec 1899. */
export const excelDate = (iso: string) => Math.round((Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 86400000);

export const colName = (n: number) => {
  let s = '';
  for (let k = n + 1; k > 0; k = Math.floor((k - 1) / 26)) s = String.fromCharCode(65 + ((k - 1) % 26)) + s;
  return s;
};

// Style ids in styles.xml: 0 normal, 1 header, 2 date, 3 text with quote prefix, 4 percent, 5 money, 6 title, 7 whole number.
const S = { header: 1, date: 2, quoted: 3, pct: 4, money: 5, title: 6, whole: 7 } as const;

function cellXml(c: XCell, ref: string, style?: number): string {
  if (c === null || c === undefined || c === '') return '';
  if (typeof c === 'number') return Number.isFinite(c) ? `<c r="${ref}"${style !== undefined ? ` s="${style}"` : Number.isInteger(c) ? ` s="${S.whole}"` : ''}><v>${c}</v></c>` : '';
  if (typeof c === 'string') {
    const s = style ?? (looksLikeFormula(c) ? S.quoted : undefined);
    return `<c r="${ref}" t="inlineStr"${s !== undefined ? ` s="${s}"` : ''}><is><t xml:space="preserve">${esc(c)}</t></is></c>`;
  }
  if ('date' in c) return `<c r="${ref}" s="${S.date}"><v>${excelDate(c.date)}</v></c>`;
  if ('pct' in c) return `<c r="${ref}" s="${S.pct}"><v>${c.pct}</v></c>`;
  return `<c r="${ref}" s="${S.money}"><v>${c.money}</v></c>`;
}

const textLength = (c: XCell) => (c === null ? 0 : typeof c === 'string' ? c.length : typeof c === 'number' ? String(c).length + 2 : 'date' in c ? 11 : 'pct' in c ? 7 : String(Math.round(c.money)).length + 6);

function sheetXml(sh: XSheet): string {
  const pre = sh.preamble ?? [];
  const headRow = sh.headers ? pre.length + 1 : 0;
  const all: XCell[][] = [...pre, ...(sh.headers ? [sh.headers] : []), ...sh.rows];
  const cols = Math.max(1, ...all.map((r) => r.length));
  const widths = sh.widths ?? Array.from({ length: cols }, (_, k) => Math.min(60, Math.max(10, ...[...(sh.headers ? [sh.headers] : []), ...sh.rows].map((r) => textLength(r[k] ?? null) + 2))));
  const rows = all
    .map((r, i) => {
      const n = i + 1;
      const style = n === headRow ? S.header : i === 0 && pre.length ? S.title : undefined;
      return `<row r="${n}">${r.map((c, k) => cellXml(c, `${colName(k)}${n}`, style !== undefined && c !== null ? style : undefined)).join('')}</row>`;
    })
    .join('');
  const last = `${colName(cols - 1)}${Math.max(all.length, headRow)}`;
  const pane = headRow ? `<pane ySplit="${headRow}" topLeftCell="A${headRow + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${headRow + 1}" sqref="A${headRow + 1}"/>` : '';
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<dimension ref="A1:${last}"/>` +
    `<sheetViews><sheetView workbookViewId="0">${pane}</sheetView></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="15"/>` +
    `<cols>${widths.map((w, k) => `<col min="${k + 1}" max="${k + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` +
    `<sheetData>${rows}</sheetData>` +
    (headRow ? `<autoFilter ref="A${headRow}:${colName((sh.headers?.length ?? 1) - 1)}${Math.max(headRow, all.length)}"/>` : '') +
    `<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>` +
    `<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>` +
    `</worksheet>`
  );
}

/** Sheet names: at most 31 characters, none of : \ / ? * [ ], and unique. */
export function sheetNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((n) => {
    const base = n.replace(/[:\\/?*[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 31) || 'Sheet';
    let name = base;
    for (let k = 2; used.has(name.toLowerCase()); k++) name = `${base.slice(0, 28)} ${k}`;
    used.add(name.toLowerCase());
    return name;
  });
}

const STYLES =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
  `<numFmts count="2"><numFmt numFmtId="164" formatCode="dd mmm yyyy"/><numFmt numFmtId="165" formatCode="#,##0.00"/></numFmts>` +
  `<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF1B2A4E"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF1B2A4E"/><name val="Calibri"/></font></fonts>` +
  `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8F1DA"/><bgColor indexed="64"/></patternFill></fill></fills>` +
  `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FF2B4373"/></bottom><diagonal/></border></borders>` +
  `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
  `<cellXfs count="8">` +
  `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
  `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment wrapText="1" vertical="bottom"/></xf>` +
  `<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
  `<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" quotePrefix="1"/>` +
  `<xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
  `<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
  `<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>` +
  `<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
  `</cellXfs>` +
  `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
  `</styleSheet>`;

/** The workbook as .xlsx bytes. */
export function buildXlsx(book: XBook): Uint8Array {
  const enc = new TextEncoder();
  const names = sheetNames(book.sheets.map((s) => s.name));
  const n = book.sheets.length;
  const filters = book.sheets
    .map((sh, k) => {
      if (!sh.headers) return '';
      const head = (sh.preamble?.length ?? 0) + 1;
      const last = head + sh.rows.length;
      return `<definedName name="_xlnm._FilterDatabase" localSheetId="${k}" hidden="1">'${esc(names[k].replace(/'/g, "''"))}'!$A$${head}:$${colName(sh.headers.length - 1)}$${last}</definedName>`;
    })
    .join('');
  const files: { name: string; data: string }[] = [
    {
      name: '[Content_Types].xml',
      data:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        book.sheets.map((_, k) => `<Override PartName="/xl/worksheets/sheet${k + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') +
        `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
        `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
    },
    {
      name: '_rels/.rels',
      data:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
        `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
    },
    {
      name: 'docProps/core.xml',
      data:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">` +
        `<dc:title>${esc(book.title)}</dc:title><dc:creator>${esc(book.creator)}</dc:creator><cp:lastModifiedBy>${esc(book.creator)}</cp:lastModifiedBy>` +
        `<dcterms:created xsi:type="dcterms:W3CDTF">${esc(book.created)}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${esc(book.created)}</dcterms:modified></cp:coreProperties>`,
    },
    {
      name: 'xl/workbook.xml',
      data:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
        `<bookViews><workbookView/></bookViews><sheets>${names.map((nm, k) => `<sheet name="${esc(nm)}" sheetId="${k + 1}" r:id="rId${k + 1}"/>`).join('')}</sheets>` +
        (filters ? `<definedNames>${filters}</definedNames>` : '') +
        `</workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        book.sheets.map((_, k) => `<Relationship Id="rId${k + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${k + 1}.xml"/>`).join('') +
        `<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    },
    { name: 'xl/styles.xml', data: STYLES },
    ...book.sheets.map((sh, k) => ({ name: `xl/worksheets/sheet${k + 1}.xml`, data: sheetXml(sh) })),
  ];
  return zip(files.map((f) => ({ name: f.name, data: enc.encode(f.data) })));
}

/** Saves the workbook in the browser. */
export function downloadXlsx(fileName: string, book: XBook) {
  const bytes = buildXlsx(book);
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileName.replace(/[^\w-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase()}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
