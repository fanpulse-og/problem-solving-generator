import { defineTemplate, type Tier } from '../../engine/types';
import { Rng } from '../../engine/rng';
import { part, single, step, table, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, int, reject, roundDp, Reject } from '../../engine/format';
import { Q } from '../../engine/rational';

/**
 * Modelled on Set 23 2F Q17 (80 dancers: estimate the mean time) and Set 24
 * 2F Q16 (bicycle frame sizes: modal class, estimate of the mean). Core works
 * backwards from a given mean to a missing frequency; stretch adds a
 * decide-and-justify claim about the data.
 *
 * Higher asks something different: (Practice) unequal class widths, the mean
 * and the class that contains the median; (Apply) two missing frequencies from
 * the total and the estimated mean; (Extend) the mean, then an estimate of how
 * many are above a value inside a class (assuming values spread evenly).
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  ctx: (typeof CONTEXTS)[number];
  start: number;
  width: number;
  freqs: number[];
  missing: number; // core: index of the missing frequency
  claimPct: number; // stretch
  claimFrom: number; // stretch: class boundary in the claim
  tier?: Tier; // H only (Foundation vars are unchanged)
  bounds?: number[]; // H foundational: unequal class boundaries
  missing2?: number; // H core: a second missing frequency
  cut?: number; // H stretch: a value inside a class
}

const CONTEXTS = [
  { what: 'the length of time, in minutes, that each of', who: 'students spent dancing in a competition', sym: 'm', unit: 'minutes', name: 'Time' },
  { what: 'the frame size, in cm, of each of', who: 'bicycles sold in a shop', sym: 'S', unit: 'cm', name: 'Frame size' },
  { what: 'the time, in minutes, that each of', who: 'patients waited to see a doctor', sym: 'W', unit: 'minutes', name: 'Time' },
  { what: 'the weight, in grams, of each of', who: 'apples in a box', sym: 'w', unit: 'grams', name: 'Weight' },
] as const;

const mids = (v: V) => (v.bounds ? v.freqs.map((_, i) => Q.of(v.bounds![i] + v.bounds![i + 1], 2)) : v.freqs.map((_, i) => Q.of(2 * v.start + (2 * i + 1) * v.width, 2)));
const mean = (v: V) => mids(v).reduce((s, m, i) => s.add(m.mul(v.freqs[i])), Q.of(0)).div(v.freqs.reduce((a, b) => a + b, 0));
const label = (v: V, i: number) => (v.bounds ? `${v.bounds[i]} < $${v.ctx.sym}$ ≤ ${v.bounds[i + 1]}` : `${v.start + i * v.width} < $${v.ctx.sym}$ ≤ ${v.start + (i + 1) * v.width}`);
const showMean = (q: Q) => (q.terminatesWithin(1) ? dec(q) : roundDp(q, 1));

export default defineTemplate<V>({
  id: 'stats-grouped-mean',
  title: 'Estimating the mean from grouped data',
  strand: 'Statistics',
  subtopic: 'Grouped data',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'data',
  styleByLevel: { core: 'backwards', stretch: 'decide' },
  calculator: 'calc',

  generate({ rng, level, tier }) {
    if (tier === 'H') return higher(rng, level);
    return sameAsBuild(rng, (r) => original({ rng: r, level }));
  },

  validate(v) {
    return v.freqs.every((f) => f > 0) ? [] : ['frequencies positive'];
  },

  render(v) {
    if (v.tier === 'H') return renderH(v);
    const n = v.freqs.reduce((a, b) => a + b, 0);
    const header = [`${v.ctx.name} ($${v.ctx.sym}$ ${v.ctx.unit})`, 'Frequency'];
    const rows = v.freqs.map((f, i) => [label(v, i), v.level === 'core' && i === v.missing ? '$f$' : `${f}`]);
    const stem = [text(`The table gives information about ${v.ctx.what} ${v.level === 'core' ? 'some' : int(n)} ${v.ctx.who}.`), table({ header, rows })];
    if (v.level === 'foundational') {
      return { stem, parts: [part('a', 1, text('Write down the modal class.')), part('b', 4, text(`Work out an estimate for the mean ${v.ctx.name.toLowerCase()}.`), ...(mean(v).terminatesWithin(1) ? [] : [text('Give your answer correct to 1 decimal place.')]))] };
    }
    if (v.level === 'core') {
      return { stem: [...stem, text(`An estimate for the mean ${v.ctx.name.toLowerCase()} is ${dec(mean(v))} ${v.ctx.unit}.`)], parts: [single(4, text('Work out the value of $f$'))] };
    }
    return {
      stem,
      parts: [
        part('a', 4, text(`Work out an estimate for the mean ${v.ctx.name.toLowerCase()}.`), ...(mean(v).terminatesWithin(1) ? [] : [text('Give your answer correct to 1 decimal place.')])),
        part('b', 2, text(`Sam says, “More than ${v.claimPct}% of the ${v.ctx.who.split(' ')[0]} had a ${v.ctx.name.toLowerCase()} of more than ${v.claimFrom} ${v.ctx.unit}.”`), text('Is Sam correct? You must show how you get your answer.')),
      ],
    };
  },

  answer(v) {
    if (v.tier === 'H') return answerH(v);
    const modal = v.freqs.indexOf(Math.max(...v.freqs));
    if (v.level === 'foundational') return [{ text: label(v, modal) }, { text: `${showMean(mean(v))} ${v.ctx.unit}` }];
    if (v.level === 'core') return [{ text: `$f$ = ${v.freqs[v.missing]}` }];
    const n = v.freqs.reduce((a, b) => a + b, 0);
    const cut = (v.claimFrom - v.start) / v.width;
    const above = v.freqs.slice(cut).reduce((a, b) => a + b, 0);
    const pct = Q.of(above * 100, n);
    return [{ text: `${showMean(mean(v))} ${v.ctx.unit}` }, { text: `${pct.gt(v.claimPct) ? 'Yes' : 'No'}: ${above} out of ${n} is ${pct.terminatesWithin(1) ? dec(pct) : roundDp(pct, 1)}%, which is ${pct.gt(v.claimPct) ? 'more' : 'less'} than ${v.claimPct}%` }];
  },

  markScheme(v) {
    if (v.tier === 'H') return schemeH(v);
    const ms = mids(v);
    const n = v.freqs.reduce((a, b) => a + b, 0);
    const fx = ms.map((m, i) => m.mul(v.freqs[i]));
    const sum = fx.reduce((a, b) => a.add(b), Q.of(0));
    const meanSteps = [
      step('M1', `Midpoints: ${ms.map((m) => dec(m)).join(', ')}`, 'Use the middle of each class as an estimate for every value in it.'),
      step('M1', `${ms.map((m, i) => `${v.freqs[i]} ${TIMES} ${dec(m)}`).join(' + ')} = ${dec(sum)}`, 'Multiply each midpoint by its frequency and add.'),
      step('M1', `${dec(sum)} ${DIV} ${n}`, 'Divide by the total frequency, not by the number of classes.'),
      step('A1', `${showMean(mean(v))} ${v.ctx.unit}`, 'It is an estimate, because we don’t know the exact values.'),
    ];
    if (v.level === 'foundational') {
      const modal = v.freqs.indexOf(Math.max(...v.freqs));
      return [[step('B1', label(v, modal), 'The class with the highest frequency.')], meanSteps];
    }
    if (v.level === 'core') {
      const others = ms.reduce((s, m, i) => (i === v.missing ? s : s.add(m.mul(v.freqs[i]))), Q.of(0));
      const fOthers = v.freqs.reduce((s, f, i) => (i === v.missing ? s : s + f), 0);
      const mm = ms[v.missing];
      return [
        [
          step('P1', `Σfx = ${dec(others)} + ${dec(mm)}$f$, Σf = ${fOthers} + $f$`, 'Write the total of f × midpoint and the total frequency, with f in them.'),
          step('P1', `(${dec(others)} + ${dec(mm)}$f$) ${DIV} (${fOthers} + $f$) = ${dec(mean(v))}`, 'Set the estimate of the mean equal to the value given.'),
          step('P1', `${dec(others)} + ${dec(mm)}$f$ = ${dec(mean(v).mul(fOthers))} + ${dec(mean(v))}$f$, so ${dec(mm.sub(mean(v)).gt(0) ? mm.sub(mean(v)) : mean(v).sub(mm))}$f$ = ${dec(mm.sub(mean(v)).gt(0) ? mean(v).mul(fOthers).sub(others) : others.sub(mean(v).mul(fOthers)))}`, 'Multiply out, then collect the f terms.'),
          step('A1', `$f$ = ${v.freqs[v.missing]}`, 'Check: it must be a whole number.'),
        ],
      ];
    }
    const cut = (v.claimFrom - v.start) / v.width;
    const above = v.freqs.slice(cut).reduce((a, b) => a + b, 0);
    const pct = Q.of(above * 100, n);
    return [
      meanSteps,
      [step('M1', `${v.freqs.slice(cut).join(' + ')} = ${above}; ${above} ${DIV} ${n} ${TIMES} 100 = ${pct.terminatesWithin(1) ? dec(pct) : roundDp(pct, 1)}%`, `Count the values above ${v.claimFrom} (a class boundary), as a percentage of the total.`), step('C1', `${pct.gt(v.claimPct) ? 'Yes' : 'No'}, because it is ${pct.gt(v.claimPct) ? 'more' : 'less'} than ${v.claimPct}%`, 'Compare and conclude.')],
    ];
  },

  mistakes(v) {
    if (v.tier === 'H' || v.level !== 'foundational') return [];
    const unit = v.ctx.unit;
    const half = Q.of(v.width, 2);
    const rows = mean(v).mul(total(v)).div(v.freqs.length);
    return [
      { part: 1, value: `${showMean(mean(v).add(half))} ${unit}`, say: 'Use the midpoint of each class (halfway between its ends), not the top of the class.' },
      { part: 1, value: `${showMean(mean(v).sub(half))} ${unit}`, say: 'Use the midpoint of each class (halfway between its ends), not the bottom of the class.' },
      { part: 1, value: `${showMean(rows)} ${unit}`, say: `Divide the total by the total frequency (${total(v)}), not by the number of classes.` },
    ];
  },
  check(v, answers) {
    if (v.tier === 'H') return checkH(v, answers);
    const p: string[] = [];
    // Mean from the class ends: (lower + upper) / 2 written differently.
    let sx = Q.of(0);
    let sf = 0;
    v.freqs.forEach((f, i) => {
      const lo = v.start + i * v.width;
      sx = sx.add(Q.of((lo + lo + v.width) * f, 2));
      sf += f;
    });
    const m = sx.div(sf);
    if (v.level === 'core') {
      // Try every possible missing frequency.
      const sols: number[] = [];
      for (let f = 1; f <= 200; f++) {
        const fr = v.freqs.map((x, i) => (i === v.missing ? f : x));
        if (mean({ ...v, freqs: fr }).eq(m)) sols.push(f);
      }
      if (sols.length !== 1 || answers[0].text !== `$f$ = ${sols[0]}`) p.push('f');
    } else if (!answers[v.level === 'foundational' ? 1 : 0].text.startsWith(showMean(m) + ' ')) p.push('mean');
    return p;
  },

  key: (v) => `${v.tier === 'H' ? 'H' : ''}|${v.start}|${v.width}|${v.freqs}|${v.missing}|${v.claimPct}|${v.claimFrom}|${v.bounds ?? ''}|${v.missing2 ?? ''}|${v.cut ?? ''}`,
});

/** The original (Foundation and KS3) generator, unchanged. */
function original({ rng, level }: { rng: Rng; level: V['level'] }): V {
  const ctx = rng.pick(CONTEXTS);
  const width = rng.pick([5, 6, 10, 12, 20]);
  const start = ctx.unit === 'grams' ? rng.step(80, 120, 10) : ctx.unit === 'cm' ? rng.step(30, 40, 2) : 0;
  const freqs = Array.from({ length: 5 }, () => rng.int(2, 30));
  const v: V = { level, ctx, start, width, freqs, missing: rng.int(0, 4), claimPct: 0, claimFrom: 0 };
  const top = Math.max(...freqs);
  ensure(freqs.filter((f) => f === top).length === 1, 'a single modal class');
  const m = mean(v);
  if (level === 'core') {
    ensure(m.terminatesWithin(1), 'the given mean must be exact');
    // If the missing class's midpoint equals the mean, every f works: no unique answer.
    ensure(!mids(v)[v.missing].eq(m), 'f must be determined by the mean');
  }
  else if (!m.terminatesWithin(1)) {
    const r = m.mul(10).sub(Q.of(m.mul(10).floor()));
    ensure(Math.abs(r.toNumber() - 0.5) > 0.01, 'not a rounding boundary');
    ensure(!roundDp(m, 1).endsWith('.0'), 'avoid answers like 26.0');
  }
  if (level === 'stretch') {
    const cut = rng.int(2, 4);
    v.claimFrom = start + cut * width;
    const above = freqs.slice(cut).reduce((a, b) => a + b, 0);
    const pct = Q.of(above * 100, freqs.reduce((a, b) => a + b, 0));
    // Claim is close to the truth but clearly on one side of it.
    const claim = rng.pick([20, 25, 30, 35, 40, 45, 50, 60]);
    ensure(Math.abs(pct.toNumber() - claim) >= 2 && Math.abs(pct.toNumber() - claim) <= 15, 'a close call');
    ensure(pct.terminatesWithin(1) || !roundDp(pct, 1).endsWith('.0'), 'avoid percentages like 43.0%');
    ensure(freqs.length - cut >= 2, 'the claim covers at least two classes');
    v.claimPct = claim;
  }
  return v;
}

