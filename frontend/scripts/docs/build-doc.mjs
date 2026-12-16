/**
 * Builds a task report as DOCX + PDF from one content file.
 *
 *   node scripts/docs/build-doc.mjs scripts/docs/content/task1-dashboard-overview.mjs
 *
 * The content file default-exports { file, title, subtitle, author, date, scope, summary, sections }.
 * Paths to images are relative to the repo root. Output goes to <repo>/<content.outDir>/<content.file>.{docx,pdf}.
 *
 * Text runs: a string, or an array of parts where a part is a string, { b: '...' } (bold) or { code: '...' }.
 * Blocks:   { p }, { bullets: [...] }, { h3 }, { note }, { code }, { table: { head, rows, widths } },
 *           { img, label, caption, maxWidthIn, maxHeightIn }, { pageBreak: true }.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel, ImageRun, LevelFormat, Packer, PageNumber,
  Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType,
} from 'docx';
import { chromium } from 'playwright';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const FONT = 'Calibri';
const MONO = 'Consolas';
const GREEN = '0F7A4A';
const CONTENT_WIDTH_IN = 6.3; // A4 with 1in side margins (approx.)
const LABEL_COLORS = { 'Live site': 'B42318', Demo: '1D4ED8', Output: '475467' };

const pngSize = (buf) => ({ w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) });
const parts = (t) => (Array.isArray(t) ? t : [t]);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ----------------------------- DOCX ----------------------------- */
const runs = (t, extra = {}) =>
  parts(t).map((x) =>
    typeof x === 'string'
      ? new TextRun({ text: x, font: FONT, ...extra })
      : x.code !== undefined
        ? new TextRun({ text: x.code, font: MONO, size: 19, ...extra })
        : new TextRun({ text: x.b, bold: true, font: FONT, ...extra })
  );

const cell = (t, { head = false, width } = {}) =>
  new TableCell({
    width: width ? { size: width, type: WidthType.PERCENTAGE } : undefined,
    shading: head ? { type: ShadingType.CLEAR, color: 'auto', fill: 'E7F5EE' } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [new Paragraph({ children: runs(t, head ? { bold: true, size: 20 } : { size: 20 }) })],
  });

const imageSizePx = (src, maxWIn, maxHIn) => {
  const { w, h } = pngSize(fs.readFileSync(path.join(REPO, src)));
  let wIn = Math.min(maxWIn, w / 96);
  let hIn = (wIn * h) / w;
  if (hIn > maxHIn) { hIn = maxHIn; wIn = (hIn * w) / h; }
  return { w, h, wIn, hIn };
};

function docxBlocks(blocks) {
  const out = [];
  for (const b of blocks) {
    if (b.p !== undefined) out.push(new Paragraph({ spacing: { after: 120 }, children: runs(b.p, { size: 22 }) }));
    else if (b.h3) out.push(new Paragraph({ heading: HeadingLevel.HEADING_3, spacing: { before: 200, after: 80 }, children: [new TextRun({ text: b.h3, font: FONT, bold: true, size: 24, color: '1F2937' })] }));
    else if (b.bullets) for (const item of b.bullets) out.push(new Paragraph({ numbering: { reference: 'bullets', level: 0 }, spacing: { after: 60 }, children: runs(item, { size: 22 }) }));
    else if (b.note) out.push(new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [new TableRow({ children: [new TableCell({
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'FFF7E6' },
        margins: { top: 120, bottom: 120, left: 160, right: 160 },
        borders: { left: { style: BorderStyle.SINGLE, size: 24, color: 'D97706' }, top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
        children: [new Paragraph({ children: runs(b.note, { size: 22 }) })],
      })] })],
    }), new Paragraph({ text: '' }));
    else if (b.code) out.push(...b.code.split('\n').map((line) => new Paragraph({ shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F3F4F6' }, children: [new TextRun({ text: line || ' ', font: MONO, size: 18 })] })), new Paragraph({ text: '' }));
    else if (b.table) {
      const { head, rows, widths = [] } = b.table;
      out.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          ...(head ? [new TableRow({ tableHeader: true, children: head.map((h, i) => cell(h, { head: true, width: widths[i] })) })] : []),
          ...rows.map((r) => new TableRow({ children: r.map((c, i) => cell(c, { width: widths[i], head: !head && i === 0 })) })),
        ],
      }), new Paragraph({ text: '' }));
    } else if (b.img) {
      const { wIn, hIn } = imageSizePx(b.img, b.maxWidthIn || CONTENT_WIDTH_IN, b.maxHeightIn || 7.2);
      out.push(
        new Paragraph({ keepNext: true, spacing: { before: 120, after: 40 }, children: [new TextRun({ text: ` ${b.label} `, bold: true, color: 'FFFFFF', size: 18, font: FONT, shading: { type: ShadingType.CLEAR, color: 'auto', fill: LABEL_COLORS[b.label] || '475467' } })] }),
        new Paragraph({ keepNext: true, alignment: AlignmentType.CENTER, children: [new ImageRun({ type: 'png', data: fs.readFileSync(path.join(REPO, b.img)), transformation: { width: Math.round(wIn * 96), height: Math.round(hIn * 96) } })] }),
        new Paragraph({ spacing: { after: 200 }, alignment: AlignmentType.CENTER, children: runs(b.caption, { italics: true, size: 19, color: '475467' }) })
      );
    } else if (b.pageBreak) out.push(new Paragraph({ pageBreakBefore: true, children: [] }));
  }
  return out;
}

