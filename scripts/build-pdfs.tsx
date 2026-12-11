// PDF practice papers: a question paper and a separate mark scheme for every
// paper in src/engine/pdfPapers.ts, printed by headless Chrome into dist/pdf/,
// with dist/pdf/index.json recording the marks, time and pages of each.
// Run after `npm run build` (it uses the built stylesheet and fonts).
// Usage: vite-node scripts/build-pdfs.tsx [filter]   e.g. "gcse-higher/set-a" to make just those
// Chrome: set CHROME to its path if it isn't found.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import { totalMarks } from '../src/engine/generate';
import { buildMock } from '../src/engine/mock';
import { allPdfs, topicTarget, type PdfInfo, type PdfPaper } from '../src/engine/pdfPapers';
import { TEMPLATES } from '../src/engine/registry';
import { buildTopicPaper, minutesFor } from '../src/engine/topicPaper';
import type { Question } from '../src/engine/types';
import { PaperDoc, SchemeDoc, paperFacts } from '../src/pdf/PdfDocs';

const DIST = resolve('dist');
const OUT = join(DIST, 'pdf');
const WORK = resolve('.pdf-build');
const filter = process.argv[2] ?? '';

const cssFile = readdirSync(join(DIST, 'assets')).find((f) => /^index-.*\.css$/.test(f));
if (!cssFile) throw new Error('Run `npm run build` first: dist/assets has no stylesheet.');
const appCss = pathToFileURL(join(DIST, 'assets', cssFile)).href;
const pdfCss = readFileSync(resolve('src/pdf/pdf.css'), 'utf8');