/**
 * Retry a rejected draw on the next attempt's seed, exactly as buildQuestion does, so
 * existing codes keep their question while a single call almost always succeeds.
 */
function sameAsBuild<T>(rng: Rng, make: (r: Rng) => T): T {
  const m = /^(.*)#(\d+)$/.exec(rng.seed);
  const base = m ? m[1] : rng.seed;
  let k = m ? Number(m[2]) : 0;
  for (let r = rng; ; r = new Rng(`${base}#${++k}`)) {
    try {
      return make(r);
    } catch (e) {
      if (!(e instanceof Reject) || k >= 499) throw e;
    }
  }
}

// ---------- Higher versions (Foundation is above, unchanged) ----------

const total = (v: V) => v.freqs.reduce((a, b) => a + b, 0);
const hi = (v: V, i: number) => (v.bounds ? v.bounds[i + 1] : v.start + (i + 1) * v.width);
const lo = (v: V, i: number) => (v.bounds ? v.bounds[i] : v.start + i * v.width);
/** The class holding the median: the ((n + 1)/2)th value. */
function medianClass(v: V): number {
  const pos = (total(v) + 1) / 2;
  let cum = 0;
  for (let i = 0; i < v.freqs.length; i++) {
    cum += v.freqs[i];
    if (cum >= pos) return i;
  }
  return v.freqs.length - 1;
}
/** H stretch: the estimated number above the cut, assuming values spread evenly in its class. */
function above(v: V) {
  const c = v.freqs.findIndex((_, i) => lo(v, i) < v.cut! && v.cut! < hi(v, i));
  const part = Q.of(v.freqs[c] * (hi(v, c) - v.cut!), hi(v, c) - lo(v, c));
  const rest = v.freqs.slice(c + 1).reduce((a, b) => a + b, 0);
  return { c, part, rest, all: part.add(rest) };
}

