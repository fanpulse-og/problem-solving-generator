import { defineTemplate, type MarkStep, type PartAnswer, type QuestionContent, type Tier } from '../../engine/types';
import { lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, money, roundDp } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';
import type { Rng } from '../../engine/rng';

/**
 * Modelled on June 2022 2F Q27 / 2H Q7 (27 euros for 18 litres in Spain against
 * £40.80 for 8 gallons in Wales; €1 = £0.85 and 4.5 litres = 1 gallon). The
 * examiner report says the commonest error was dividing by 0.85 instead of
 * multiplying, so the notes spell out which way each conversion goes.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  /** KS3 and Higher versions: rates in hundredths, money in whole pounds or cents (see ALT). */
  e: Record<string, number>;
  name: string;
  other: string;
  rate: Q; // foundational / stretch: euros per £1
  pounds: number; // foundational: £ to change; stretch: £ to change
  euroPrice: Q; // foundational: item price in euros
  poundPrice: Q; // foundational: item price in pounds
  item: string;
  // core
  eur: Q; // euros paid in Spain
  litres: number;
  gbp: Q; // pounds paid in the UK
  gallons: number;
  eurToGbp: Q; // €1 = £…
  // stretch
  rateB: Q;
  commission: number; // % at bureau A
  fee: number; // £ fee at bureau B
}

/** Euros: whole amounts without cents (€152), otherwise 2 dp. */
const eur = (q: Q) => `€${q.isInt() ? dec(q) : dec(q, 2)}`;

const ITEMS = ['pair of trainers', 'jacket', 'watch', 'pair of headphones', 'rucksack'];