function findChrome(): string {
  const options = [
    process.env.CHROME,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  const found = options.find((p) => p && existsSync(p));
  if (!found) throw new Error('Chrome not found: set CHROME to its path.');
  return found;
}
const CHROME = findChrome();

/** The questions on a paper: always the same for the same paper. */
function questionsFor(p: PdfPaper): Question[] {
  if (p.kind === 'mock') return buildMock(TEMPLATES, p.spec!, `pdf-${p.set!.toLowerCase()}`);
  return buildTopicPaper(TEMPLATES, p.tier, p.strand!, p.topic!, topicTarget(p.tier), 'pdf');
}

const cssString = (s: string) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const SANS = `Arial, 'Liberation Sans', Helvetica, sans-serif`;

/** The hatched "do not write in this area" margin, as an SVG background (in mm, 263 high). */
function strip(side: 'left' | 'right') {
  const angle = side === 'right' ? 90 : -90;
  const text = (x: number) =>
    [45, 131.5, 218]
      .map((y) => `<text x='${x}' y='${y}' transform='rotate(${angle} ${x} ${y})' text-anchor='middle' dominant-baseline='central' font-family='Arial,sans-serif' font-weight='700' font-size='3.4' fill='#9a9a9a'>DO NOT WRITE IN THIS AREA</text>`)
      .join('');
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='18mm' height='263mm' viewBox='0 0 18 263'>` +
    `<defs><pattern id='h' width='1.2' height='1.2' patternUnits='userSpaceOnUse'><path d='M0 0L1.2 1.2M1.2 0L0 1.2' stroke='#b9b9b9' stroke-width='0.15'/></pattern></defs>` +
    `<rect x='1' width='7' height='263' fill='url(#h)'/><rect x='10' width='7' height='263' fill='url(#h)'/>` +
    text(4.5) +
    text(13.5) +
    `</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Answer pages framed, with "do not write" margins on the binding side and page numbers outside. */
const paperPageCss = (footer: string) => `
@page {
  size: A4;
  margin: 14mm 16mm 20mm 24mm;
  border: 0.7mm solid #8c8c8c;
  padding: 6mm 6mm 5mm;
  @bottom-center { content: ${cssString(footer)}; font: 7.5pt ${SANS}; color: #666; vertical-align: top; padding-top: 3mm; }
}
@page :left {
  margin: 14mm 24mm 20mm 16mm;
  @right-middle { content: ''; width: 18mm; background: ${strip('right')} center / 18mm 263mm no-repeat; }
  @bottom-left { content: counter(page); font: 700 10pt ${SANS}; vertical-align: top; padding-top: 2.5mm; }
}
@page :right {
  @left-middle { content: ''; width: 18mm; background: ${strip('left')} center / 18mm 263mm no-repeat; }
  @bottom-right { content: counter(page) "\\A" "Turn over ▶"; white-space: pre; text-align: right; font: 700 10pt ${SANS}; vertical-align: top; padding-top: 2.5mm; }
}
@page :first {
  margin: 13mm 14mm;
  border: none;
  padding: 0;
  @left-middle { content: none; }
  @bottom-center { content: none; }
  @bottom-right { content: none; }
}`;

/** The mark scheme: landscape, page numbers at the foot. */
const schemePageCss = (footer: string) => `
@page {
  size: A4 landscape;
  margin: 14mm 14mm 16mm;
  @bottom-left { content: ${cssString(footer)}; font: 8pt ${SANS}; color: #555; }
  @bottom-right { content: counter(page); font: 9pt ${SANS}; }
}
@page :first {
  @bottom-left { content: none; }
  @bottom-right { content: none; }
}`;

const page = (title: string, pageCss: string, body: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><link rel="stylesheet" href="${appCss}"><style>${pdfCss}${pageCss}</style></head><body>${body}</body></html>`;

/** Print one HTML file to PDF with headless Chrome. */
function print(html: string, pdf: string): Promise<void> {
  const profile = mkdtempSync(join(tmpdir(), 'mps-chrome-'));
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--no-pdf-header-footer',
    '--run-all-compositor-stages-before-draw',
    '--virtual-time-budget=15000',
    `--user-data-dir=${profile}`,
    `--print-to-pdf=${pdf}`,
    ...(process.platform === 'linux' ? ['--no-sandbox'] : []),
    pathToFileURL(html).href,
  ];
  return new Promise((done, fail) => {
    const child = spawn(CHROME, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    child.stderr.on('data', (d) => (err += d));
    child.on('close', (code) => {
      rmSync(profile, { recursive: true, force: true });
      if (code === 0 && existsSync(pdf)) done();
      else fail(new Error(`Chrome could not print ${html} (exit ${code}): ${err.slice(-400)}`));
    });
  });
}

/** Pages in a PDF Chrome wrote. */
const pageCount = (pdf: string) => (readFileSync(pdf, 'latin1').match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;

async function pool<T>(items: T[], size: number, run: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (i < items.length) await run(items[i++]);
    }),
  );
}

async function main() {
  const papers = allPdfs().filter((p) => p.slug.includes(filter));
  rmSync(WORK, { recursive: true, force: true });
  if (!filter) rmSync(OUT, { recursive: true, force: true });
  const jobs: { html: string; pdf: string }[] = [];
  const info: Record<string, PdfInfo> = {};

  const docs = new Map<string, { p: PdfPaper; qs: Question[]; minutes: number; calc: 'calc' | 'non-calc'; html: string; pdf: string }>();
  const writePaper = (slug: string, blankEnd: boolean) => {
    const d = docs.get(slug)!;
    const footer = `Maths Problem Solving · ${paperFacts(d.p).ref}`;
    writeFileSync(d.html, page(d.p.title, paperPageCss(footer), renderToStaticMarkup(<PaperDoc p={d.p} qs={d.qs} minutes={d.minutes} calc={d.calc} blankEnd={blankEnd} />)));
  };

  for (const p of papers) {
    const qs = questionsFor(p);
    const marks = totalMarks(qs);
    const minutes = p.kind === 'mock' ? p.spec!.minutes : minutesFor(marks, p.tier);
    const calc = p.kind === 'mock' ? (p.spec!.calc === 'calc' ? 'calc' : 'non-calc') : 'calc';
    info[p.slug] = { marks, minutes, questions: qs.length, pages: 0, calc };
    const html = join(WORK, `${p.slug}.html`);
    const pdf = join(OUT, `${p.slug}.pdf`);
    const schemeHtml = join(WORK, `${p.slug}-mark-scheme.html`);
    mkdirSync(dirname(html), { recursive: true });
    mkdirSync(dirname(pdf), { recursive: true });
    docs.set(p.slug, { p, qs, minutes, calc, html, pdf });
    writePaper(p.slug, false);
    writeFileSync(schemeHtml, page(`${p.title}: mark scheme`, schemePageCss(`${p.title} · Mark scheme`), renderToStaticMarkup(<SchemeDoc p={p} qs={qs} minutes={minutes} calc={calc} />)));
    jobs.push({ html, pdf }, { html: schemeHtml, pdf: join(OUT, `${p.slug}-mark-scheme.pdf`) });
  }

  const started = Date.now();
  let done = 0;
  const size = Math.max(2, Math.min(8, cpus().length));
  await pool(jobs, size, async (j) => {
    await print(j.html, j.pdf);
    if (++done % 50 === 0) console.log(`  ${done} of ${jobs.length} PDFs`);
  });
  // A paper that ends on an odd page gets a blank last page, so it prints double-sided like a real one.
  const odd = papers.filter((p) => pageCount(docs.get(p.slug)!.pdf) % 2 === 1);
  for (const p of odd) writePaper(p.slug, true);
  await pool(odd, size, (p) => print(docs.get(p.slug)!.html, docs.get(p.slug)!.pdf));
  for (const p of papers) info[p.slug].pages = pageCount(join(OUT, `${p.slug}.pdf`));

  // Keep what an earlier filtered run recorded for other papers.
  const indexFile = join(OUT, 'index.json');
  const before = filter && existsSync(indexFile) ? (JSON.parse(readFileSync(indexFile, 'utf8')) as Record<string, PdfInfo>) : {};
  writeFileSync(indexFile, JSON.stringify({ ...before, ...info }));
  rmSync(WORK, { recursive: true, force: true });
  console.log(`${jobs.length} PDFs for ${papers.length} papers in ${Math.round((Date.now() - started) / 1000)} s`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
