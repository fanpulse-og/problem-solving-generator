import { defineTemplate } from '../../engine/types';
import { single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, int } from '../../engine/format';
import { Q } from '../../engine/rational';
import { HIST_CONTEXTS, classLabel, fd, freq, histDiagram, makeHist, total, width, type HistData } from './_histogram-data';

/**
 * Estimates from a histogram, assuming the values in each class are spread
 * evenly. Written for this site.
 *
 * - Practice: how many are between two values (both inside classes).
 * - Apply: an estimate of the median.
 * - Extend: an estimate of the interquartile range.
 */
interface V extends HistData {
  level: 'foundational' | 'core' | 'stretch';
  lo: number; // foundational: between lo and hi
  hi: number;
}

/** Estimated number of values up to x. */
function below(h: HistData, x: number): Q {
  let t = Q.of(0);
  for (let i = 0; i < h.k.length; i++) {
    const top = Math.min(h.bounds[i + 1], x);
    if (top > h.bounds[i]) t = t.add(fd(h, i).mul(top - h.bounds[i]));
  }
  return t;
}
/** The value with `target` values below it, and the class it is in. */
function valueAt(h: HistData, target: Q): { x: Q; i: number; before: Q } {
  let before = Q.of(0);
  for (let i = 0; i < h.k.length; i++) {
    const f = freq(h, i);
    if (!before.add(f).lt(target)) return { x: target.sub(before).div(fd(h, i)).add(h.bounds[i]), i, before };
    before = before.add(f);
  }
  throw new Error('target beyond the data');
}
const tidy = (x: Q) => x.mul(10).isInt();
const inside = (h: HistData, m: { x: Q; i: number }) => m.x.gt(h.bounds[m.i]) && m.x.lt(h.bounds[m.i + 1]);
const nth = (q: Q) => {
  const n = q.toInt();
  const t = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${t}`;
};

export default defineTemplate<V>({
  id: 'stats-histogram-estimates',
  title: 'Estimating from a histogram',
  strand: 'Statistics',
  subtopic: 'Histograms',
  tiers: ['H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'data',
  calculator: 'calc',

  generate({ rng, level }) {
    const h = makeHist(rng);
    const n = total(h);
    if (level === 'foundational') {
      const i = rng.int(0, 2);
      const j = rng.int(i + 1, 4);
      ensure(width(h, i) >= 2 && width(h, j) >= 2, 'room inside the classes');
      const lo = rng.int(h.bounds[i] + 1, h.bounds[i + 1] - 1);
      const hi = rng.int(h.bounds[j] + 1, h.bounds[j + 1] - 1);
      const v: V = { ...h, level, lo, hi };
      ensure(below(v, hi).sub(below(v, lo)).isInt(), 'a whole-number estimate');
      return v;
    }
    if (level === 'core') {
      ensure(n.toInt() % 2 === 0, 'an even total');
      const m = valueAt(h, n.div(2));
      ensure(tidy(m.x) && inside(h, m), 'a median inside a class, to 1 d.p.');
      return { ...h, level, lo: 0, hi: 0 };
    }
    ensure(n.toInt() % 4 === 0, 'a total divisible by 4');
    const q1 = valueAt(h, n.div(4));
    const q3 = valueAt(h, n.mul(3).div(4));
    ensure(tidy(q1.x) && tidy(q3.x) && inside(h, q1) && inside(h, q3) && q1.i !== q3.i, 'tidy quartiles inside different classes');
    return { ...h, level, lo: 0, hi: 0 };
  },

  validate(v) {
    return v.k.every((x) => x > 0) ? [] : ['bars'];
  },

  render(v) {
    const c = HIST_CONTEXTS[v.ctx];
    const n = total(v).toInt();
    const stem = [text(`The histogram gives information about ${c.about.replace('some', int(n))}.`), histDiagram(v, v.k.map(() => true))];
    if (v.level === 'foundational') return { stem, parts: [single(3, text(`Work out an estimate for the number of ${c.things} with ${v.lo} < $${c.sym}$ ≤ ${v.hi}`))] };
    if (v.level === 'core') return { stem, parts: [single(3, text(`Work out an estimate for the median ${c.sym === 't' ? 'time' : c.sym === 'l' ? 'length' : c.sym === 'm' ? 'mass' : 'distance'}.`))] };
    return { stem, parts: [single(4, text('Work out an estimate for the interquartile range.'))] };
  },

  answer(v) {
    const c = HIST_CONTEXTS[v.ctx];
    if (v.level === 'foundational') return [{ text: String(below(v, v.hi).sub(below(v, v.lo)).toInt()) }];
    const n = total(v);
    if (v.level === 'core') return [{ text: `${dec(valueAt(v, n.div(2)).x)} ${c.unit}` }];
    return [{ text: `${dec(valueAt(v, n.mul(3).div(4)).x.sub(valueAt(v, n.div(4)).x))} ${c.unit}` }];
  },

  markScheme(v) {
    const c = HIST_CONTEXTS[v.ctx];
    if (v.level === 'foundational') {
      const i = v.bounds.findIndex((b, k) => v.lo > b && v.lo < v.bounds[k + 1]);
      const j = v.bounds.findIndex((b, k) => v.hi > b && v.hi < v.bounds[k + 1]);
      const first = fd(v, i).mul(v.bounds[i + 1] - v.lo);
      const last = fd(v, j).mul(v.hi - v.bounds[j]);
      const mid = Array.from({ length: j - i - 1 }, (_, k) => freq(v, i + 1 + k).toInt());
      return [
        [
          step('M1', `${dec(fd(v, i))} ${TIMES} (${v.bounds[i + 1]} ${MINUS} ${v.lo}) = ${dec(first)}`, `Part of the ${classLabel(v, i)} bar: frequency density × the width you need.`),
          step('M1', `${dec(fd(v, j))} ${TIMES} (${v.hi} ${MINUS} ${v.bounds[j]}) = ${dec(last)}${mid.length ? `; whole bars in between: ${mid.join(' + ')}` : ''}`, 'Part of the last bar, and all of any bars in between.'),
          step('A1', String(below(v, v.hi).sub(below(v, v.lo)).toInt()), 'Add them up.'),
        ],
      ];
    }
    const n = total(v);
    const pos = (target: Q, name: string) => {
      const m = valueAt(v, target);
      return step('M1', `${name}: ${v.bounds[m.i]} + (${dec(target)} ${MINUS} ${dec(m.before)}) ${DIV} ${dec(fd(v, m.i))} = ${dec(m.x)}`, `The ${nth(target)} value is in the ${classLabel(v, m.i)} class; ${dec(m.before)} values come before it. Go ${dec(target.sub(m.before))} values into the class, where each unit of width holds ${dec(fd(v, m.i))} values.`);
    };
    if (v.level === 'core') {
      const m = valueAt(v, n.div(2));
      return [[step('M1', `${dec(n)} ${DIV} 2 = ${dec(n.div(2))}: the median is in the ${classLabel(v, m.i)} class`, 'Add up the frequencies (frequency density × class width) until you pass halfway.'), pos(n.div(2), 'Median'), step('A1', `${dec(m.x)} ${c.unit}`, 'An estimate, assuming the values are spread evenly in the class.')]];
    }
    const a = valueAt(v, n.div(4)).x;
    const b = valueAt(v, n.mul(3).div(4)).x;
    return [
      [
        step('M1', `${dec(n)} ${DIV} 4 = ${dec(n.div(4))}; 3 ${TIMES} ${dec(n)} ${DIV} 4 = ${dec(n.mul(3).div(4))}`, 'The positions of the lower and upper quartiles.'),
        pos(n.div(4), 'Lower quartile'),
        pos(n.mul(3).div(4), 'Upper quartile'),
        step('A1', `${dec(b)} ${MINUS} ${dec(a)} = ${dec(b.sub(a))} ${c.unit}`, 'Upper quartile − lower quartile.'),
      ],
    ];
  },

  check(v, answers) {
    const got = answers.map((a) => a.text.split(' ')[0]);
    const n = total(v);
    // Check by area: the estimated number below the answer must be the right fraction of the data.
    if (v.level === 'foundational') {
      let t = Q.of(0);
      for (let i = 0; i < v.k.length; i++) {
        const a = Math.max(v.bounds[i], v.lo);
        const b = Math.min(v.bounds[i + 1], v.hi);
        if (b > a) t = t.add(Q.of(v.k[i]).mul(v.s).mul(b - a));
      }
      return got[0] === dec(t) ? [] : [`expected ${dec(t)}`];
    }
    const x = Q.of(got[0]);
    if (v.level === 'core') return belowQ(v, x).eq(n.div(2)) ? [] : ['median'];
    // IQR: try every 0.1 step for the quartiles.
    const lq = scan(v, n.div(4));
    const uq = scan(v, n.mul(3).div(4));
    return lq && uq && uq.sub(lq).eq(x) ? [] : ['iqr'];
  },

  key: (v) => `${v.ctx}|${v.bounds.join(',')}|${v.k.join(',')}|${v.s}|${v.lo}|${v.hi}`,
});

/** below() for a rational x. */
function belowQ(h: HistData, x: Q): Q {
  let t = Q.of(0);
  for (let i = 0; i < h.k.length; i++) {
    const lo = Q.of(h.bounds[i]);
    const hi = Q.of(h.bounds[i + 1]);
    const top = x.lt(hi) ? x : hi;
    if (top.gt(lo)) t = t.add(fd(h, i).mul(top.sub(lo)));
  }
  return t;
}
/** The first value on a 0.1 grid with exactly `target` values below it. */
function scan(h: HistData, target: Q): Q | null {
  for (let x = h.bounds[0] * 10; x <= h.bounds[h.bounds.length - 1] * 10; x++) if (belowQ(h, Q.of(x, 10)).eq(target)) return Q.of(x, 10);
  return null;
}