export default defineTemplate<V>({
  id: 'ratio-exchange-rates',
  title: 'Exchange rates and unit conversions',
  strand: 'Ratio & Proportion',
  subtopic: 'Compound measures & best buys',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'decide',
  calculator: 'calc',

  generate({ rng, level, tier }) {
    if (tier !== 'F') {
      const [name, other] = names(rng, 2);
      return ALT[`${tier}.${level}`].gen(rng, { ...blank(level, tier), name, other, item: rng.pick(ITEMS) });
    }
    const [name, other] = names(rng, 2);
    const base: V = { level, tier, e: {}, name, other, rate: Q.of(0), pounds: 0, euroPrice: Q.of(0), poundPrice: Q.of(0), item: '', eur: Q.of(0), litres: 0, gbp: Q.of(0), gallons: 0, eurToGbp: Q.of(0), rateB: Q.of(0), commission: 0, fee: 0 };
    if (level === 'foundational') {
      const rate = Q.of(rng.int(108, 125), 100);
      const pounds = rng.step(150, 900, 50);
      const poundPrice = Q.of(rng.int(30, 160));
      // The euro price is within 3–15% of the pound price converted, either side.
      const conv = poundPrice.mul(rate).toNumber();
      const euroPrice = Q.of(Math.round(conv * rng.pick([0.85, 0.9, 0.95, 1.05, 1.1, 1.15])));
      ensure(Math.abs(euroPrice.toNumber() - conv) / conv >= 0.03, 'a clear difference');
      return { ...base, rate, pounds, euroPrice, poundPrice, item: rng.pick(ITEMS) };
    }
    if (level === 'core') {
      const eurToGbp = Q.of(rng.int(80, 92), 100);
      const litres = rng.int(10, 45);
      const gallons = rng.int(5, 12);
      const eurPerLitre = Q.of(rng.int(140, 190), 100);
      const gbpPerLitreSpain = eurPerLitre.mul(eurToGbp);
      const gbpPerLitreUK = Q.of(Math.round(gbpPerLitreSpain.toNumber() * rng.pick([0.9, 0.94, 1.06, 1.1]) * 100), 100);
      const eur = eurPerLitre.mul(litres);
      const gbp = Q.of(Math.round(gbpPerLitreUK.mul(gallons).mul(Q.of(9, 2)).toNumber() * 100), 100);
      ensure(eur.terminatesWithin(2) && gbp.terminatesWithin(2), 'prices in whole cents and pence');
      const ukPerLitre = gbp.div(Q.of(gallons * 9, 2));
      ensure(Math.abs(ukPerLitre.toNumber() / gbpPerLitreSpain.toNumber() - 1) >= 0.03, 'a clear difference');
      return { ...base, eur, litres, gbp, gallons, eurToGbp };
    }
    const pounds = rng.step(300, 1500, 100);
    const rate = Q.of(rng.int(110, 122), 100);
    const commission = rng.pick([1, 2, 3, 4]);
    const rateB = rate.add(Q.of(rng.int(1, 4), 100));
    const fee = rng.step(4, 15, 1);
    const a = euros(pounds * (1 - commission / 100), rate);
    const b = euros(pounds - fee, rateB);
    ensure(!a.eq(b) && Math.abs(a.sub(b).toNumber()) >= 1, 'a difference of at least €1');
    return { ...base, pounds, rate, rateB, commission, fee };
  },

  validate(v) {
    if (v.tier !== 'F') return Object.values(v.e).every((x) => x > 0) ? [] : ['positive values'];
    return v.level === 'stretch' && v.rateB.lt(v.rate) ? ['bureau B rate'] : [];
  },

  render(v) {
    if (v.tier !== 'F') return alt(v).render(v);
    if (v.level === 'foundational') {
      return {
        stem: [text(`The exchange rate is £1 = €${dec(v.rate, 2)}`)],
        parts: [
          part('a', 2, text(`${v.name} changes ${money(v.pounds * 100)} into euros.`), text('How many euros does she get?'.replace('she', v.name))),
          part('b', 3, text(`A ${v.item} costs ${eur(v.euroPrice)} in Paris.`), text(`The same ${v.item} costs ${money(v.poundPrice.mul(100).toInt())} in London.`), text('In which city is the ' + v.item + ' cheaper?'), text('You must show how you get your answer.')),
        ],
      };
    }
    if (v.level === 'core') {
      return {
        stem: lines(`In Spain, ${v.name} pays ${dec(v.eur, 2)} euros for ${v.litres} litres of petrol.`, `In Wales, ${v.other} pays ${money(v.gbp.mul(100).toInt(), true)} for ${v.gallons} gallons of the same type of petrol.`, `€1 = £${dec(v.eurToGbp, 2)}`, '4.5 litres = 1 gallon', `${v.name} thinks that petrol is cheaper in Spain than in Wales.`),
        parts: [single(4, text(`Is ${v.name} correct?`), text('You must show how you get your answer.'))],
      };
    }
    return {
      stem: lines(`${v.name} wants to change ${money(v.pounds * 100)} into euros.`, `Bureau A: £1 = €${dec(v.rate, 2)}, and charges ${v.commission}% commission on the pounds changed.`, `Bureau B: £1 = €${dec(v.rateB, 2)}, and charges a fixed fee of £${v.fee}, taken from the pounds before they are changed.`),
      parts: [single(4, text(`Which bureau gives ${v.name} more euros, and how many more?`), text('You must show all your working.'))],
    };
  },

  answer(v) {
    if (v.tier !== 'F') return alt(v).answer(v);
    if (v.level === 'foundational') {
      const conv = v.poundPrice.mul(v.rate);
      const paris = v.euroPrice.lt(conv);
      return [{ text: `€${dec(v.rate.mul(v.pounds), 2)}` }, { text: `${paris ? 'Paris' : 'London'} (${money(v.poundPrice.mul(100).toInt())} = €${dec(conv, 2)}${conv.terminatesWithin(2) ? '' : '…'})`.replace(/€(\d+\.\d{2})\d*…/, '€$1…') }];
    }
    if (v.level === 'core') {
      const spain = spainPerLitre(v);
      const wales = walesPerLitre(v);
      const yes = spain.lt(wales);
      return [{ text: `${yes ? 'Yes' : 'No'}: Spain £${roundDp(spain, 3)} per litre, Wales £${roundDp(wales, 3)} per litre` }];
    }
    const a = euros(v.pounds * (1 - v.commission / 100), v.rate);
    const b = euros(v.pounds - v.fee, v.rateB);
    return [{ text: `Bureau ${a.gt(b) ? 'A' : 'B'}, by €${dec(a.sub(b).toNumber() > 0 ? a.sub(b) : b.sub(a), 2)} (A: €${dec(a, 2)}, B: €${dec(b, 2)})` }];
  },

  markScheme(v) {
    if (v.tier !== 'F') return alt(v).scheme(v);
    if (v.level === 'foundational') {
      const conv = v.poundPrice.mul(v.rate);
      return [
        [step('M1', `${v.pounds} ${TIMES} ${dec(v.rate, 2)}`, 'Pounds to euros: multiply by the rate (you get more euros than pounds).'), step('A1', `€${dec(v.rate.mul(v.pounds), 2)}`, 'Money to 2 decimal places.')],
        [
          step('M1', `${dec(v.poundPrice)} ${TIMES} ${dec(v.rate, 2)} = €${roundDp(conv, 2)}`, 'Change one price so both are in the same currency.'),
          step('A1', `€${roundDp(conv, 2)} and ${eur(v.euroPrice)}`, 'Now the two prices can be compared.'),
          step('C1', v.euroPrice.lt(conv) ? 'Paris' : 'London', 'Give a conclusion that matches your numbers.'),
        ],
      ];
    }
    if (v.level === 'core') {
      const spain = spainPerLitre(v);
      const wales = walesPerLitre(v);
      return [
        [
          step('M1', `${dec(v.eur, 2)} ${TIMES} ${dec(v.eurToGbp, 2)} = £${roundDp(v.eur.mul(v.eurToGbp), 2)} for ${v.litres} litres`, `Euros to pounds: €1 is worth £${dec(v.eurToGbp, 2)}, so MULTIPLY by ${dec(v.eurToGbp, 2)}.`),
          step('M1', `${v.gallons} ${TIMES} 4.5 = ${dec(Q.of(v.gallons * 9, 2))} litres`, 'Gallons to litres, so both are in the same units.'),
          step('M1', `Spain: £${roundDp(spain, 3)} per litre; Wales: ${dec(v.gbp, 2)} ${DIV} ${dec(Q.of(v.gallons * 9, 2))} = £${roundDp(wales, 3)} per litre`, 'Cost of ONE litre in each country (or the cost of the same amount).'),
          step('C1', spain.lt(wales) ? 'Yes, petrol is cheaper in Spain' : 'No, petrol is cheaper in Wales', 'A conclusion with the values that support it.'),
        ],
      ];
    }
    const a = euros(v.pounds * (1 - v.commission / 100), v.rate);
    const b = euros(v.pounds - v.fee, v.rateB);
    const afterA = v.pounds * (1 - v.commission / 100);
    return [
      [
        step('P1', `A: ${v.commission}% of ${money(v.pounds * 100)} = ${money(v.pounds * v.commission)}, so ${dec(Q.of(afterA * 100, 100))} ${TIMES} ${dec(v.rate, 2)} = €${dec(a, 2)}`, 'Take off the commission first, then change the rest.'),
        step('P1', `B: ${v.pounds} − ${v.fee} = ${v.pounds - v.fee}, ${v.pounds - v.fee} ${TIMES} ${dec(v.rateB, 2)} = €${dec(b, 2)}`, 'Take off the fee, then change the rest at the better rate.'),
        step('P1', `€${dec(a.gt(b) ? a : b, 2)} − €${dec(a.gt(b) ? b : a, 2)}`, 'Find the difference.'),
        step('A1', `Bureau ${a.gt(b) ? 'A' : 'B'}, €${dec(a.gt(b) ? a.sub(b) : b.sub(a), 2)} more`, a.gt(b) ? 'Bureau B has the better rate, but its charge makes it the worse deal.' : 'Compare the euros actually received, after the charges.'),
      ],
    ];
  },

  check(v, answers) {
    if (v.tier !== 'F') return alt(v).check(v, answers);
    const p: string[] = [];
    if (v.level === 'foundational') {
      if (answers[0].text !== `€${dec(v.rate.mul(v.pounds), 2)}`) p.push('euros');
      // Compare in pounds instead: euro price ÷ rate.
      const parisInPounds = v.euroPrice.div(v.rate);
      if (answers[1].text.startsWith('Paris') !== parisInPounds.lt(v.poundPrice)) p.push('cheaper city');
      return p;
    }
    if (v.level === 'core') {
      // Compare the price of a gallon instead.
      const spainGallon = v.eur.div(v.litres).mul(Q.of(9, 2)).mul(v.eurToGbp);
      const walesGallon = v.gbp.div(v.gallons);
      if (answers[0].text.startsWith('Yes') !== spainGallon.lt(walesGallon)) p.push('decision');
      return p;
    }
    // Work in pence and cents to avoid any rounding.
    const aCents = Q.of(v.pounds * (100 - v.commission)).mul(v.rate);
    const bCents = Q.of((v.pounds - v.fee) * 100).mul(v.rateB);
    const better = aCents.gt(bCents) ? 'A' : 'B';
    const diff = aCents.sub(bCents).toNumber();
    if (!answers[0].text.startsWith(`Bureau ${better}, by €${(Math.abs(diff) / 100).toFixed(2)}`)) p.push('bureau');
    return p;
  },

  key: (v) => (v.tier !== 'F' ? `${v.tier}|${v.level}|${JSON.stringify(v.e)}` : '') + `${v.rate}|${v.pounds}|${v.euroPrice}|${v.poundPrice}|${v.eur}|${v.litres}|${v.gbp}|${v.gallons}|${v.eurToGbp}|${v.rateB}|${v.commission}|${v.fee}`,
});

