// Minimal dependency-free .xlsx (SpreadsheetML) writer.
// Builds a valid Office Open XML workbook: ZIP container (stored or deflated) + workbook,
// styles, and worksheet XML. Supports inline strings, numbers, dates as Excel serials,
// number formats (IDR currency, percent, integer, decimal), bold totals, frozen header
// rows, auto-filters, and column widths.
import { deflateRawSync } from "node:zlib";

// ---------- CRC32 (for ZIP) ----------
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// ---------- ZIP writer (one file entry per workbook part) ----------
function makeZip(entries) {
  const local = [];
  const central = [];
  let offset = 0;
  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const data = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, "utf8");
    const crc = crc32(data);
    let comp = deflateRawSync(data, { level: 6 });
    let method = 8;
    if (comp.length >= data.length) {
      comp = data;
      method = 0;
    }
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6);
    lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(0, 10);
    lh.writeUInt16LE(0x21, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);
    local.push(lh, nameBuf, comp);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(method, 10);
    ch.writeUInt16LE(0, 12);
    ch.writeUInt16LE(0x21, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(comp.length, 20);
    ch.writeUInt32LE(data.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt32LE(offset, 42);
    central.push(ch, nameBuf);
    offset += 30 + nameBuf.length + comp.length;
  }
  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, centralBuf, end]);
}

// ---------- XML helpers ----------
function xmlEsc(value) {
  return String(value)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function colLetter(index) {
  let n = index + 1;
  let s = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

// Excel serial date: days since 1899-12-30 (UTC, no time part).
export function excelDateSerial(isoDate) {
  const [y, m, d] = String(isoDate).slice(0, 10).split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000);
}

// ---------- Styles ----------
// Cell style names map to indexes in <cellXfs>. Keep this list in sync with STYLES_XML below.
export const STYLE = {
  text: 0,
  title: 1,
  subtitle: 2,
  header: 3,
  int: 4,
  money: 5,
  pct: 6,
  date: 7,
  decimal: 8,
  boldText: 9,
  boldMoney: 10,
  boldInt: 11,
  boldPct: 12,
  boldDecimal: 13,
  note: 14,
  wrap: 15,
  boldPlain: 16,
};

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="5">
<numFmt numFmtId="164" formatCode="yyyy-mm-dd"/>
<numFmt numFmtId="165" formatCode="&quot;Rp&quot;#,##0"/>
<numFmt numFmtId="166" formatCode="&quot;Rp&quot;#,##0;[Red]-&quot;Rp&quot;#,##0"/>
<numFmt numFmtId="167" formatCode="0.0%"/>
<numFmt numFmtId="168" formatCode="#,##0.00"/>
</numFmts>
<fonts count="5">
<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="14"/><color rgb="FF0F513D"/><name val="Calibri"/><family val="2"/></font>
<font><i/><sz val="10"/><color rgb="FF5B665F"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>
</fonts>
<fills count="4">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF0F513D"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFEAF1ED"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left/><right/><top style="thin"><color rgb="FF9FB3A8"/></top><bottom style="thin"><color rgb="FF9FB3A8"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="17">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="167" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="168" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="4" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="166" fontId="4" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="3" fontId="4" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="167" fontId="4" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="168" fontId="4" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const STYLE_BY_TYPE = {
  text: STYLE.text,
  wrap: STYLE.wrap,
  int: STYLE.int,
  money: STYLE.money,
  pct: STYLE.pct,
  date: STYLE.date,
  decimal: STYLE.decimal,
};

// ---------- Worksheet builder ----------
// column: { header, width, type }
// cell: primitive, or { v, style } where style is a STYLE name or number.
// totals: optional array (same length as columns) appended as a bold aggregate row.
function buildCell(rowIndex, colIndex, cell, defaultStyle) {
  if (cell === null || cell === undefined || cell === "") return "";
  const ref = `${colLetter(colIndex)}${rowIndex}`;
  const obj = typeof cell === "object" ? cell : { v: cell };
  let style = obj.style !== undefined ? (typeof obj.style === "number" ? obj.style : STYLE[obj.style]) : defaultStyle;
  const val = obj.v;
  if (val === null || val === undefined) return "";
  if (typeof val === "number" && Number.isFinite(val)) {
    return `<c r="${ref}" s="${style}"><v>${val}</v></c>`;
  }
  if (typeof val === "boolean") {
    return `<c r="${ref}" s="${style}" t="b"><v>${val ? 1 : 0}</v></c>`;
  }
  // A YYYY-MM-DD value with the date style becomes a real Excel date serial.
  if (style === STYLE.date && /^\d{4}-\d{2}-\d{2}$/.test(String(val))) {
    return `<c r="${ref}" s="${style}"><v>${excelDateSerial(val)}</v></c>`;
  }
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(val)}</t></is></c>`;
}

function buildSheet(sheet) {
  const columns = sheet.columns || [];
  const colCount = Math.max(1, columns.length);
  const rows = [];
  let r = 1;
  const merges = [];
  const lastCol = colLetter(colCount - 1);
  const pushRow = (cells, height) => {
    const h = height ? ` ht="${height}" customHeight="1"` : "";
    rows.push(`<row r="${r}"${h}>${cells.join("")}</row>`);
    r += 1;
  };
  pushRow([buildCell(r, 0, { v: sheet.title || sheet.name, style: "title" }, STYLE.title)], 22);
  merges.push(`A1:${lastCol}1`);
  if (sheet.subtitle) {
    pushRow([buildCell(r, 0, { v: sheet.subtitle, style: "subtitle" }, STYLE.subtitle)], 16);
    merges.push(`A2:${lastCol}2`);
  }
  r += 1; // blank spacer row
  let headerRow = null;
  if (columns.length) {
    headerRow = r;
    pushRow(columns.map((c, i) => buildCell(r, i, c.header, STYLE.header)), 20);
  }
  for (const row of sheet.rows || []) {
    pushRow(columns.map((c, i) => buildCell(r, i, row[i], STYLE_BY_TYPE[c.type] ?? STYLE.text)));
  }
  if (sheet.totals) {
    pushRow(
      columns.map((c, i) => {
        const cell = sheet.totals[i];
        if (cell === null || cell === undefined || cell === "") return "";
        const obj = typeof cell === "object" ? cell : { v: cell };
        const base = STYLE_BY_TYPE[c.type] ?? STYLE.text;
        const boldFor = { 0: "boldText", 4: "boldInt", 5: "boldMoney", 6: "boldPct", 7: "boldText", 8: "boldDecimal" }[base] || "boldText";
        return buildCell(r, i, { v: obj.v, style: obj.style || boldFor }, STYLE.boldText);
      })
    );
  }
  if (sheet.notes && sheet.notes.length) {
    r += 1;
    for (const note of sheet.notes) {
      pushRow([buildCell(r, 0, { v: note, style: "note" }, STYLE.note)], 15);
      if (colCount > 1) merges.push(`A${r}:${lastCol}${r}`);
    }
  }
  const colsXml = columns.length
    ? `<cols>${columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width || 16}" customWidth="1"/>`).join("")}</cols>`
    : "";
  const paneXml = headerRow
    ? `<pane ySplit="${headerRow}" topLeftCell="A${headerRow + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${headerRow + 1}" sqref="A${headerRow + 1}"/>`
    : "";
  const dataEndRow = headerRow ? headerRow + (sheet.rows || []).length + (sheet.totals ? 1 : 0) : 0;
  const filterXml = headerRow && sheet.autoFilter !== false && (sheet.rows || []).length > 0
    ? `<autoFilter ref="A${headerRow}:${lastCol}${dataEndRow}"/>`
    : "";
  const mergeXml = merges.length ? `<mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetViews><sheetView workbookViewId="0">${paneXml}</sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
${colsXml}
<sheetData>${rows.join("")}</sheetData>
${filterXml}
${mergeXml}
<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>
</worksheet>`;
}