function higher(rng: Rng, level: V['level']): V {
  const ctx = rng.pick(CONTEXTS);
  for (let t = 0; t < 300; t++) {
    const width = rng.pick([5, 10, 20]);
    const start = ctx.unit === 'grams' ? rng.step(80, 120, 10) : ctx.unit === 'cm' ? rng.step(30, 40, 2) : 0;
    const freqs = Array.from({ length: 5 }, () => rng.int(3, 30));
    const v: V = { level, ctx, start, width, freqs, missing: 0, claimPct: 0, claimFrom: 0, tier: 'H' };
    if (level === 'foundational') {
      // Unequal widths: classes of 1, 1, 2, 1 and 3 units of width/2… kept as whole numbers.
      const w = width / 5;
      const sizes = rng.shuffle([5, 5, 10, 10, 15]).map((k) => k * w);
      const bounds = [start];
      sizes.forEach((sz) => bounds.push(bounds[bounds.length - 1] + sz));
      const vb = { ...v, bounds };
      const n = total(vb);
      // The two middle values (n even) must be in the same class.
      const cum = (k: number) => freqs.slice(0, k + 1).reduce((x, y) => x + y, 0);
      const classOf = (pos: number) => freqs.findIndex((_, k) => cum(k) >= pos);
      if (classOf(Math.floor((n + 1) / 2)) !== classOf(Math.ceil((n + 1) / 2))) continue;
      const m = mean(vb);
      if (!m.terminatesWithin(1)) {
        const r = m.mul(10).sub(Q.of(m.mul(10).floor()));
        if (Math.abs(r.toNumber() - 0.5) <= 0.01 || roundDp(m, 1).endsWith('.0')) continue;
      }
      return vb;
    }
    if (level === 'core') {
      // Two missing frequencies; the total and the mean fix them.
      const [i, j] = rng.sample([0, 1, 2, 3, 4], 2).sort((a, b) => a - b);
      const m = mean(v);
      if (!m.terminatesWithin(1)) continue;
      return { ...v, missing: i, missing2: j };
    }
    // Stretch: a cut inside a class (not the first), at a half or a quarter of the way.
    const c = rng.int(1, 3);
    const frac = rng.pick([Q.of(1, 2), Q.of(1, 4), Q.of(3, 4)]);
    const cut = lo(v, c) + frac.mul(width).toNumber();
    if (!Number.isInteger(cut)) continue;
    const vv = { ...v, cut };
    if (!above(vv).part.isInt()) continue;
    const m = mean(vv);
    if (!m.terminatesWithin(1)) {
      const r = m.mul(10).sub(Q.of(m.mul(10).floor()));
      if (Math.abs(r.toNumber() - 0.5) <= 0.01 || roundDp(m, 1).endsWith('.0')) continue;
    }
    return vv;
  }
  reject('no Higher grouped table');
}