function euros(pounds: number, rate: Q): Q {
  return Q.of(Math.round(pounds * 100), 100).mul(rate);
}
const spainPerLitre = (v: V) => v.eur.mul(v.eurToGbp).div(v.litres);
const walesPerLitre = (v: V) => v.gbp.div(Q.of(v.gallons * 9, 2));

// ---------------------------------------------------------------- KS3 and Higher
// Foundation keeps the questions above. KS3 works one currency at a time, in
// both directions (scaffolded); Higher links two rates (cross rates), adds a
// compound measure and works backwards through a commission.

interface Alt {
  gen: (rng: Rng, v: V) => V;
  render: (v: V) => QuestionContent;
  answer: (v: V) => PartAnswer[];
  scheme: (v: V) => MarkStep[][];
  check: (v: V, a: PartAnswer[]) => string[];
}
const blank = (level: V['level'], tier: Tier): V => ({ level, tier, e: {}, name: '', other: '', rate: Q.of(0), pounds: 0, euroPrice: Q.of(0), poundPrice: Q.of(0), item: '', eur: Q.of(0), litres: 0, gbp: Q.of(0), gallons: 0, eurToGbp: Q.of(0), rateB: Q.of(0), commission: 0, fee: 0 });
const alt = (v: V) => ALT[`${v.tier}.${v.level}`];
/** Hundredths: 116 -> 1.16. */
const H = (n: number) => Q.of(n, 100);
const r2 = (n: number) => dec(H(n), 2);
const gbp = (q: Q) => `£${roundDp(q, 2)}`;
const usd = (q: Q) => `${q.isInt() ? dec(q) : roundDp(q, 2)} US dollars`;
/** Smallest relative gap between any two of the values. */
const minGap = (xs: Q[]) => Math.min(...xs.flatMap((a, i) => xs.slice(i + 1).map((b) => Math.abs(a.toNumber() / b.toNumber() - 1))));

