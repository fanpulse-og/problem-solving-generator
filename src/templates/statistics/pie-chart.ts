import { defineTemplate, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { diagram, part, single, step, table, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { ensure, frac, int, reject } from '../../engine/format';
import { Q, gcdInt } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Modelled on Set 22 1F Q10 (angle for one category of a pie chart), Set 23
 * 1F Q16 (pie chart with one angle missing; 18 people chose bus: how many
 * walked?) and Set 24 1F Q22 (two pie charts with different totals: "more
 * Year 11 students than Year 7 students chose football" — is she right?).
 *
 * That is the Foundation version. The other tiers ask something different:
 * - KS3: the angle for each row of a table; reading numbers from a pie chart
 *   with a known total; finding the total from "k more chose A than B".
 * - H: angles given as expressions in x; two sectors in a given ratio; the
 *   angle for two year groups combined into one pie chart.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  name: string;
  ctx: (typeof CONTEXTS)[number];
  N: number;
  freqs: number[];
  ask: [number, number]; // foundational: angle of ask[0], fraction of ask[1]; core: known ask[0], find ask[1]
  N2: number; // stretch: second group
  freqs2: number[];
  tier?: Tier; // KS3 and H only (Foundation vars are unchanged)
  third?: number; // KS3 core: (b) compares ask[1] with third; H core: the sector with a known count
  d?: [number, number]; // H foundational: angles are x, 2x + d[0], x + d[1] and a number
}

const CONTEXTS = [
  { q: 'how they travel to school', cats: ['Walk', 'Bus', 'Car', 'Bike', 'Train'], who: 'students', verb: 'travel by', noun: (c: string) => (c === 'Walk' ? 'walk' : `travel by ${c.toLowerCase()}`) },
  { q: 'their favourite sport', cats: ['Football', 'Netball', 'Tennis', 'Swimming', 'Cricket'], who: 'students', verb: 'chose', noun: (c: string) => `chose ${c.toLowerCase()}` },
  { q: 'their favourite flavour of crisps', cats: ['Ready salted', 'Salt & vinegar', 'Cheese & onion', 'Prawn cocktail', 'Barbecue'], who: 'people', verb: 'chose', noun: (c: string) => `chose ${c.toLowerCase()}` },
] as const;

const TOTALS = [36, 40, 45, 60, 72, 90, 120, 180];
const deg = (f: number, N: number) => (f * 360) / N;

function makeFreqs(rng: { int(a: number, b: number): number; pick<T>(xs: readonly T[]): T }, N: number, k: number): number[] {
  const unit = 360 / N; // degrees per person
  const minF = Math.ceil(20 / unit);
  const f = Array.from({ length: k }, () => rng.int(minF, minF * 4));
  const s = f.reduce((a, b) => a + b, 0);
  const scaled = f.map((x) => Math.max(minF, Math.round((x * N) / s)));
  scaled[scaled.length - 1] += N - scaled.reduce((a, b) => a + b, 0);
  return scaled;
}

export default defineTemplate<V>({
  id: 'stats-pie-chart',
  title: 'Pie charts',
  strand: 'Statistics',
  subtopic: 'Charts & diagrams',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'data',
  styleByLevel: { stretch: 'decide' },
  calculator: 'non-calc',

  generate({ rng, level, tier }) {
    if (tier === 'KS3' || tier === 'H') return other(rng, level, tier);
    const [name] = names(rng, 1);
    const ctx = rng.pick(CONTEXTS);
    const N = rng.pick(level === 'stretch' ? [90, 120, 180, 360] : TOTALS);
    const k = rng.int(4, 5);
    const freqs = makeFreqs(rng, N, k);
    const minF = Math.ceil(20 / (360 / N));
    ensure(freqs.every((f) => f >= minF), 'every sector big enough to label');
    ensure(new Set(freqs).size === k, 'different sizes');
    const ask = rng.sample(Array.from({ length: k }, (_, i) => i), 2) as [number, number];
    const v: V = { level, name, ctx, N, freqs, ask, N2: 0, freqs2: [] };
    if (level === 'stretch') {
      ensure(ctx.who === 'students', 'year groups are students');
      const N2 = rng.pick([90, 120, 180, 360].filter((t) => t !== N));
      const freqs2 = makeFreqs(rng, N2, k);
      ensure(freqs2.every((f) => f >= Math.ceil(20 / (360 / N2))), 'sectors big enough');
      const i = ask[0];
      // Sometimes the bigger angle is the smaller number of people: the point of the question.
      ensure(freqs2[i] !== freqs[i] && deg(freqs2[i], N2) !== deg(freqs[i], N), 'a real comparison');
      // Usually make the bigger sector the smaller number of students: the point of the question.
      if (rng.chance(0.7)) ensure(deg(freqs2[i], N2) > deg(freqs[i], N) !== freqs2[i] > freqs[i], 'angles and numbers disagree');
      Object.assign(v, { N2, freqs2 });
    }
    return v;
  },

  validate(v) {
    return v.freqs.reduce((a, b) => a + b, 0) === v.N ? [] : ['frequencies must add to the total'];
  },

  render(v) {
    if (v.tier) return renderOther(v);
    const cats = v.ctx.cats.slice(0, v.freqs.length);
    if (v.level === 'foundational') {
      return {
        stem: [text(`${v.N} ${v.ctx.who} were asked ${v.ctx.q}.`), text('The table shows information about their answers.'), table({ header: ['', 'Frequency'], rows: cats.map((c, i) => [c, `${v.freqs[i]}`]) })],
        parts: [
          part('a', 2, text(`${v.name} is going to draw a pie chart for this information.`), text(`Work out the angle of the sector for ‘${cats[v.ask[0]]}’.`)),
          part('b', 2, text(`What fraction of the ${v.ctx.who} ${v.ctx.noun(cats[v.ask[1]])}?`), text('Give your answer in its simplest form.')),
        ],
      };
    }
    if (v.level === 'core') {
      const [known, find] = v.ask;
      const sectors = cats.map((c, i) => ({ label: c, angle: deg(v.freqs[i], v.N), showAngle: i !== find }));
      return {
        stem: [text(`Some ${v.ctx.who} were asked ${v.ctx.q}.`), text('The pie chart shows information about their answers.'), diagram({ type: 'pie', sectors, notAccurate: true }), text(`${v.freqs[known]} of the ${v.ctx.who} ${v.ctx.noun(cats[known])}.`)],
        parts: [single(3, text(`Work out how many of the ${v.ctx.who} ${v.ctx.noun(cats[find])}.`))],
      };
    }
    const i = v.ask[0];
    const pie = (freqs: number[], N: number, title: string) => diagram({ type: 'pie', title, sectors: cats.map((c, j) => ({ label: c, angle: deg(freqs[j], N), showAngle: j === i })), notAccurate: true });
    return {
      stem: [
        text(`All the students in Year 7 and in Year 11 were asked ${v.ctx.q}.`),
        text('The pie charts show information about their answers.'),
        pie(v.freqs, v.N, 'Year 7'),
        pie(v.freqs2, v.N2, 'Year 11'),
        text(`There are ${v.N} ${v.ctx.who} in Year 7 and ${v.N2} ${v.ctx.who} in Year 11.`),
        text(`${v.name} says, “More ${v.ctx.who} in Year 11 than in Year 7 ${v.ctx.noun(cats[i])}.”`),
      ],
      parts: [single(4, text(`Is ${v.name} right?`), text('You must show how you get your answer.'))],
    };
  },

  answer(v) {
    if (v.tier) return answerOther(v);
    const cats = v.ctx.cats;
    if (v.level === 'foundational') return [{ text: `${deg(v.freqs[v.ask[0]], v.N)}°` }, { text: frac(Q.of(v.freqs[v.ask[1]], v.N)) }];
    if (v.level === 'core') return [{ text: int(v.freqs[v.ask[1]]) }];
    const i = v.ask[0];
    const yes = v.freqs2[i] > v.freqs[i];
    return [{ text: `${yes ? 'Yes' : 'No'}: ${v.freqs[i]} in Year 7 and ${v.freqs2[i]} in Year 11 ${v.ctx.noun(cats[i])}` }];
  },

  markScheme(v) {
    if (v.tier) return schemeOther(v);
    const cats = v.ctx.cats;
    if (v.level === 'foundational') {
      const [a, b] = v.ask;
      return [
        [step('M1', `360 ${DIV} ${v.N} = ${360 / v.N}° for each person`, 'The whole circle (360°) shares out between everyone.'), step('A1', `${v.freqs[a]} ${TIMES} ${360 / v.N} = ${deg(v.freqs[a], v.N)}°`, 'Multiply by the frequency.')],
        [step('M1', `$\\frac{${v.freqs[b]}}{${v.N}}$`, 'Frequency out of the total.'), step('A1', frac(Q.of(v.freqs[b], v.N)), 'Cancel to the simplest form.')],
      ];
    }
    if (v.level === 'core') {
      const [known, find] = v.ask;
      const others = v.freqs.map((f, j) => (j === find ? 0 : deg(f, v.N)));
      const missing = 360 - others.reduce((x, y) => x + y, 0);
      return [
        [
          step('P1', `360 − ${others.filter((x) => x).join(' − ')} = ${missing}°`, 'The angles in a full turn add up to 360°.'),
          step('P1', `${deg(v.freqs[known], v.N)}° represents ${v.freqs[known]} ${v.ctx.who}, so 1 person is ${deg(v.freqs[known], v.N) / v.freqs[known]}°`, 'Use the sector you know to find what each degree (or each person) is worth.'),
          step('A1', `${missing} ${DIV} ${deg(v.freqs[known], v.N) / v.freqs[known]} = ${v.freqs[find]}`, 'Divide the missing angle by the degrees per person.'),
        ],
      ];
    }
    const i = v.ask[0];
    const [a1, a2] = [deg(v.freqs[i], v.N), deg(v.freqs2[i], v.N2)];
    const yes = v.freqs2[i] > v.freqs[i];
    return [
      [
        step('P1', `Year 7: $\\frac{${a1}}{360} \\times ${v.N} = ${v.freqs[i]}$`, 'The angle is a fraction of 360°; take that fraction of the year group.'),
        step('P1', `Year 11: $\\frac{${a2}}{360} \\times ${v.N2} = ${v.freqs2[i]}$`, 'Same for the other year group.'),
        step('A1', `${v.freqs[i]} and ${v.freqs2[i]}`, a1 > a2 === yes ? 'The bigger sector does not always mean more people: the totals are different.' : 'Compare the numbers of people, not the angles.'),
        step('C1', `${yes ? 'Yes' : 'No'}, ${v.freqs2[i]} ${yes ? '>' : '<'} ${v.freqs[i]}`, `A conclusion that matches your working, about ${cats[i].toLowerCase()}.`),
      ],
    ];
  },

  mistakes(v) {
    if (v.tier || v.level !== 'foundational') return [];
    const f = v.freqs[v.ask[0]];
    return [{ value: Math.round(((f * 100) / v.N) * 10) / 10, say: `That is a percentage. A whole pie chart is 360°, so each one of the ${v.N} is worth 360 ÷ ${v.N} degrees.` }];
  },
  check(v, answers) {
    if (v.tier) return checkOther(v, answers);
    const p: string[] = [];
    if (v.level === 'foundational') {
      // Fraction of the circle = fraction of the people.
      const angle = Number(answers[0].text.replace('°', ''));
      if (angle * v.N !== 360 * v.freqs[v.ask[0]]) p.push('angle');
      const m = /\\frac\{(\d+)\}\{(\d+)\}/.exec(answers[1].text);
      if (!m || Number(m[1]) * v.N !== Number(m[2]) * v.freqs[v.ask[1]]) p.push('fraction');
      return p;
    }
    if (v.level === 'core') {
      // Missing angle from the drawn sectors, then scale from the known sector.
      const angles = v.freqs.map((f) => (f * 360) / v.N);
      const missing = 360 - angles.reduce((s, a, j) => (j === v.ask[1] ? s : s + a), 0);
      const want = (missing * v.freqs[v.ask[0]]) / angles[v.ask[0]];
      if (Number(answers[0].text) !== want) p.push('missing count');
      return p;
    }
    const i = v.ask[0];
    const y7 = ((v.freqs[i] * 360) / v.N / 360) * v.N;
    const y11 = ((v.freqs2[i] * 360) / v.N2 / 360) * v.N2;
    if (answers[0].text.startsWith('Yes') !== y11 > y7) p.push('decision');
    return p;
  },

  key: (v) => `${v.tier ?? 'F'}|${v.N}|${v.freqs}|${v.ask}|${v.N2}|${v.freqs2}|${v.third ?? ''}|${v.d ?? ''}`,
});

// ---------- KS3 and Higher versions (Foundation is above, unchanged) ----------

const signed = (n: number) => (n > 0 ? ` + ${n}` : n < 0 ? ` − ${-n}` : '');

function other(rng: Rng, level: V['level'], tier: Tier): V {
  const [name] = names(rng, 1);
  for (let t = 0; t < 100; t++) {
    const ctx = tier === 'H' && level === 'stretch' ? CONTEXTS[rng.int(0, 1)] : rng.pick(CONTEXTS);
    const N = rng.pick(tier === 'H' && level === 'stretch' ? [60, 90, 120, 180] : TOTALS);
    const k = tier === 'KS3' && level === 'foundational' ? 4 : rng.int(4, 5);
    const freqs = makeFreqs(rng, N, k);
    const minF = Math.ceil(20 / (360 / N));
    if (!freqs.every((f) => f >= minF) || new Set(freqs).size !== k) continue;
    const order = rng.shuffle(Array.from({ length: k }, (_, i) => i));
    const v: V = { level, name, ctx, N, freqs, ask: [order[0], order[1]], N2: 0, freqs2: [], tier };
    if (tier === 'KS3') {
      if (level === 'core') {
        // (b) "how many more chose B than C": B must be the bigger.
        const [b, c] = freqs[order[1]] > freqs[order[2]] ? [order[1], order[2]] : [order[2], order[1]];
        return { ...v, ask: [order[0], b], third: c };
      }
      if (level === 'stretch') {
        const [a, b] = freqs[order[0]] > freqs[order[1]] ? [order[0], order[1]] : [order[1], order[0]];
        return { ...v, ask: [a, b] };
      }
      return v;
    }
    if (level === 'foundational') {
      // x, 2x + d0 and x + d1 for three sectors; the last one is a number.
      if (k !== 4) continue;
      const a = order.map((i) => deg(freqs[i], N));
      const d0 = a[1] - 2 * a[0];
      const d1 = a[2] - a[0];
      if (Math.abs(d0) > 60 || d1 === 0 || Math.abs(d1) > 60 || a[0] < 20) continue;
      return { ...v, freqs, ask: [order[0], order[1]], third: order[2], d: [d0, d1] };
    }
    if (level === 'core') {
      // Two sectors (ask) in a ratio p : q, and the count for a third sector.
      const [i, j] = [order[0], order[1]];
      const g = gcdInt(freqs[i], freqs[j]);
      if (freqs[i] / g + freqs[j] / g > 11 || g === 1) continue;
      return { ...v, ask: [i, j], third: order[2] };
    }
    // Stretch: a second year group; the combined angle is a whole number of degrees.
    const N2 = rng.pick([60, 90, 120, 180].filter((x) => x !== N));
    const freqs2 = makeFreqs(rng, N2, k);
    if (!freqs2.every((f) => f >= Math.ceil(20 / (360 / N2)))) continue;
    const i = order[0];
    const both = Q.of((freqs[i] + freqs2[i]) * 360, N + N2);
    if (!both.isInt() || deg(freqs[i], N) === deg(freqs2[i], N2)) continue;
    return { ...v, N2, freqs2 };
  }
  reject('no pie chart');
}

const pieOf = (cats: readonly string[], freqs: number[], N: number, show: (j: number) => boolean, title?: string) =>
  diagram({ type: 'pie', ...(title ? { title } : {}), sectors: cats.map((c, j) => ({ label: c, angle: deg(freqs[j], N), showAngle: show(j) })), notAccurate: true });

function hAngles(v: V): string[] {
  const [i0, i1] = v.ask;
  const [d0, d1] = v.d!;
  return v.freqs.map((f, j) => (j === i0 ? '$x$' : j === i1 ? `$2x${signed(d0)}$` : j === v.third ? `$x${signed(d1)}$` : `${deg(f, v.N)}`).replace(/−/g, '-'));
}

function renderOther(v: V) {
  const cats = v.ctx.cats.slice(0, v.freqs.length);
  const who = v.ctx.who;
  const one = who === 'students' ? 'student' : 'person';
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      return {
        stem: [text(`${v.N} ${who} were asked ${v.ctx.q}.`), text('The table shows information about their answers.'), table({ header: ['', 'Frequency', 'Angle'], rows: cats.map((c, i) => [c, `${v.freqs[i]}`, '']) })],
        parts: [part('a', 1, text(`${v.name} is going to draw a pie chart.`), text(`Work out the angle that represents one ${one}.`)), part('b', 2, text('Complete the table to show the angle of each sector.'))],
      };
    }
    const pie = pieOf(cats, v.freqs, v.N, () => true);
    if (v.level === 'core') {
      return {
        stem: [text(`${v.N} ${who} were asked ${v.ctx.q}.`), text('The pie chart shows information about their answers.'), pie],
        parts: [
          part('a', 2, text(`Work out how many of the ${who} ${v.ctx.noun(cats[v.ask[0]])}.`)),
          part('b', 2, text(`How many more ${who} ${v.ctx.noun(cats[v.ask[1]])} than ${v.ctx.noun(cats[v.third!])}?`)),
        ],
      };
    }
    const [a, b] = v.ask;
    return {
      stem: [text(`Some ${who} were asked ${v.ctx.q}.`), text('The pie chart shows information about their answers.'), pie, text(`${v.freqs[a] - v.freqs[b]} more ${who} ${v.ctx.noun(cats[a])} than ${v.ctx.noun(cats[b])}.`)],
      parts: [single(3, text(`Work out how many ${who} were asked altogether.`))],
    };
  }
  if (v.level === 'foundational') {
    return {
      stem: [
        text(`${v.N} ${who} were asked ${v.ctx.q}.`),
        text('The pie chart shows information about their answers.'),
        pieOf(cats, v.freqs, v.N, () => false),
        text('The table shows the size of each angle in the pie chart, in degrees.'),
        table({ header: ['', 'Angle'], rows: cats.map((c, j) => [c, hAngles(v)[j]]) }),
      ],
      parts: [single(4, text(`Work out how many of the ${who} ${v.ctx.noun(cats[v.ask[1]])}.`))],
    };
  }
  if (v.level === 'core') {
    const [i, j] = v.ask;
    const g = gcdInt(v.freqs[i], v.freqs[j]);
    return {
      stem: [
        text(`Some ${who} were asked ${v.ctx.q}.`),
        text('The pie chart shows information about their answers.'),
        pieOf(cats, v.freqs, v.N, (x) => x !== i && x !== j),
        text(`The ratio of the number of ${who} who ${v.ctx.noun(cats[i])} to the number who ${v.ctx.noun(cats[j])} is ${v.freqs[i] / g} : ${v.freqs[j] / g}`),
        text(`${v.freqs[v.third!]} of the ${who} ${v.ctx.noun(cats[v.third!])}.`),
      ],
      parts: [single(4, text(`Work out how many of the ${who} ${v.ctx.noun(cats[i])}.`))],
    };
  }
  const i = v.ask[0];
  return {
    stem: [
      text(`All the students in Year 7 and in Year 11 were asked ${v.ctx.q}.`),
      text('The pie charts show information about their answers.'),
      pieOf(cats, v.freqs, v.N, (j) => j === i, 'Year 7'),
      pieOf(cats, v.freqs2, v.N2, (j) => j === i, 'Year 11'),
      text(`There are ${v.N} students in Year 7 and ${v.N2} students in Year 11.`),
      text(`${v.name} is going to draw one pie chart for all the students in Year 7 and Year 11 together.`),
    ],
    parts: [single(4, text(`Work out the angle of the sector for ‘${cats[i]}’ in ${v.name}’s pie chart.`))],
  };
}

