import { defineTemplate } from '../../engine/types';
import { part, single, step, table, text, DIV, TIMES } from '../../engine/blocks';
import { dec, ensure } from '../../engine/format';
import { Q } from '../../engine/rational';
import { HIST_CONTEXTS, classLabel, fd, freq, histDiagram, makeHist, width, type HistData } from './_histogram-data';

/**
 * Between the frequency table and the histogram. Written for this site.
 *
 * - Practice: draw the histogram from a table (the answer is the heights).
 * - Apply: some frequencies are missing from the table and some bars from the
 *   histogram: complete both.
 * - Extend: the frequency-density axis has no scale; one frequency is given:
 *   complete the table.
 */
interface V extends HistData {
  level: 'foundational' | 'core' | 'stretch';
  shown: boolean[]; // bars drawn
  given: boolean[]; // frequencies in the table
}

function freqTable(v: V) {
  const c = HIST_CONTEXTS[v.ctx];
  return table({
    header: [c.axis.replace(`(${c.sym} `, `($${c.sym}$ `), 'Frequency'],
    rows: v.k.map((_, i) => [classLabel(v, i), v.given[i] ? String(freq(v, i).toInt()) : '']),
  });
}
const fdList = (v: V, which: number[]) => which.map((i) => `${classLabel(v, i)}: ${dec(fd(v, i))}`).join('; ');
const fList = (v: V, which: number[]) => which.map((i) => `${classLabel(v, i)}: ${freq(v, i).toInt()}`).join('; ');
const idx = (bs: boolean[], want: boolean) => bs.map((b, i) => (b === want ? i : -1)).filter((i) => i >= 0);

export default defineTemplate<V>({
  id: 'stats-histogram-draw',
  title: 'Drawing histograms and completing tables',
  strand: 'Statistics',
  subtopic: 'Histograms',
  tiers: ['H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'data',
  styleByLevel: { stretch: 'backwards' },
  calculator: 'calc',

  generate({ rng, level }) {
    const h = makeHist(rng);
    const all = h.k.map(() => true);
    if (level === 'foundational') {
      // One bar is drawn to show the scale; the student draws the rest.
      const first = rng.int(0, 4);
      return { ...h, level, shown: all.map((_, i) => i === first), given: all };
    }
    if (level === 'core') {
      const [a, b, c, d] = rng.sample([0, 1, 2, 3, 4], 4);
      // Bars a, b missing (their frequencies are in the table); frequencies c, d missing (their bars are drawn).
      return { ...h, level, shown: all.map((_, i) => i !== a && i !== b), given: all.map((_, i) => i !== c && i !== d) };
    }
    const known = rng.int(0, 4);
    ensure(!h.s.eq(1) || h.k[known] > 3, 'a scale worth finding');
    return { ...h, level, shown: all, given: all.map((_, i) => i === known) };
  },

  validate(v) {
    return v.k.every((x) => x > 0) ? [] : ['bars'];
  },

  render(v) {
    const c = HIST_CONTEXTS[v.ctx];
    if (v.level === 'foundational')
      return {
        stem: [text(`The table gives information about ${c.about}.`), freqTable(v)],
        parts: [single(3, text('Use the table to complete the histogram.'), histDiagram(v, v.shown))],
      };
    if (v.level === 'core')
      return {
        stem: [text(`The table and the histogram give information about ${c.about}.`), freqTable(v), histDiagram(v, v.shown)],
        parts: [part('a', 2, text('Use the histogram to complete the table.')), part('b', 2, text('Use the table to complete the histogram.'))],
      };
    const i = v.given.indexOf(true);
    return {
      stem: [text(`The histogram gives information about ${c.about}.`), histDiagram(v, v.shown, true), text(`There are ${freq(v, i).toInt()} ${c.things} with ${classLabel(v, i)}`)],
      parts: [single(4, text('Use the histogram to complete the frequency table.'), freqTable(v))],
    };
  },

  answer(v) {
    if (v.level === 'foundational') return [{ text: `Bar heights (frequency density): ${fdList(v, idx(v.shown, false))}` }];
    if (v.level === 'core') return [{ text: fList(v, idx(v.given, false)) }, { text: `Bar heights: ${fdList(v, idx(v.shown, false))}` }];
    return [{ text: fList(v, idx(v.given, false)) }];
  },

  markScheme(v) {
    const fdWork = (i: number) => `${freq(v, i).toInt()} ${DIV} ${width(v, i)} = ${dec(fd(v, i))}`;
    const fWork = (i: number) => `${dec(fd(v, i))} ${TIMES} ${width(v, i)} = ${freq(v, i).toInt()}`;
    if (v.level === 'foundational') {
      const miss = idx(v.shown, false);
      return [
        [
          step('M1', fdWork(miss[0]), 'Frequency density = frequency ÷ class width. Find the class width from the class: upper bound − lower bound.'),
          step('A1', miss.slice(0, 2).map(fdWork).join('; '), 'Two more bars at the right heights.'),
          step('A1', miss.map((i) => dec(fd(v, i))).join(', '), 'All the bars, with no gaps between them and the right widths.'),
        ],
      ];
    }
    if (v.level === 'core') {
      const f = idx(v.given, false);
      const b = idx(v.shown, false);
      return [
        [step('M1', fWork(f[0]), 'Frequency = frequency density × class width. Read the height of the bar on the scale.'), step('A1', `${fWork(f[1])}`, 'Both missing frequencies.')],
        [step('M1', fdWork(b[0]), 'Frequency density = frequency ÷ class width.'), step('A1', `${fdWork(b[1])}`, 'Both bars at the right heights.')],
      ];
    }
    const i = v.given.indexOf(true);
    const others = idx(v.given, false);
    return [
      [
        step('M1', `${freq(v, i).toInt()} ${DIV} ${width(v, i)} = ${dec(fd(v, i))}`, `The frequency density of the bar for ${classLabel(v, i)}`),
        step('M1', `${dec(fd(v, i))} ${DIV} ${v.k[i]} = ${dec(v.s)} per small square`, 'That bar is ' + v.k[i] + ' small squares tall: this gives the scale.'),
        step('M1', fWork(others[0]), 'Frequency = frequency density × class width for each other bar.'),
        step('A1', others.map((j) => freq(v, j).toInt()).join(', '), 'All the missing frequencies.'),
      ],
    ];
  },

  check(v, answers) {
    // Recompute from the bar heights in squares, by area: each square is worth (scale × 1 unit) of frequency.
    const area = (i: number) => Q.of(v.k[i] * width(v, i)).mul(v.s);
    const height = (i: number) => area(i).div(width(v, i));
    const got = answers.map((a) => a.text);
    const want: string[] = [];
    const list = (which: number[], f: (i: number) => Q) => which.map((i) => `${classLabel(v, i)}: ${dec(f(i))}`).join('; ');
    if (v.level === 'foundational') want.push(`Bar heights (frequency density): ${list(idx(v.shown, false), height)}`);
    else if (v.level === 'core') want.push(list(idx(v.given, false), area), `Bar heights: ${list(idx(v.shown, false), height)}`);
    else {
      // Find the scale from the one known frequency.
      const i = v.given.indexOf(true);
      const perSquare = freq(v, i).div(v.k[i] * width(v, i));
      want.push(list(idx(v.given, false), (j) => perSquare.mul(v.k[j] * width(v, j))));
    }
    return JSON.stringify(want) === JSON.stringify(got) ? [] : [`expected ${want.join(' | ')}`];
  },

  key: (v) => `${v.ctx}|${v.bounds.join(',')}|${v.k.join(',')}|${v.s}|${v.shown}|${v.given}`,
});