const meanAsk = (v: V) => [text(`Work out an estimate for the mean ${v.ctx.name.toLowerCase()}.`), ...(mean(v).terminatesWithin(1) ? [] : [text('Give your answer correct to 1 decimal place.')])];

function renderH(v: V) {
  const n = total(v);
  const header = [`${v.ctx.name} ($${v.ctx.sym}$ ${v.ctx.unit})`, 'Frequency'];
  const hide = (i: number) => v.level === 'core' && (i === v.missing || i === v.missing2);
  const rows = v.freqs.map((f, i) => [label(v, i), hide(i) ? (i === v.missing ? '$f$' : '$g$') : `${f}`]);
  const stem = [text(`The table gives information about ${v.ctx.what} ${int(n)} ${v.ctx.who}.`), table({ header, rows })];
  if (v.level === 'foundational') return { stem, parts: [part('a', 4, ...meanAsk(v)), part('b', 1, text('Write down the class interval that contains the median.'))] };
  if (v.level === 'core') return { stem: [...stem, text(`An estimate for the mean ${v.ctx.name.toLowerCase()} is ${dec(mean(v))} ${v.ctx.unit}.`)], parts: [single(5, text('Work out the value of $f$ and the value of $g$.'))] };
  return {
    stem,
    parts: [
      part('a', 4, ...meanAsk(v)),
      part('b', 2, text(`Work out an estimate for the number of ${v.ctx.who.split(' ')[0]} with a ${v.ctx.name.toLowerCase()} of more than ${v.cut} ${v.ctx.unit}.`)),
    ],
  };
}

