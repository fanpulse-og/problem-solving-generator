import { DIV, TIMES } from '../../engine/blocks';
import { dec, ensure, hoursMinutes } from '../../engine/format';
import { Q } from '../../engine/rational';
import { b1, defineSkill, m1a1 } from '../../engine/skill';

/** Speed, distance and time, including minutes and converting m/s to km/h. */
interface D {
  i: number;
  s: number; // speed (km/h, or m/s for item 3)
  t: number; // minutes
}

const dist = (d: D) => Q.of(d.s * d.t, 60);

export default defineSkill<D>({
  id: 'skill-speed',
  title: 'Speed, distance and time',
  strand: 'Ratio & Proportion',
  subtopic: 'Compound measures & best buys',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  instruction: '',

  item({ rng }, i) {
    const s = i === 3 ? rng.pick([5, 10, 15, 20, 25, 30]) : rng.step(20, 90, 5);
    const t = i === 0 ? 60 * rng.int(2, 5) : rng.pick([15, 30, 45, 90, 105, 135, 150]);
    const d: D = { i, s, t };
    ensure(dist(d).isInt(), 'a whole number of kilometres');
    if (i === 2) ensure(t > 60 && t % 60 !== 0, 'hours and minutes');
    return d;
  },
  prompt: (d) =>
    d.i === 0
      ? `A car travels ${dist(d)} km in ${d.t / 60} hours. Work out its average speed.`
      : d.i === 1
        ? `A cyclist travels at ${d.s} km/h for ${d.t} minutes. How far does the cyclist travel?`
        : d.i === 2
          ? `A train travels ${dist(d)} km at ${d.s} km/h. How long does the journey take? Give your answer in hours and minutes.`
          : `Change ${d.s} m/s into km/h.`,
  answer: (d) => (d.i === 0 ? `${d.s} km/h` : d.i === 1 ? `${dist(d)} km` : d.i === 2 ? hoursMinutes(d.t) : `${dec(Q.of(d.s * 3600, 1000))} km/h`),
  steps: (d) =>
    d.i === 0
      ? b1(`${dist(d)} ${DIV} ${d.t / 60} = ${d.s} km/h`, 'Speed = distance ÷ time.')
      : d.i === 1
        ? m1a1(`${d.t} minutes = ${dec(Q.of(d.t, 60))} hours`, 'The speed is per hour, so change minutes into hours.', `${d.s} ${TIMES} ${dec(Q.of(d.t, 60))} = ${dist(d)} km`, 'Distance = speed × time.')
        : d.i === 2
          ? m1a1(`${dist(d)} ${DIV} ${d.s} = ${dec(Q.of(d.t, 60))} hours`, 'Time = distance ÷ speed.', hoursMinutes(d.t), `${dec(Q.of(d.t % 60, 60))} of an hour is ${d.t % 60} minutes, not ${dec(Q.of(d.t % 60, 60)).split('.')[1]} minutes.`)
          : m1a1(`${d.s} ${TIMES} 3600 = ${d.s * 3600} m per hour`, 'There are 3600 seconds in an hour.', `${dec(Q.of(d.s * 3600, 1000))} km/h`, '1000 m = 1 km.'),
  check(d, ans) {
    const n = Number(ans.match(/[\d.]+/)?.[0]);
    if (d.i === 2) {
      const [h, m] = [Number(ans.match(/(\d+) hour/)?.[1] ?? 0), Number(ans.match(/(\d+) minute/)?.[1] ?? 0)];
      return (h * 60 + m) * d.s === Number(dist(d)) * 60 ? [] : ['wrong time'];
    }
    const want = d.i === 0 ? Number(dist(d)) / (d.t / 60) : d.i === 1 ? (d.s * d.t) / 60 : (d.s * 60 * 60) / 1000;
    return Math.abs(n - want) < 1e-9 ? [] : [`${n} ≠ ${want}`];
  },
  key: (d) => `${d.i}|${d.s}|${d.t}`,
});