const ALT: Record<string, Alt> = {
  // KS3 Practice: pounds to euros, then euros back to pounds (divide).
  'KS3.foundational': {
    gen(rng, v) {
      return { ...v, e: { r: rng.int(108, 125), P: rng.step(100, 600, 50), back: rng.int(20, 150) } };
    },
    render(v) {
      const { r, P, back } = v.e;
      return {
        stem: [text(`The exchange rate is £1 = €${r2(r)}`)],
        parts: [
          part('a', 2, text(`${v.name} changes ${money(P * 100)} into euros.`), text(`Work out how many euros ${v.name} gets.`)),
          part('b', 2, text(`${v.other} changes ${eur(H(r).mul(back))} into pounds at the same rate.`), text(`Work out how many pounds ${v.other} gets.`)),
        ],
      };
    },
    answer: (v) => [{ text: `€${dec(H(v.e.r).mul(v.e.P), 2)}` }, { text: money(v.e.back * 100) }],
    scheme(v) {
      const { r, P, back } = v.e;
      return [
        [step('M1', `${P} ${TIMES} ${r2(r)}`, 'Pounds to euros: multiply by the rate. You get more euros than pounds.'), step('A1', `€${dec(H(r).mul(P), 2)}`, 'Money to 2 decimal places.')],
        [step('M1', `${dec(H(r).mul(back))} ${DIV} ${r2(r)}`, 'Euros to pounds: DIVIDE by the rate. You get fewer pounds than euros.'), step('A1', money(back * 100), `Check: ${back} ${TIMES} ${r2(r)} gives the euros back.`)],
      ];
    },
    check(v, a) {
      // Count in cents; find the whole number of pounds that buys the euros.
      const p: string[] = [];
      if (Q.of(a[0].text.slice(1)).mul(100).toNumber() !== v.e.P * v.e.r) p.push('euros');
      const cents = H(v.e.r).mul(v.e.back).mul(100).toNumber();
      let n = 0;
      while (n * v.e.r < cents) n++;
      if (a[1].text !== money(n * 100)) p.push('pounds');
      return p;
    },
  },
  // KS3 Apply: change money, spend some, change the rest back.
  'KS3.core': {
    gen(rng, v) {
      const P = rng.step(200, 800, 50);
      return { ...v, e: { r: rng.int(108, 125), P, back: rng.int(15, Math.floor(P / 4)) } };
    },
    render(v) {
      const { r, P, back } = v.e;
      return {
        stem: lines(`${v.name} changes ${money(P * 100)} into euros.`, `The exchange rate is £1 = €${r2(r)}`, `On holiday, ${v.name} spends ${eur(H(r).mul(P - back))}`, `${v.name} then changes the euros that are left back into pounds at the same rate.`),
        parts: [single(4, text(`Work out how many pounds ${v.name} gets back.`))],
      };
    },
    answer: (v) => [{ text: money(v.e.back * 100) }],
    scheme(v) {
      const { r, P, back } = v.e;
      const all = H(r).mul(P);
      const spent = H(r).mul(P - back);
      const left = all.sub(spent);
      return [
        [
          step('M1', `${P} ${TIMES} ${r2(r)} = €${dec(all, 2)}`, 'Change the pounds into euros: multiply by the rate.'),
          step('M1', `€${dec(all, 2)} ${MINUS} €${dec(spent, 2)} = €${dec(left, 2)}`, 'Take off what was spent to find the euros left.'),
          step('M1', `${dec(left, 2)} ${DIV} ${r2(r)}`, 'Euros back to pounds: divide by the rate.'),
          step('A1', money(back * 100), 'Check it is less than the amount changed at the start.'),
        ],
      ];
    },
    check(v, a) {
      // Another route: change the euros spent into pounds and take them off.
      const spentPounds = H(v.e.r).mul(v.e.P - v.e.back).div(H(v.e.r));
      return a[0].text === money(Q.of(v.e.P).sub(spentPounds).mul(100).toInt()) ? [] : ['pounds back'];
    },
  },
  // KS3 Extend: one price in three currencies; change each into pounds.
  'KS3.stretch': {
    gen(rng, v) {
      const a = rng.int(108, 125);
      const b = rng.int(120, 140);
      const L = rng.int(40, 300);
      const E = Math.round((L * a * rng.pick([88, 92, 96, 104, 108, 112])) / 10000);
      const D = Math.round((L * b * rng.pick([88, 92, 96, 104, 108, 112])) / 10000);
      ensure(minGap([Q.of(L), Q.of(E).div(H(a)), Q.of(D).div(H(b))]) >= 0.03, 'clear differences');
      return { ...v, e: { a, b, L, E, D } };
    },
    render(v) {
      const { a, b, L, E, D } = v.e;
      return {
        stem: lines(`A ${v.item} costs £${L} in London.`, `The same ${v.item} costs €${E} in Paris and ${D} US dollars in New York.`, `£1 = €${r2(a)}`, `£1 = ${r2(b)} US dollars`),
        parts: [single(4, text(`In which city is the ${v.item} cheapest?`), text('You must show how you get your answer.'))],
      };
    },
    answer(v) {
      const p = threeCity(v);
      return [{ text: `${p.best} (London £${v.e.L}, Paris ${gbp(p.paris)}, New York ${gbp(p.ny)})` }];
    },
    scheme(v) {
      const { a, b, L, E, D } = v.e;
      const p = threeCity(v);
      return [
        [
          step('M1', `Paris: ${E} ${DIV} ${r2(a)} = ${gbp(p.paris)}`, 'Euros to pounds: divide by the rate.'),
          step('M1', `New York: ${D} ${DIV} ${r2(b)} = ${gbp(p.ny)}`, 'Dollars to pounds: divide by the rate.'),
          step('A1', `£${L}, ${gbp(p.paris)}, ${gbp(p.ny)}`, 'All three prices in pounds, so they can be compared.'),
          step('C1', p.best, 'Name the city with the lowest price in pounds.'),
        ],
      ];
    },
    check(v, a) {
      // Compare in euros instead: change London and New York into euros.
      const { a: ra, b, L, E, D } = v.e;
      const inEur = [Q.of(L).mul(H(ra)), Q.of(E), Q.of(D).div(H(b)).mul(H(ra))];
      const best = ['London', 'Paris', 'New York'][inEur.indexOf(inEur.reduce((m, x) => (x.lt(m) ? x : m)))];
      return a[0].text.startsWith(`${best} (`) ? [] : [`expected ${best}`];
    },
  },
  // Higher Practice: two rates against the pound give a euro-dollar rate.
  'H.foundational': {
    gen(rng, v) {
      const a = rng.int(108, 125);
      const b = rng.int(120, 140);
      ensure(!H(b).div(H(a)).terminatesWithin(3), 'the cross rate needs rounding');
      const C = rng.int(150, 900);
      const D = Math.round((C * b * rng.pick([90, 94, 106, 110])) / (a * 100));
      ensure(minGap([Q.of(D), Q.of(C).mul(H(b)).div(H(a))]) >= 0.03, 'clear difference');
      return { ...v, e: { a, b, C, D } };
    },
    render(v) {
      const { a, b, C, D } = v.e;
      return {
        stem: lines(`£1 = €${r2(a)}`, `£1 = ${r2(b)} US dollars`),
        parts: [
          part('a', 2, text('Work out the number of US dollars that are worth the same as €1'), text('Give your answer correct to 3 decimal places.')),
          part('b', 3, text(`A camera costs €${C} in Berlin.`), text(`The same camera costs ${D} US dollars in New York.`), text('In which city is the camera cheaper?'), text('You must show how you get your answer.')),
        ],
      };
    },
    answer(v) {
      const { a, b, C } = v.e;
      const inUsd = Q.of(C).mul(H(b)).div(H(a));
      return [{ text: `${roundDp(H(b).div(H(a)), 3)} US dollars` }, { text: `${inUsd.lt(v.e.D) ? 'Berlin' : 'New York'} (€${C} = ${usd(inUsd)})` }];
    },
    scheme(v) {
      const { a, b, C, D } = v.e;
      const inGbp = Q.of(C).div(H(a));
      const inUsd = inGbp.mul(H(b));
      return [
        [step('M1', `€${r2(a)} = ${r2(b)} US dollars, so €1 = ${r2(b)} ${DIV} ${r2(a)}`, 'Both rates are for £1, so they are worth the same as each other.'), step('A1', `${roundDp(H(b).div(H(a)), 3)} US dollars`, 'Rounded to 3 decimal places.')],
        [
          step('M1', `${C} ${DIV} ${r2(a)} = ${gbp(inGbp)}, ${TIMES} ${r2(b)}`, 'Euros to pounds (divide), then pounds to dollars (multiply).'),
          step('A1', `€${C} = ${usd(inUsd)}`, 'Both prices are now in dollars.'),
          step('C1', `${inUsd.lt(D) ? 'Berlin' : 'New York'}, as ${usd(inUsd)} ${inUsd.lt(D) ? '<' : '>'} ${D} US dollars`, 'A conclusion with the values that support it.'),
        ],
      ];
    },
    check(v, a) {
      // Compare in pounds: each price divided by its own rate.
      const { a: ra, b, C, D } = v.e;
      const berlin = Q.of(C).div(H(ra)).lt(Q.of(D).div(H(b)));
      const p: string[] = [];
      if (Math.abs(Number(a[0].text.split(' ')[0]) - b / ra) > 0.0005) p.push('cross rate');
      if (a[1].text.startsWith('Berlin') !== berlin) p.push('cheaper city');
      return p;
    },
  },
  // Higher Apply: fuel for a journey (miles to km, litres per 100 km, euros to pounds).
  'H.core': {
    gen(rng, v) {
      const M = rng.step(100, 400, 25);
      const L = rng.int(50, 90); // tenths of a litre per 100 km
      const p = rng.int(160, 199);
      const r = rng.int(108, 125);
      const cost = fuelCost({ M, L, p, r });
      const B = Math.round(cost.toNumber() * rng.pick([0.88, 0.92, 1.08, 1.12]));
      ensure(minGap([cost, Q.of(B)]) >= 0.03, 'a clear decision');
      return { ...v, e: { M, L, p, r, B } };
    },
    render(v) {
      const { M, L, p, r, B } = v.e;
      return {
        stem: lines(`${v.name} is going to drive ${M} miles in France.`, `${v.name}’s car uses ${dec(Q.of(L, 10))} litres of fuel for every 100 km.`, `Fuel in France costs €${r2(p)} per litre.`, `£1 = €${r2(r)}`, '5 miles = 8 km', `${v.name} has £${B} to spend on fuel for the journey.`),
        parts: [single(5, text(`Has ${v.name} got enough money for the fuel?`), text('You must show how you get your answer.'))],
      };
    },
    answer(v) {
      const cost = fuelCost(v.e);
      return [{ text: `${cost.cmp(v.e.B) <= 0 ? 'Yes' : 'No'}: the fuel costs ${gbp(cost)}` }];
    },
    scheme(v) {
      const { M, L, p, r, B } = v.e;
      const km = (M / 5) * 8;
      const litres = Q.of(km * L, 1000);
      const euros = litres.mul(H(p));
      const cost = fuelCost(v.e);
      return [
        [
          step('P1', `${M} ${DIV} 5 ${TIMES} 8 = ${km} km`, 'Change the distance into km, to match the fuel rate.'),
          step('P1', `${km} ${DIV} 100 ${TIMES} ${dec(Q.of(L, 10))} = ${dec(litres)} litres`, `${dec(Q.of(L, 10))} litres for every 100 km.`),
          step('P1', `${dec(litres)} ${TIMES} ${r2(p)} = €${dec(euros)}`, 'The cost of the fuel in euros. Keep all the digits for now.'),
          step('P1', `${dec(euros)} ${DIV} ${r2(r)} = ${gbp(cost)}`, 'Euros to pounds: divide by the rate.'),
          step('C1', cost.cmp(B) <= 0 ? `Yes, ${gbp(cost)} is less than £${B}` : `No, ${gbp(cost)} is more than £${B}`, 'A conclusion with the values that support it.'),
        ],
      ];
    },
    check(v, a) {
      // Cost per mile in pounds, then times the miles.
      const { M, L, p, r, B } = v.e;
      const perMile = Q.of(8, 5).mul(Q.of(L, 1000)).mul(H(p)).div(H(r));
      const ok = perMile.mul(M).cmp(B) <= 0;
      return a[0].text.startsWith(ok ? 'Yes' : 'No') && a[0].text.endsWith(gbp(perMile.mul(M))) ? [] : ['decision'];
    },
  },
  // Higher Extend: work backwards through a commission to the pounds needed.
  'H.stretch': {
    gen(rng, v) {
      const P = rng.step(200, 1500, 50);
      const c = rng.int(1, 5);
      const r = rng.int(108, 125);
      ensure(Q.of(P * (100 - c), 100).mul(H(r)).terminatesWithin(2), 'euros in whole cents');
      return { ...v, e: { P, c, r } };
    },
    render(v) {
      const { P, c, r } = v.e;
      const E = Q.of(P * (100 - c), 100).mul(H(r));
      return {
        stem: lines(`A bureau de change takes ${c}% commission from the pounds it is given.`, `It then changes the rest of the pounds into euros at £1 = €${r2(r)}`, `${v.name} wants to get exactly ${eur(E)}`),
        parts: [single(4, text(`How many pounds must ${v.name} give the bureau?`))],
      };
    },
    answer: (v) => [{ text: money(v.e.P * 100) }],
    scheme(v) {
      const { P, c, r } = v.e;
      const T = Q.of(P * (100 - c), 100);
      const E = T.mul(H(r));
      return [
        [
          step('P1', `${eur(E).slice(1)} ${DIV} ${r2(r)} = ${money(T.mul(100).toInt(), true)}`, 'Euros to pounds: these are the pounds left after the commission.'),
          step('P1', `${money(T.mul(100).toInt(), true)} is ${100 - c}% of the pounds given`, `Taking ${c}% off leaves ${100 - c}%.`),
          step('P1', `${dec(T)} ${DIV} ${dec(Q.of(100 - c, 100))}`, `Work backwards: divide by ${dec(Q.of(100 - c, 100))}. Adding ${c}% back on is the common mistake.`),
          step('A1', money(P * 100), `Check: ${c}% of ${money(P * 100)} comes off, and the rest is changed at €${r2(r)}`),
        ],
      ];
    },
    check(v, a) {
      // Forwards from the answer: take off the commission, change the rest.
      const given = Q.of(a[0].text.replace(/[£\s,]/g, ''));
      const back = given.sub(given.mul(v.e.c).div(100)).mul(H(v.e.r));
      return back.eq(Q.of(v.e.P * (100 - v.e.c), 100).mul(H(v.e.r))) ? [] : ['pounds needed'];
    },
  },
};

function threeCity(v: V) {
  const { a, b, L, E, D } = v.e;
  const paris = Q.of(E).div(H(a));
  const ny = Q.of(D).div(H(b));
  const all = [Q.of(L), paris, ny];
  const best = ['London', 'Paris', 'New York'][all.indexOf(all.reduce((m, x) => (x.lt(m) ? x : m)))];
  return { paris, ny, best };
}
function fuelCost(e: Record<string, number>): Q {
  return Q.of(((e.M / 5) * 8 * e.L), 1000).mul(H(e.p)).div(H(e.r));
}