function answerH(v: V) {
  const u = v.ctx.unit;
  const m = `${showMean(mean(v))} ${u}`;
  if (v.level === 'foundational') return [{ text: m }, { text: label(v, medianClass(v)) }];
  if (v.level === 'core') return [{ text: `$f$ = ${v.freqs[v.missing]}, $g$ = ${v.freqs[v.missing2!]}` }];
  return [{ text: m }, { text: `${above(v).all.toInt()}` }];
}

function schemeH(v: V) {
  const ms = mids(v);
  const n = total(v);
  const sum = ms.reduce((s, m, i) => s.add(m.mul(v.freqs[i])), Q.of(0));
  const meanSteps = [
    step('M1', `Midpoints: ${ms.map((m) => dec(m)).join(', ')}`, v.bounds ? 'The classes are different widths, so work out each midpoint carefully.' : 'The middle of each class.'),
    step('M1', `${ms.map((m, i) => `${v.freqs[i]} ${TIMES} ${dec(m)}`).join(' + ')} = ${dec(sum)}`, 'Multiply each midpoint by its frequency and add.'),
    step('M1', `${dec(sum)} ${DIV} ${n}`, 'Divide by the total frequency.'),
    step('A1', `${showMean(mean(v))} ${v.ctx.unit}`, 'It is only an estimate: the exact values are not known.'),
  ];
  if (v.level === 'foundational') {
    const c = medianClass(v);
    const cum = v.freqs.slice(0, c + 1).reduce((a, b) => a + b, 0);
    return [meanSteps, [step('B1', label(v, c), `${n} values: the median is the ${dec(Q.of(n + 1, 2))}th. Running totals reach it in this class (${cum}).`)]];
  }
  if (v.level === 'core') {
    const [i, j] = [v.missing, v.missing2!];
    const N0 = v.freqs.reduce((s, f, k) => (k === i || k === j ? s : s + f), 0);
    const S0 = ms.reduce((s, m, k) => (k === i || k === j ? s : s.add(m.mul(v.freqs[k]))), Q.of(0));
    const T = mean(v).mul(n);
    return [
      [
        step('P1', `$f + g = ${n} - ${N0} = ${n - N0}$`, `The frequencies add up to ${n}.`),
        step('P1', `Σfx = ${dec(T)} (${dec(mean(v))} ${TIMES} ${n})`, 'Estimate of the total = mean × number.'),
        step('P1', `${dec(S0)} + ${dec(ms[i])}$f$ + ${dec(ms[j])}$g$ = ${dec(T)}, so ${dec(ms[i])}$f$ + ${dec(ms[j])}$g$ = ${dec(T.sub(S0))}`, 'Use the midpoints of the two missing classes.'),
        step('M1', `Solve $f + g = ${n - N0}$ and ${dec(ms[i])}$f$ + ${dec(ms[j])}$g$ = ${dec(T.sub(S0))} simultaneously`, `E.g. multiply the first equation by ${dec(ms[i])} and subtract.`),
        step('A1', `$f$ = ${v.freqs[i]}, $g$ = ${v.freqs[j]}`, 'Check they give the total and the mean.'),
      ],
    ];
  }
  const a = above(v);
  const wc = hi(v, a.c) - lo(v, a.c);
  return [
    meanSteps,
    [
      step('M1', `${hi(v, a.c)} ${MINUS} ${v.cut} = ${hi(v, a.c) - v.cut!}, $\\frac{${hi(v, a.c) - v.cut!}}{${wc}} \\times ${v.freqs[a.c]} = ${a.part.toInt()}$`, `${v.cut} is inside the class ${label(v, a.c)}: assume its values are spread evenly, so take that fraction of the class.`),
      step('A1', `${a.part.toInt()}${a.rest ? ` + ${v.freqs.slice(a.c + 1).join(' + ')}` : ''} = ${a.all.toInt()}`, 'Add the classes above it. It is an estimate.'),
    ],
  ];
}