const combined = (v: V) => ((v.freqs[v.ask[0]] + v.freqs2[v.ask[0]]) * 360) / (v.N + v.N2);

function answerOther(v: V) {
  const cats = v.ctx.cats.slice(0, v.freqs.length);
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return [{ text: `${360 / v.N}°` }, { text: cats.map((c, i) => `${c} ${deg(v.freqs[i], v.N)}°`).join(', ') }];
    if (v.level === 'core') return [{ text: int(v.freqs[v.ask[0]]) }, { text: int(v.freqs[v.ask[1]] - v.freqs[v.third!]) }];
    return [{ text: int(v.N) }];
  }
  if (v.level === 'foundational') return [{ text: int(v.freqs[v.ask[1]]) }];
  if (v.level === 'core') return [{ text: int(v.freqs[v.ask[0]]) }];
  return [{ text: `${combined(v)}°` }];
}

function schemeOther(v: V) {
  const cats = v.ctx.cats.slice(0, v.freqs.length);
  const who = v.ctx.who;
  const u = 360 / v.N;
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      return [
        [step('B1', `360 ${DIV} ${v.N} = ${u}°`, `The whole circle is 360°, shared between ${v.N} ${who}.`)],
        [step('M1', `e.g. ${cats[0]}: ${v.freqs[0]} ${TIMES} ${u} = ${deg(v.freqs[0], v.N)}°`, 'Multiply each frequency by the angle for one person.'), step('A1', cats.map((c, i) => `${c} ${deg(v.freqs[i], v.N)}°`).join(', '), `Check: ${cats.map((_, i) => deg(v.freqs[i], v.N)).join(' + ')} = 360°.`)],
      ];
    }
    if (v.level === 'core') {
      const [a, b] = v.ask;
      const c = v.third!;
      return [
        [step('M1', `360 ${DIV} ${v.N} = ${u}° for each person; ${deg(v.freqs[a], v.N)} ${DIV} ${u}`, 'Work out the angle for one person, then see how many of those fit in the sector.'), step('A1', int(v.freqs[a]), 'Check: it should be the same fraction of the total as the angle is of 360°.')],
        [step('M1', `${deg(v.freqs[b], v.N)} ${MINUS} ${deg(v.freqs[c], v.N)} = ${deg(v.freqs[b] - v.freqs[c], v.N)}°, and ${deg(v.freqs[b] - v.freqs[c], v.N)} ${DIV} ${u}`, 'Find the difference in the angles, then turn it into people.'), step('A1', int(v.freqs[b] - v.freqs[c]), 'Or work out both numbers and subtract.')],
      ];
    }
    const [a, b] = v.ask;
    const diff = v.freqs[a] - v.freqs[b];
    return [
      [
        step('P1', `${deg(v.freqs[a], v.N)} ${MINUS} ${deg(v.freqs[b], v.N)} = ${deg(diff, v.N)}°`, 'The difference between the two angles represents the extra people.'),
        step('P1', `${deg(diff, v.N)} ${DIV} ${diff} = ${u}° for each person`, `${deg(diff, v.N)}° stands for ${diff} people.`),
        step('A1', `360 ${DIV} ${u} = ${v.N}`, 'The whole circle stands for everyone.'),
      ],
    ];
  }
  if (v.level === 'foundational') {
    const [i0, i1] = v.ask;
    const [d0, d1] = v.d!;
    const x = deg(v.freqs[i0], v.N);
    const rest = v.freqs.map((f, j) => (j === i0 || j === i1 || j === v.third ? 0 : deg(f, v.N)))[v.freqs.findIndex((_, j) => j !== i0 && j !== i1 && j !== v.third)];
    const K = d0 + d1 + rest;
    const a1 = deg(v.freqs[i1], v.N);
    return [
      [
        step('P1', `$x + 2x${signed(d0)} + x${signed(d1)} + ${rest} = 360$`.replace(/−/g, '-'), 'The angles in a pie chart add up to 360°.'),
        step('P1', `$4x${signed(K)} = 360$`.replace(/−/g, '-') + `, so $x$ = ${360 - K} ${DIV} 4 = ${x}`, 'Collect the x terms and the numbers, then solve.'),
        step('P1', `${cats[i1]}: 2 ${TIMES} ${x}${signed(d0)} = ${a1}°`, 'Substitute x back into the expression for this angle.'),
        step('A1', `${a1} ${DIV} (360 ${DIV} ${v.N}) = ${a1} ${DIV} ${u} = ${v.freqs[i1]}`, `Each ${who === 'students' ? 'student' : 'person'} is ${u}°.`),
      ],
    ];
  }
  if (v.level === 'core') {
    const [i, j] = v.ask;
    const g = gcdInt(v.freqs[i], v.freqs[j]);
    const [p, q] = [v.freqs[i] / g, v.freqs[j] / g];
    const s = deg(v.freqs[i] + v.freqs[j], v.N);
    const shown = v.freqs.map((f, x) => (x === i || x === j ? 0 : deg(f, v.N))).filter((a) => a > 0);
    const c = v.third!;
    const ac = deg(v.freqs[c], v.N);
    return [
      [
        step('P1', `360 ${MINUS} ${shown.join(` ${MINUS} `)} = ${s}°`, `${cats[i]} and ${cats[j]} share what is left of the 360°.`),
        step('P1', `${s} ${DIV} ${p + q} = ${s / (p + q)}, ${s / (p + q)} ${TIMES} ${p} = ${deg(v.freqs[i], v.N)}°`, `Share ${s}° in the ratio ${p} : ${q}.`),
        step('P1', `${ac}° is ${v.freqs[c]} ${who}, so each one is ${ac} ${DIV} ${v.freqs[c]} = ${u}°`, 'Use the sector with a known number to find the angle for one person.'),
        step('A1', `${deg(v.freqs[i], v.N)} ${DIV} ${u} = ${v.freqs[i]}`, 'Turn the angle into a number of people.'),
      ],
    ];
  }
  const i = v.ask[0];
  const [a1, a2] = [deg(v.freqs[i], v.N), deg(v.freqs2[i], v.N2)];
  const f = v.freqs[i] + v.freqs2[i];
  const T = v.N + v.N2;
  const fr = Q.of(f, T);
  return [
    [
      step('P1', `Year 7: ${a1} ${DIV} ${360 / v.N} = ${v.freqs[i]}`, `In Year 7 each student is 360 ÷ ${v.N} = ${360 / v.N}°.`),
      step('P1', `Year 11: ${a2} ${DIV} ${360 / v.N2} = ${v.freqs2[i]}`, `In Year 11 each student is 360 ÷ ${v.N2} = ${360 / v.N2}°.`),
      step('P1', `${v.freqs[i]} + ${v.freqs2[i]} = ${f} out of ${v.N} + ${v.N2} = ${T}: $\\frac{${f}}{${T}}${fr.n === BigInt(f) ? '' : ` = ${frac(fr).replace(/\$/g, '')}`}$`, 'Combine the numbers of students, not the angles.'),
      step('A1', `$${frac(fr).replace(/\$/g, '')} \\times 360 = ${combined(v)}$°`, 'The fraction of all the students, as a fraction of 360°.'),
    ],
  ];
}

