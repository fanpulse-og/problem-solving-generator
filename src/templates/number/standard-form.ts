import { defineTemplate, type Tier } from '../../engine/types';
import { lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { approx, dec, ensure, int, Reject, stdForm, stdParts } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';
import type { Rng } from '../../engine/rng';

/**
 * Modelled on Set 23 1H Q8 (work out (a × 10^p) × (b × 10^q) in standard
 * form), Set 22 2F Q24 (red blood cells in an adult) and Set 24 2H Q9 (hard
 * drive capacity in terabytes against file sizes). Every value is an exact
 * rational, so the standard form shown is never a floating-point artefact.
 *
 * The Higher path is the original one (modelled on Higher papers). Foundation
 * has its own questions: converting to and from standard form and ordering,
 * a difference of two values with different powers of 10, and a rate per
 * second scaled up to hours or days.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  calc: boolean;
  ctx: number;
  a: Q; // mantissas (1 ≤ a < 10)
  b: Q;
  p: number; // powers
  q: number;
  claim: number; // stretch photos: the number claimed
  list: { m: Q; e: number; sf: boolean }[]; // F foundational: numbers to order (sf: shown in standard form)
  hours: number; // F stretch: time in hours
}

const SF = (m: Q, e: number) => `${dec(m)} \\times 10^{${e}}`;
const pow10 = (e: number) => (e >= 0 ? Q.of(10n ** BigInt(e)) : Q.of(1n, 10n ** BigInt(-e)));
const val = (m: Q, e: number) => m.mul(pow10(e));
const tenths = (lo: number, hi: number, rng: { int(a: number, b: number): number }) => Q.of(rng.int(lo * 10, hi * 10), 10);

// Core contexts: the answer is a × b or a ÷ b of the two given values.
const CORE = [
  {
    op: 'mul' as const,
    stem: (a: string, b: string) => [`There are about $${a}$ red blood cells in 1 mm³ of blood.`, `An adult has about $${b}$ mm³ of blood.`],
    ask: 'Work out an estimate for the number of red blood cells in the body of an adult.',
    note: 'Number of cells = cells in 1 mm³ × number of mm³.',
    range: { a: [4, 6], p: [6, 6], b: [4, 6], q: [6, 6] },
  },
  {
    op: 'mul' as const,
    stem: (a: string, b: string) => [`Light travels $${a}$ km in one second.`, `Light from a star takes $${b}$ seconds to reach the Earth.`],
    ask: 'Work out the distance, in km, from the star to the Earth.',
    note: 'Distance = speed × time.',
    range: { a: [3, 3], p: [5, 5], b: [1, 9], q: [8, 10] },
  },
  {
    op: 'div' as const,
    stem: (a: string, b: string) => [`The total mass of a sample of bacteria is $${a}$ grams.`, `The mass of one bacterium is $${b}$ grams.`],
    ask: 'Work out the number of bacteria in the sample.',
    note: 'Number = total mass ÷ mass of one.',
    range: { a: [1, 9], p: [-6, -4], b: [1, 9], q: [-13, -11] },
  },
];

export default defineTemplate<V>({
  id: 'num-standard-form',
  title: 'Standard form in context',
  strand: 'Number',
  subtopic: 'Standard form',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { stretch: 'measures' },
  calculator: 'either',

  generate({ rng, level, calc, tier }) {
    const [name] = names(rng, 1);
    const isCalc = calc === 'calc';
    const base: V = { level, tier, name, calc: isCalc, ctx: 0, a: Q.of(1), b: Q.of(1), p: 0, q: 0, claim: 0, list: [], hours: 0 };
    if (tier === 'F') return retry(() => foundation(rng, base));
    if (level === 'foundational') {
      // A × B and A + B, with powers close enough to add by hand.
      const a = tenths(1.1, 9.9, rng);
      const b = isCalc ? tenths(1.1, 9.9, rng) : Q.of(rng.int(2, 9));
      const p = tier === 'H' ? rng.int(-4, 8) : rng.int(3, 8);
      const q = p - rng.int(1, 2);
      ensure(p !== 0 && q !== 0 && q !== 1 && p !== 1, 'powers worth writing');
      ensure(!a.isInt(), 'a has a decimal part');
      return { ...base, a, b, p, q };
    }
    if (level === 'core') {
      const ctx = rng.int(0, CORE.length - 1);
      const c = CORE[ctx];
      const r = c.range;
      const p = rng.int(r.p[0], r.p[1]);
      const q = rng.int(r.q[0], r.q[1]);
      if (c.op === 'mul') {
        const a = r.a[0] === r.a[1] ? Q.of(r.a[0]) : isCalc ? tenths(r.a[0], r.a[1], rng) : Q.of(rng.pick([40, 45, 50, 55]), 10);
        const b = isCalc ? tenths(r.b[0], r.b[1], rng) : Q.of(rng.int(r.b[0] * 2, r.b[1] * 2), 2);
        ensure(b.cmp(1) >= 0 && b.lt(10), 'b in standard form');
        return { ...base, ctx, a, b, p, q };
      }
      // Division: build the count first so the answer is exact.
      const b = isCalc ? tenths(1.1, 9.9, rng) : rng.pick([Q.of(2), Q.of(4), Q.of(5), Q.of(8), Q.of(15, 10), Q.of(25, 10)]);
      ensure(b.cmp(1) >= 0 && b.lt(10), 'b in standard form');
      const count = isCalc ? tenths(1.1, 9.9, rng) : Q.of(rng.int(2, 9));
      const { m, e } = stdParts(count.mul(b));
      return { ...base, ctx, a: m, b, p: e + q + rng.int(6, 8), q };
    }
    // Stretch: hard drive (decide) or grains of sand (unit conversion).
    const ctx = rng.int(0, 1);
    if (ctx === 0) {
      const tb = isCalc ? tenths(1, 8, rng) : Q.of(rng.pick([1, 2, 4, 5, 8]));
      const mb = isCalc ? tenths(2, 9.5, rng) : rng.pick([Q.of(2), Q.of(4), Q.of(5), Q.of(8), Q.of(25, 10), Q.of(125, 100)]);
      ensure(mb.cmp(1) >= 0 && mb.lt(10) && tb.cmp(1) >= 0, 'standard-form sizes');
      ensure(!tb.eq(1), 'plural terabytes');
      const photos = tb.mul(pow10(6)).div(mb).floor();
      // The claim is a round number within 15% of the truth, on either side.
      const claim = Number(photos) * rng.pick([0.88, 0.92, 1.06, 1.12]);
      const round = 10 ** (Math.floor(Math.log10(claim)) - 1);
      const c = Math.round(claim / round) * round;
      ensure(c !== Number(photos), 'claim differs from the truth');
      return { ...base, ctx, a: tb, b: mb, p: 12, q: 6, claim: c };
    }
    const w = isCalc ? tenths(1, 25, rng) : Q.of(rng.pick([2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25]));
    const m = isCalc ? Q.of(rng.int(11, 99), 10) : rng.pick([Q.of(2), Q.of(4), Q.of(5), Q.of(8), Q.of(25, 10), Q.of(16, 10), Q.of(125, 100)]);
    ensure(m.cmp(1) >= 0 && m.lt(10), 'grain mass in standard form');
    return { ...base, ctx, a: w, b: m, p: 0, q: rng.pick([-3, -4]) };
  },

  validate(v) {
    const p: string[] = [];
    if (v.a.isPositive() !== true || v.b.isPositive() !== true) p.push('positive');
    return p;
  },

  render(v) {
    if (v.tier === 'F') return renderF(v);
    if (v.level === 'foundational') {
      return {
        stem: lines(`$A = ${SF(v.a, v.p)}$`, `$B = ${SF(v.b, v.q)}$`),
        parts: [
          part('a', 2, text('Work out $A \\times B$'), text('Give your answer in standard form.')),
          part('b', 2, text('Work out $A + B$'), text('Give your answer in standard form.')),
        ],
      };
    }
    if (v.level === 'core') {
      const c = CORE[v.ctx];
      return { stem: lines(...c.stem(SF(v.a, v.p), SF(v.b, v.q))), parts: [single(3, text(c.ask), text('Give your answer in standard form.'))] };
    }
    if (v.ctx === 0) {
      return {
        stem: lines(`${v.name} has a hard drive that can store ${dec(v.a)} terabytes of data.`, '1 terabyte = $10^{12}$ bytes', `Each photo that ${v.name} takes needs $${SF(v.b, 6)}$ bytes of storage.`, `${v.name} says, “I can store more than ${int(v.claim)} photos on my hard drive.”`),
        parts: [single(4, text(`Is ${v.name} right?`), text('You must show how you get your answer.'))],
      };
    }
    return {
      stem: lines(`A bag of sand has a mass of ${dec(v.a)} kg.`, `The mass of one grain of sand is $${SF(v.b, v.q)}$ grams.`),
      parts: [single(4, text('Work out an estimate for the number of grains of sand in the bag.'), text(v.calc ? 'Give your answer in standard form correct to 3 significant figures.' : 'Give your answer in standard form.'))],
    };
  },

  answer(v) {
    if (v.tier === 'F') return answerF(v);
    const A = val(v.a, v.p);
    const B = val(v.b, v.q);
    if (v.level === 'foundational') return [{ text: stdForm(A.mul(B)) }, { text: stdForm(A.add(B)) }];
    if (v.level === 'core') return [{ text: stdForm(CORE[v.ctx].op === 'mul' ? A.mul(B) : A.div(B)) }];
    if (v.ctx === 0) {
      const photos = photosOf(v);
      return [{ text: `${photos > v.claim ? 'Yes' : 'No'}: the hard drive can store ${int(photos)} photos, which is ${photos > v.claim ? 'more' : 'fewer'} than ${int(v.claim)}` }];
    }
    return [{ text: stdForm(grains(v), v.calc ? 3 : undefined) }];
  },

  markScheme(v) {
    if (v.tier === 'F') return schemeF(v);
    const A = val(v.a, v.p);
    const B = val(v.b, v.q);
    if (v.level === 'foundational') {
      const big = v.a.mul(pow10(v.p - v.q));
      return [
        [step('M1', `(${dec(v.a)} ${TIMES} ${dec(v.b)}) ${TIMES} $10^{${v.p} + ${paren(v.q)}}$ = ${dec(v.a.mul(v.b))} ${TIMES} $10^{${v.p + v.q}}$`, 'Multiply the numbers, add the powers.'), step('A1', stdForm(A.mul(B)), v.a.mul(v.b).cmp(10) >= 0 ? `${dec(v.a.mul(v.b))} is not between 1 and 10, so adjust the power.` : 'The first number must be between 1 and 10.')],
        [step('M1', `$${SF(v.a, v.p)} = ${dec(big)} \\times 10^{${v.q}}$`, 'Write both with the same power of 10 (or write both as ordinary numbers).'), step('A1', `(${dec(big)} + ${dec(v.b)}) ${TIMES} $10^{${v.q}}$ = ${stdForm(A.add(B))}`, 'Add, then check it is in standard form.')],
      ];
    }
    if (v.level === 'core') {
      const mul = CORE[v.ctx].op === 'mul';
      const raw = mul ? v.a.mul(v.b) : v.a.div(v.b);
      const e = mul ? v.p + v.q : v.p - v.q;
      return [
        [
          step('M1', mul ? `${dec(v.a)} ${TIMES} ${dec(v.b)} = ${dec(raw)}` : `${dec(v.a)} ${DIV} ${dec(v.b)} = ${dec(raw)}`, CORE[v.ctx].note),
          step('M1', mul ? `$10^{${v.p}} \\times 10^{${v.q}} = 10^{${e}}$` : `$10^{${v.p}} \\div 10^{${paren(v.q)}} = 10^{${e}}$`, mul ? 'Add the powers.' : 'Subtract the powers: take care with the negatives.'),
          step('A1', stdForm(mul ? A.mul(B) : A.div(B)), 'Make sure the first number is between 1 and 10.'),
        ],
      ];
    }
    if (v.ctx === 0) {
      const photos = photosOf(v);
      const exact = val(v.a, 12).div(val(v.b, 6));
      return [
        [
          step('P1', `${dec(v.a)} terabytes = ${dec(v.a)} ${TIMES} $10^{12}$ bytes`, 'Change terabytes into bytes first.'),
          step('P1', `$${dec(v.a)} \\times 10^{12} \\div (${SF(v.b, 6)})$`, 'Number of photos = total storage ÷ storage for one photo.'),
          step('A1', exact.isInt() ? `= ${int(photos)}` : `= ${approx(exact)} so ${int(photos)} whole photos`, 'Only whole photos can be stored.'),
          step('C1', `${photos > v.claim ? 'Yes' : 'No'}, ${int(photos)} ${photos > v.claim ? '>' : '<'} ${int(v.claim)}`, 'Compare with the number in the question and say who is right.'),
        ],
      ];
    }
    const g = grains(v);
    return [
      [
        step('P1', `${dec(v.a)} kg = ${dec(v.a.mul(1000))} g`, 'Get the units the same: 1 kg = 1000 g.'),
        step('P1', `$${dec(v.a.mul(1000))} \\div (${SF(v.b, v.q)})$`, 'Number of grains = total mass ÷ mass of one grain.'),
        step('P1', `= ${g.terminatesWithin(4) ? dec(g) : approx(g)}`, v.calc ? 'Use your calculator’s standard form key (×10ˣ).' : 'Divide the numbers and subtract the powers.'),
        step('A1', stdForm(g, v.calc ? 3 : undefined), v.calc ? '3 significant figures, in standard form.' : 'Write it in standard form.'),
      ],
    ];
  },

  check(v, answers) {
    if (v.tier === 'F') return checkF(v, answers);
    const p: string[] = [];
    // Recompute as ordinary numbers and read the value back out of the answer text.
    const asNum = (m: Q, e: number) => (e >= 0 ? m.mul(Q.of(10n ** BigInt(e))) : m.div(Q.of(10n ** BigInt(-e))));
    const A = asNum(v.a, v.p);
    const B = asNum(v.b, v.q);
    const shown = (s: string) => {
      const mm = /\$([\d.]+) \\times 10\^\{(-?\d+)\}\$/.exec(s);
      return mm ? asNum(Q.of(mm[1]), Number(mm[2])) : null;
    };
    if (v.level === 'foundational') {
      if (!shown(answers[0].text)?.eq(A.mul(B)) || !shown(answers[1].text)?.eq(A.add(B))) p.push('product/sum');
    } else if (v.level === 'core') {
      const want = CORE[v.ctx].op === 'mul' ? A.mul(B) : A.div(B);
      if (!shown(answers[0].text)?.eq(want)) p.push('core value');
    } else if (v.ctx === 0) {
      // Count photos by whole multiples.
      const total = asNum(v.a, 12);
      const each = asNum(v.b, 6);
      const n = total.div(each).floor();
      if (each.mul(Q.of(n)).gt(total) || each.mul(Q.of(n + 1n)).cmp(total) <= 0) p.push('floor');
      if (!answers[0].text.startsWith(Number(n) > v.claim ? 'Yes' : 'No')) p.push('decision');
    } else {
      const g = asNum(v.a, 3).div(asNum(v.b, v.q));
      const s = shown(answers[0].text);
      if (!s) p.push('format');
      else if (v.calc ? s.sub(g).toNumber() ** 2 > (g.toNumber() * 0.005) ** 2 : !s.eq(g)) p.push('grains');
    }
    for (const a of answers) {
      const mm = /\$([\d.]+) \\times/.exec(a.text);
      if (mm && (Number(mm[1]) < 1 || Number(mm[1]) >= 10)) p.push('mantissa not in [1, 10)');
    }
    return p;
  },

  key: (v) => `${v.tier === 'F' ? `F|${v.list.map((x) => `${x.m}e${x.e}`)}|${v.hours}` : ''}|${v.ctx}|${v.a}|${v.b}|${v.p}|${v.q}|${v.claim}`,
});

const paren = (n: number) => (n < 0 ? `(${n})` : `${n}`);
const photosOf = (v: V) => Number(val(v.a, 12).div(val(v.b, 6)).floor());
const grains = (v: V) => v.a.mul(1000).div(val(v.b, v.q));

/** Retry a generator on the same random stream until it gives a valid question. */
function retry<T>(f: () => T): T {
  for (let i = 0; ; i++) {
    try {
      return f();
    } catch (e) {
      if (!(e instanceof Reject) || i >= 300) throw e;
    }
  }
}

// ---------------------------------------------------------------- Foundation

const F_CORE = [
  {
    stem: (a: string, b: string) => [`The population of Country A is $${a}$`, `The population of Country B is $${b}$`],
    ask: 'Work out the difference between the population of Country A and the population of Country B.',
  },
  {
    stem: (a: string, b: string) => [`Last year, a website had $${b}$ visits.`, `This year, the website had $${a}$ visits.`],
    ask: 'Work out the increase in the number of visits.',
  },
  {
    stem: (a: string, b: string) => [`Star P is $${a}$ km from the Earth.`, `Star Q is $${b}$ km from the Earth.`],
    ask: 'How much further from the Earth is Star P than Star Q?',
  },
];
const F_CORE_POWERS = [
  [6, 8],
  [5, 7],
  [12, 14],
];
const ordinary = (m: Q, e: number) => dec(val(m, e));
const shownF = (x: { m: Q; e: number; sf: boolean }) => (x.sf ? `$${SF(x.m, x.e)}$` : ordinary(x.m, x.e));

function foundation(rng: Rng, base: V): V {
  const isCalc = base.calc;
  if (base.level === 'foundational') {
    // (a) to an ordinary number, (b) a small number into standard form, (c) put four numbers in order.
    const a = Q.of(rng.int(101, 999), 100);
    const p = rng.int(3, 6);
    const b = Q.of(rng.int(11, 99), 10);
    const q = -rng.int(3, 5);
    const e = rng.int(3, 5);
    const ms = rng.sample([12, 15, 18, 21, 24, 27, 33, 36, 42, 48, 54, 63, 72, 81, 96], 4);
    // Mix the powers so the order is not just the order of the first digits; two are shown as ordinary numbers.
    const offsets = rng.shuffle([0, 1, 0, -1]);
    const list = ms.map((m, i) => ({ m: Q.of(m, 10), e: e + offsets[i], sf: i % 2 === 0 }));
    const vals = list.map((x) => val(x.m, x.e));
    ensure(new Set(vals.map(String)).size === 4, 'four different numbers');
    // The order by mantissa alone must be wrong, so the powers matter.
    const byM = [...list].sort((x, y) => x.m.cmp(y.m)).map((x) => `${x.m}e${x.e}`);
    const byV = [...list].sort((x, y) => val(x.m, x.e).cmp(val(y.m, y.e))).map((x) => `${x.m}e${x.e}`);
    ensure(byM.join() !== byV.join(), 'the powers matter');
    return { ...base, a, p, b, q, list: rng.shuffle(list) };
  }
  if (base.level === 'core') {
    // A − B with different powers of 10.
    const ctx = rng.int(0, F_CORE.length - 1);
    const [lo, hi] = F_CORE_POWERS[ctx];
    const p = rng.int(lo, hi);
    const q = p - rng.int(1, 2);
    const a = isCalc ? Q.of(rng.int(101, 999), 100) : Q.of(rng.int(11, 99), 10);
    const b = isCalc ? Q.of(rng.int(101, 999), 100) : Q.of(rng.int(11, 99), 10);
    ensure(!a.isInt() && !b.isInt(), 'decimal mantissas');
    return { ...base, ctx, a, b, p, q };
  }
  // A rate per second, scaled up to hours (non-calculator) or days.
  const hours = isCalc ? rng.pick([5, 8, 12, 24, 48, 72]) : rng.pick([1, 2, 5, 10]);
  const a = isCalc ? Q.of(rng.int(11, 99), 10) : rng.pick([Q.of(2), Q.of(3), Q.of(4), Q.of(5), Q.of(25, 10), Q.of(15, 10), Q.of(12, 10)]);
  const p = rng.int(6, 11);
  return { ...base, ctx: rng.int(0, 1), a, p, hours };
}

const F_RATE = [
  { who: 'A computer', what: 'calculations', verb: 'carry out' },
  { who: 'A network cable', what: 'bits of data', verb: 'send' },
];

function renderF(v: V) {
  if (v.level === 'foundational') {
    return {
      stem: [],
      parts: [
        part('a', 1, text(`Write $${SF(v.a, v.p)}$ as an ordinary number.`)),
        part('b', 1, text(`Write ${ordinary(v.b, v.q)} in standard form.`)),
        part('c', 2, text('Write these numbers in order of size. Start with the smallest number.'), text(v.list.map(shownF).join('      '))),
      ],
    };
  }
  if (v.level === 'core') {
    const c = F_CORE[v.ctx];
    return { stem: lines(...c.stem(SF(v.a, v.p), SF(v.b, v.q))), parts: [single(3, text(c.ask), text('Give your answer in standard form.'))] };
  }
  const c = F_RATE[v.ctx];
  const time = v.hours % 24 === 0 ? `${v.hours / 24} ${v.hours === 24 ? 'day' : 'days'}` : `${v.hours} ${v.hours === 1 ? 'hour' : 'hours'}`;
  return {
    stem: lines(`${c.who} can ${c.verb} $${SF(v.a, v.p)}$ ${c.what} every second.`),
    parts: [single(4, text(`Work out how many ${c.what} it can ${c.verb} in ${time}.`), text(v.calc ? 'Give your answer in standard form correct to 3 significant figures.' : 'Give your answer in standard form.'))],
  };
}

const secondsF = (v: V) => v.hours * 3600;

function answerF(v: V) {
  if (v.level === 'foundational') {
    const order = [...v.list].sort((x, y) => val(x.m, x.e).cmp(val(y.m, y.e)));
    return [{ text: ordinary(v.a, v.p) }, { text: `$${SF(v.b, v.q)}$` }, { text: order.map(shownF).join(', ') }];
  }
  if (v.level === 'core') return [{ text: stdForm(val(v.a, v.p).sub(val(v.b, v.q))) }];
  return [{ text: stdForm(val(v.a, v.p).mul(secondsF(v)), v.calc ? 3 : undefined) }];
}

function schemeF(v: V) {
  if (v.level === 'foundational') {
    return [
      [step('B1', ordinary(v.a, v.p), `$10^{${v.p}}$ moves the digits ${v.p} places to the left (the number gets bigger).`)],
      [step('B1', `$${SF(v.b, v.q)}$`, `Move the digits until the first number is between 1 and 10. They moved ${-v.q} places, and the number is small, so the power is $${v.q}$.`)],
      [
        step('B1', v.list.map((x) => ordinary(x.m, x.e)).join(', '), 'Write them all as ordinary numbers (or all in standard form) so they can be compared.'),
        step('B1', [...v.list].sort((x, y) => val(x.m, x.e).cmp(val(y.m, y.e))).map(shownF).join(', '), 'Compare the powers of 10 first, then the first numbers. Write them as they were given.'),
      ],
    ];
  }
  if (v.level === 'core') {
    const big = v.a.mul(pow10(v.p - v.q));
    const diff = big.sub(v.b);
    return [
      [
        step('M1', `$${SF(v.a, v.p)} = ${dec(big)} \\times 10^{${v.q}}$`, `Write both with the same power of 10 (or write both as ordinary numbers): ${ordinary(v.a, v.p)} and ${ordinary(v.b, v.q)}.`),
        step('M1', `(${dec(big)} ${MINUS} ${dec(v.b)}) ${TIMES} $10^{${v.q}}$ = ${dec(diff)} ${TIMES} $10^{${v.q}}$`, 'Now subtract.'),
        step('A1', stdForm(val(diff, v.q)), diff.cmp(10) >= 0 ? `${dec(diff)} is not between 1 and 10, so adjust the power.` : 'Check the first number is between 1 and 10.'),
      ],
    ];
  }
  const secs = secondsF(v);
  const raw = v.a.mul(secs);
  const ans = val(v.a, v.p).mul(secs);
  const per = v.hours % 24 === 0 ? `${v.hours / 24} ${TIMES} 24 ${TIMES} 60 ${TIMES} 60` : `${v.hours} ${TIMES} 60 ${TIMES} 60`;
  return [
    [
      step('P1', `${per} = ${int(secs)} seconds`, 'Change the time into seconds, to match the rate.'),
      step('P1', `$${SF(v.a, v.p)} \\times ${int(secs).replace(/ /g, '\\,')}$`, 'Total = amount each second × number of seconds.'),
      step('P1', `${dec(v.a)} ${TIMES} ${int(secs)} = ${dec(raw)}, so ${dec(raw)} ${TIMES} $10^{${v.p}}$`, 'Multiply the numbers; the power of 10 stays the same for now.'),
      step('A1', stdForm(ans, v.calc ? 3 : undefined), v.calc ? 'Standard form, correct to 3 significant figures.' : 'Write it in standard form: the first number must be between 1 and 10.'),
    ],
  ];
}

function checkF(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  // Read the values back out of the answer text and compare with ordinary-number arithmetic.
  const shown = (s: string) => {
    const mm = /\$([\d.]+) \\times 10\^\{(-?\d+)\}\$/.exec(s);
    return mm ? Q.of(mm[1]).mul(pow10(Number(mm[2]))) : Q.of(s.replace(/[\s ]/g, ''));
  };
  const big = (m: Q, e: number) => Q.of(BigInt(m.n) * 10n ** BigInt(Math.max(e, 0)), m.d * 10n ** BigInt(Math.max(-e, 0)));
  if (v.level === 'foundational') {
    if (!shown(answers[0].text).eq(big(v.a, v.p))) p.push('ordinary');
    if (!shown(answers[1].text).eq(big(v.b, v.q))) p.push('standard form');
    const got = answers[2].text.split(', ').map(shown);
    for (let i = 1; i < got.length; i++) if (!got[i - 1].lt(got[i])) p.push('order');
    if (got.length !== 4) p.push('four numbers');
  } else if (v.level === 'core') {
    if (!shown(answers[0].text).eq(big(v.a, v.p).sub(big(v.b, v.q)))) p.push('difference');
  } else {
    let total = Q.of(0);
    for (let h = 0; h < v.hours; h++) total = total.add(big(v.a, v.p).mul(3600));
    const got = shown(answers[0].text);
    if (v.calc ? Math.abs(got.toNumber() / total.toNumber() - 1) > 0.005 : !got.eq(total)) p.push('total');
  }
  for (const a of answers) {
    for (const mm of a.text.matchAll(/\$([\d.]+) \\times/g)) if (Number(mm[1]) < 1 || Number(mm[1]) >= 10) p.push('mantissa not in [1, 10)');
  }
  return p;
}