async function writeDocx(c, file) {
  const title = [
    new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: c.title, bold: true, size: 40, font: FONT, color: GREEN })] }),
    new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: c.subtitle, size: 24, font: FONT, color: '374151' })] }),
    new Paragraph({ spacing: { after: 240 }, children: [new TextRun({ text: `Author: ${c.author}  ·  Date: ${c.date}`, size: 21, font: FONT, color: '6B7280' })] }),
  ];
  const sections = c.sections.flatMap((s, i) => [
    new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: Boolean(s.newPage), spacing: { before: 280, after: 120 }, children: [new TextRun({ text: `${i + 1}. ${s.heading}`, bold: true, size: 30, font: FONT, color: GREEN })] }),
    ...docxBlocks(s.blocks),
  ]);
  const doc = new Document({
    creator: c.author,
    title: c.title,
    description: c.subtitle,
    numbering: { config: [{ reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 400, hanging: 260 } } } }] }] },
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1200, bottom: 1200, left: 1300, right: 1300 } } },
      headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: c.headerText, size: 16, color: '9CA3AF', font: FONT })] })] }) },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: ['Page ', PageNumber.CURRENT, ' of ', PageNumber.TOTAL_PAGES], size: 16, color: '9CA3AF', font: FONT })] })] }) },
      children: [...title, ...docxBlocks([{ note: c.scope }, { table: c.summary }]), ...sections],
    }],
  });
  fs.writeFileSync(file, await Packer.toBuffer(doc));
}

/* ----------------------------- HTML → PDF ----------------------------- */
const html = (t) => parts(t).map((x) => (typeof x === 'string' ? esc(x) : x.code !== undefined ? `<code>${esc(x.code)}</code>` : `<b>${esc(x.b)}</b>`)).join('');

function htmlBlocks(blocks) {
  return blocks.map((b) => {
    if (b.p !== undefined) return `<p>${html(b.p)}</p>`;
    if (b.h3) return `<h3>${esc(b.h3)}</h3>`;
    if (b.bullets) return `<ul>${b.bullets.map((i) => `<li>${html(i)}</li>`).join('')}</ul>`;
    if (b.note) return `<div class="note">${html(b.note)}</div>`;
    if (b.code) return `<pre>${esc(b.code)}</pre>`;
    if (b.table) {
      const { head, rows, widths = [] } = b.table;
      const col = widths.length ? `<colgroup>${widths.map((w) => `<col style="width:${w}%">`).join('')}</colgroup>` : '';
      return `<table>${col}${head ? `<thead><tr>${head.map((h) => `<th>${html(h)}</th>`).join('')}</tr></thead>` : ''}<tbody>${rows.map((r) => `<tr>${r.map((c, i) => (!head && i === 0 ? `<th>${html(c)}</th>` : `<td>${html(c)}</td>`)).join('')}</tr>`).join('')}</tbody></table>`;
    }
    if (b.img) {
      const { wIn, hIn } = imageSizePx(b.img, b.maxWidthIn || CONTENT_WIDTH_IN, b.maxHeightIn || 7.2);
      const src = pathToFileURL(path.join(REPO, b.img)).href;
      return `<figure><span class="label" style="background:#${LABEL_COLORS[b.label] || '475467'}">${esc(b.label)}</span><img src="${src}" style="width:${wIn}in;height:${hIn}in"><figcaption>${html(b.caption)}</figcaption></figure>`;
    }
    if (b.pageBreak) return '<div style="break-before:page"></div>';
    return '';
  }).join('\n');
}