function safeSheetName(name, used) {
  let base = String(name).replace(/[\[\]:*?/\\]/g, " ").slice(0, 31) || "Sheet";
  let candidate = base;
  let n = 2;
  while (used.has(candidate.toLowerCase())) {
    const suffix = ` (${n})`;
    candidate = base.slice(0, 31 - suffix.length) + suffix;
    n += 1;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

// Build a workbook buffer from sheet specifications.
// sheets: [{ name, title, subtitle, columns: [{ header, width, type }], rows: [[...]], totals: [...], notes: [...], autoFilter }]
export function buildXlsx({ sheets, title = "UMKM OS", creator = "UMKM OS", createdAt = new Date() }) {
  const used = new Set();
  const prepared = sheets.map((s) => ({ ...s, name: safeSheetName(s.name, used) }));
  const created = createdAt.toISOString().replace(/\.\d{3}Z$/, "Z");
  const parts = [];
  parts.push({
    name: "[Content_Types].xml",
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${prepared.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`,
  });
  parts.push({
    name: "_rels/.rels",
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`,
  });
  parts.push({
    name: "docProps/core.xml",
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>${xmlEsc(title)}</dc:title>
<dc:creator>${xmlEsc(creator)}</dc:creator>
<cp:lastModifiedBy>${xmlEsc(creator)}</cp:lastModifiedBy>
<dcterms:created xsi:type="dcterms:W3CDTF">${created}</dcterms:created>
<dcterms:modified xsi:type="dcterms:W3CDTF">${created}</dcterms:modified>
</cp:coreProperties>`,
  });
  parts.push({
    name: "docProps/app.xml",
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>UMKM OS</Application></Properties>`,
  });
  parts.push({
    name: "xl/workbook.xml",
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"/></bookViews>
<sheets>${prepared.map((s, i) => `<sheet name="${xmlEsc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets>
</workbook>`,
  });
  parts.push({
    name: "xl/_rels/workbook.xml.rels",
    data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${prepared.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}
<Relationship Id="rId${prepared.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
  });
  parts.push({ name: "xl/styles.xml", data: STYLES_XML });
  prepared.forEach((s, i) => parts.push({ name: `xl/worksheets/sheet${i + 1}.xml`, data: buildSheet(s) }));
  return makeZip(parts.map((p) => ({ name: p.name, data: Buffer.from(p.data, "utf8") })));
}