function checkOther(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  const angles = v.freqs.map((f) => Q.of(f * 360, v.N));
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      // Each angle is the same fraction of 360° as the frequency is of the total.
      const got = (answers[1].text.match(/(\d+)°/g) ?? []).map((x) => Number(x.replace('°', '')));
      if (got.length !== v.freqs.length || got.reduce((a, b) => a + b, 0) !== 360 || got.some((a, i) => a * v.N !== 360 * v.freqs[i])) p.push('angles');
      if (Number(answers[0].text.replace('°', '')) * v.N !== 360) p.push('one person');
      return p;
    }
    if (v.level === 'core') {
      const want = angles[v.ask[0]].div(360).mul(v.N);
      if (!want.eq(Number(answers[0].text))) p.push('count');
      if (!angles[v.ask[1]].sub(angles[v.third!]).div(360).mul(v.N).eq(Number(answers[1].text))) p.push('difference');
      return p;
    }
    // k people ↔ the difference in angle, so the total is 360 × k ÷ difference.
    const k = v.freqs[v.ask[0]] - v.freqs[v.ask[1]];
    if (!Q.of(360 * k).div(angles[v.ask[0]].sub(angles[v.ask[1]])).eq(Number(answers[0].text.replace(/\s/g, '')))) p.push('total');
    return p;
  }
  if (v.level === 'foundational') {
    // Search x from the table of angles, then read the sector.
    const [d0, d1] = v.d!;
    const restIdx = v.freqs.findIndex((_, j) => j !== v.ask[0] && j !== v.ask[1] && j !== v.third);
    const xs: number[] = [];
    for (let x = 1; x < 360; x++) if (x + 2 * x + d0 + x + d1 + angles[restIdx].toNumber() === 360) xs.push(x);
    if (xs.length !== 1) return ['x'];
    if (!Q.of(2 * xs[0] + d0, 360).mul(v.N).eq(Number(answers[0].text))) p.push('count');
    return p;
  }
  if (v.level === 'core') {
    // Angles: what is left, split p : q; people: scale by the known sector.
    const [i, j] = v.ask;
    const left = Q.of(360).sub(angles.reduce((s, a, x) => (x === i || x === j ? s : s.add(a)), Q.of(0)));
    const g = gcdInt(v.freqs[i], v.freqs[j]);
    const ai = left.mul(v.freqs[i] / g).div(v.freqs[i] / g + v.freqs[j] / g);
    const people = ai.mul(v.freqs[v.third!]).div(angles[v.third!]);
    if (!people.eq(Number(answers[0].text))) p.push('count');
    return p;
  }
  const i = v.ask[0];
  const y7 = angles[i].div(360).mul(v.N);
  const y11 = Q.of(v.freqs2[i] * 360, v.N2).div(360).mul(v.N2);
  if (!y7.add(y11).div(v.N + v.N2).mul(360).eq(Number(answers[0].text.replace('°', '')))) p.push('combined angle');
  return p;
}
