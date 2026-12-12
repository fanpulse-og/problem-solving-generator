/**
 * Checks the diagrams in every practice paper: the numbered sets and monthly
 * mocks (as frozen), and every PDF paper. Each question and its mark scheme is
 * rendered, and every SVG is checked for:
 *   - bad numbers (NaN, undefined, Infinity) in its markup;
 *   - text drawn outside the picture, where it would be cut off;
 *   - labels drawn on top of each other;
 *   - shapes and lines far outside the picture.
 * Usage: vite-node scripts/check-diagrams.tsx [--all-seeds N]
 * Exits with 1 if anything is found.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { MarkScheme, QuestionView } from '../src/components/QuestionView';
import { questionFromCode } from '../src/bank';
import { TEMPLATES } from '../src/engine/registry';
import { buildMock, PAPER_LEVELS } from '../src/engine/mock';
import { allPdfs, topicTarget } from '../src/engine/pdfPapers';
import { buildTopicPaper } from '../src/engine/topicPaper';
import { buildQuestion } from '../src/engine/generate';
import { levelsFor, type Question } from '../src/engine/types';
import frozen from '../src/content/frozen-papers.json';

const FONT: Record<string, number> = { dlabel: 15, dtick: 11, dprob: 13 };
/** A rough width for text: serif digits and letters average a little over half the font size. */
const textWidth = (s: string, size: number) => s.length * size * 0.56;

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  text: string;
}

const num = (a: string, name: string) => {
  const m = new RegExp(`\\s${name}="([^"]*)"`).exec(a);
  return m ? Number(m[1]) : null;
};
const decode = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"');

export function checkSvg(svg: string): string[] {
  const problems: string[] = [];
  const vb = /viewBox="([^"]+)"/.exec(svg)?.[1].split(/\s+/).map(Number);
  if (!vb || vb.length !== 4 || vb.some((v) => !Number.isFinite(v)) || vb[2] <= 0 || vb[3] <= 0) return [`bad viewBox ${vb}`];
  const [vx, vy, W, H] = vb;
  if (/NaN|undefined|Infinity/.test(svg)) problems.push(`bad number: ${/.{0,60}(NaN|undefined|Infinity).{0,30}/.exec(svg)?.[0]}`);
  // Text: inside the picture, and not on top of other text.
  const boxes: Box[] = [];
  for (const m of svg.matchAll(/<text([^>]*)>([\s\S]*?)<\/text>/g)) {
    const attrs = m[1];
    const text = decode(m[2].replace(/<[^>]+>/g, '')).trim();
    if (!text) continue;
    const x = num(attrs, 'x');
    const y = num(attrs, 'y');
    if (x === null || y === null) continue;
    const cls = /class="([^"]*)"/.exec(attrs)?.[1].split(/\s+/).find((c) => FONT[c]) ?? 'dlabel';
    const size = num(attrs, 'font-size') ?? FONT[cls] ?? 15;
    const anchor = /text-anchor="(\w+)"/.exec(attrs)?.[1] ?? 'start';
    const w = textWidth(text, size);
    const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
    const base = /dominant-baseline="(middle|central)"/.test(attrs) ? y + size * 0.35 : y;
    let box = { x0, x1: x0 + w, y0: base - size * 0.75, y1: base + size * 0.2, text };
    // Text turned on its side (an axis title): turn its box about the turning point.
    const rot = /rotate\((-?\d+(?:\.\d+)?)(?:[ ,]+(-?[\d.]+)[ ,]+(-?[\d.]+))?\)/.exec(attrs);
    if (rot && Math.abs(Math.abs(Number(rot[1])) - 90) < 1) {
      const cx = rot[2] !== undefined ? Number(rot[2]) : 0;
      const cy = rot[3] !== undefined ? Number(rot[3]) : 0;
      const turn = (px: number, py: number) => (Number(rot[1]) < 0 ? [cx + (py - cy), cy - (px - cx)] : [cx - (py - cy), cy + (px - cx)]);
      const [ax, ay] = turn(box.x0, box.y0);
      const [bx, by] = turn(box.x1, box.y1);
      box = { x0: Math.min(ax, bx), x1: Math.max(ax, bx), y0: Math.min(ay, by), y1: Math.max(ay, by), text };
    }
    const slack = 3;
    if (box.x0 < vx - slack || box.x1 > vx + W + slack || box.y0 < vy - slack || box.y1 > vy + H + slack) {
      problems.push(`text "${text}" runs outside the picture (${box.x0.toFixed(0)}–${box.x1.toFixed(0)} × ${box.y0.toFixed(0)}–${box.y1.toFixed(0)} in ${W.toFixed(0)}×${H.toFixed(0)})`);
    }
    boxes.push(box);
  }
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
      const oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      if (ox <= 0 || oy <= 0) continue;
      const small = Math.min((a.x1 - a.x0) * (a.y1 - a.y0), (b.x1 - b.x0) * (b.y1 - b.y0));
      if ((ox * oy) / small > 0.35) problems.push(`labels "${a.text}" and "${b.text}" overlap`);
    }
  // Lines and dots well outside the picture.
  for (const m of svg.matchAll(/<(line|circle)([^>]*)>/g)) {
    const pts = m[1] === 'line' ? [[num(m[2], 'x1'), num(m[2], 'y1')], [num(m[2], 'x2'), num(m[2], 'y2')]] : [[num(m[2], 'cx'), num(m[2], 'cy')]];
    for (const [x, y] of pts) {
      if (x === null || y === null) continue;
      if (x < vx - 8 || x > vx + W + 8 || y < vy - 8 || y > vy + H + 8) {
        problems.push(`${m[1]} at (${x.toFixed(0)}, ${y.toFixed(0)}) is outside the ${W.toFixed(0)}×${H.toFixed(0)} picture`);
        break;
      }
    }
  }
  return [...new Set(problems)];
}