async function writePdf(c, file) {
  const body = `
  <h1 class="title">${esc(c.title)}</h1><div class="sub">${esc(c.subtitle)}</div>
  <div class="meta">Author: ${esc(c.author)} · Date: ${esc(c.date)}</div>
  ${htmlBlocks([{ note: c.scope }, { table: c.summary }])}
  ${c.sections.map((s, i) => `<h2${s.newPage ? ' style="break-before:page"' : ''}>${i + 1}. ${esc(s.heading)}</h2>${htmlBlocks(s.blocks)}`).join('\n')}`;
  const page = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(c.title)}</title><style>
    body{font-family:Calibri,'Segoe UI',Arial,sans-serif;font-size:11pt;color:#111827;line-height:1.4}
    h1.title{color:#${GREEN};font-size:20pt;margin:0 0 4pt} .sub{font-size:12pt;color:#374151} .meta{color:#6B7280;font-size:10.5pt;margin:4pt 0 14pt}
    h2{color:#${GREEN};font-size:15pt;margin:16pt 0 6pt;break-after:avoid} h3{font-size:12pt;margin:10pt 0 4pt;break-after:avoid}
    p{margin:0 0 6pt} ul{margin:0 0 8pt;padding-left:18pt} li{margin-bottom:3pt}
    code,pre{font-family:Consolas,monospace;font-size:9.5pt} code{background:#F3F4F6;padding:0 2px} pre{background:#F3F4F6;padding:6pt;white-space:pre-wrap}
    .note{background:#FFF7E6;border-left:5px solid #D97706;padding:8pt 10pt;margin:0 0 10pt}
    table{border-collapse:collapse;width:100%;margin:0 0 10pt;font-size:10pt} th,td{border:1px solid #D1D5DB;padding:4pt 6pt;text-align:left;vertical-align:top} th{background:#E7F5EE}
    figure{margin:8pt 0 12pt;text-align:left;break-inside:avoid} figure img{border:1px solid #D1D5DB;display:block;margin:3pt auto}
    .label{display:inline-block;color:#fff;font-weight:bold;font-size:9pt;padding:1pt 6pt} figcaption{text-align:center;font-style:italic;color:#475467;font-size:9.5pt}
  </style></head><body>${body}</body></html>`;
  const tmp = file.replace(/\.pdf$/, '.tmp.html');
  fs.writeFileSync(tmp, page);
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'msedge' });
  try {
    const p = await browser.newPage();
    await p.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
    await p.pdf({
      path: file, format: 'A4', printBackground: true,
      margin: { top: '18mm', bottom: '18mm', left: '20mm', right: '20mm' },
      displayHeaderFooter: true,
      headerTemplate: `<div style="font-size:7pt;color:#9CA3AF;width:100%;text-align:right;margin-right:20mm">${esc(c.headerText)}</div>`,
      footerTemplate: '<div style="font-size:7pt;color:#9CA3AF;width:100%;text-align:center">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
    });
  } finally {
    await browser.close();
    if (!process.env.KEEP_HTML) fs.rmSync(tmp, { force: true });
  }
}

/* ----------------------------- main ----------------------------- */
const contentPath = process.argv[2];
if (!contentPath) {
  console.error('Usage: node scripts/docs/build-doc.mjs <content-file.mjs>');
  process.exit(1);
}
const { default: c } = await import(pathToFileURL(path.resolve(contentPath)).href);
const outDir = path.join(REPO, c.outDir);
fs.mkdirSync(outDir, { recursive: true });
const base = path.join(outDir, c.file);
await writeDocx(c, `${base}.docx`);
await writePdf(c, `${base}.pdf`);
console.log(`Wrote ${base}.docx and ${base}.pdf`);