function checkH(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  // Mean from the class ends.
  let sx = Q.of(0);
  v.freqs.forEach((f, i) => (sx = sx.add(Q.of((lo(v, i) + hi(v, i)) * f, 2))));
  const m = sx.div(total(v));
  if (v.level === 'core') {
    const fits: string[] = [];
    const n = total(v);
    for (let f = 1; f < n; f++) {
      const g = n - f - v.freqs.reduce((s, x, k) => (k === v.missing || k === v.missing2 ? s : s + x), 0);
      if (g < 1) continue;
      const fr = v.freqs.map((x, k) => (k === v.missing ? f : k === v.missing2 ? g : x));
      let s2 = Q.of(0);
      fr.forEach((x, i) => (s2 = s2.add(Q.of((lo(v, i) + hi(v, i)) * x, 2))));
      if (s2.div(n).eq(m)) fits.push(`$f$ = ${f}, $g$ = ${g}`);
    }
    return fits.length === 1 && answers[0].text === fits[0] ? [] : [`${fits.length} solutions`];
  }
  if (!answers[0].text.startsWith(showMean(m) + ' ')) p.push('mean');
  if (v.level === 'foundational') {
    // Median class from the sorted list of class indices.
    const list = v.freqs.flatMap((f, i) => Array(f).fill(i) as number[]);
    const n = list.length;
    const mid = n % 2 ? [list[(n - 1) / 2]] : [list[n / 2 - 1], list[n / 2]];
    if (mid.length === 2 && mid[0] !== mid[1]) return p; // the median falls on a boundary: either class
    if (answers[1].text !== label(v, mid[0])) p.push('median class');
    return p;
  }
  // Number above the cut: integrate a uniform spread over each class.
  let est = Q.of(0);
  v.freqs.forEach((f, i) => {
    const [a, b] = [lo(v, i), hi(v, i)];
    const over = Math.max(0, b - Math.max(a, v.cut!));
    est = est.add(Q.of(f * over, b - a));
  });
  if (answers[1].text !== `${est.toInt()}`) p.push('above the cut');
  return p;
}