function checkQuestion(q: Question): string[] {
  const html = renderToStaticMarkup(
    <>
      <QuestionView q={q} />
      <MarkScheme q={q} />
    </>,
  );
  return [...html.matchAll(/<svg[\s\S]*?<\/svg>/g)].flatMap((m) => checkSvg(m[0]));
}

const found = new Map<string, Set<string>>();
let questions = 0;
let pictures = 0;
const check = (where: string, qs: Question[]) => {
  for (const q of qs) {
    questions++;
    const html = renderToStaticMarkup(<QuestionView q={q} />);
    pictures += (html.match(/<svg/g) ?? []).length;
    for (const p of checkQuestion(q)) {
      const key = `${q.template.id}: ${p}`;
      if (!found.has(key)) found.set(key, new Set());
      found.get(key)!.add(`${where} (${q.code})`);
    }
  }
};

// The numbered sets and monthly mocks, exactly as students get them.
for (const [key, codes] of Object.entries(frozen as Record<string, string[]>)) check(`paper ${key}`, codes.map((c) => questionFromCode(c)!).filter(Boolean));
// Every PDF paper, built the way the PDF build does.
for (const p of allPdfs()) {
  const qs = p.kind === 'mock' ? buildMock(TEMPLATES, p.spec!, `pdf-${p.set!.toLowerCase()}`) : buildTopicPaper(TEMPLATES, p.tier, p.strand!, p.topic!, topicTarget(p.tier), 'pdf');
  check(`PDF ${p.slug}`, qs);
}
// Optionally, many versions of every question type that has a diagram.
const arg = process.argv.indexOf('--all-seeds');
if (arg > 0) {
  const n = Number(process.argv[arg + 1]) || 50;
  for (const t of TEMPLATES)
    for (const tier of t.tiers)
      for (const level of levelsFor(t, tier))
        for (let i = 0; i < n; i++) {
          try {
            check('generated', [buildQuestion(t, level, tier, t.calculator === 'either' ? (i % 2 ? 'calc' : 'non-calc') : t.calculator, `diag${i}`)]);
          } catch {
            /* a seed the template cannot use: the template tests cover these */
          }
        }
}

console.log(`${questions} questions, ${pictures} diagrams checked (${PAPER_LEVELS.length} levels).`);
if (!found.size) {
  console.log('No diagram problems found.');
} else {
  for (const [problem, where] of [...found].sort()) console.log(`- ${problem}\n    in ${[...where].slice(0, 3).join('; ')}${where.size > 3 ? ` and ${where.size - 3} more` : ''}`);
  process.exitCode = 1;
}
