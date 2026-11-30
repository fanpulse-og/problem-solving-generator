import { defineTemplate } from '../../engine/types';
import { part, step, table, text, MINUS, TIMES } from '../../engine/blocks';
import { ensure, frac, fracRaw, int, reject } from '../../engine/format';
import type { Rng } from '../../engine/rng';
import type { Tier } from '../../engine/types';
import { Q } from '../../engine/rational';
import { TWO_WAY_CONTEXTS } from '../../contexts/scenarios';

/**
 * Modelled on Set 24 1F Q10 (complete the two-way table of desserts, then a
 * fraction) and Set 22 1F Q12 (probability from a two-way table). Stretch
 * gives the information as sentences, so the table has to be built first.
 */
type Ctx = (typeof TWO_WAY_CONTEXTS)[number];
interface V {
  level: 'foundational' | 'core' | 'stretch';
  ctx: Ctx;
  grid: number[][]; // 3 × 4: rows 0–1 data, row 2 totals; col 3 totals
  shown: boolean[][];
  askRow: number;
  askCol: number;
  tier?: Tier;
}

interface Deduction {
  r: number;
  c: number;
  how: string;
}

const rowName = (ctx: Ctx, r: number) => (r === 2 ? 'Total' : ctx.rows[r]);
const colName = (ctx: Ctx, c: number) => (c === 3 ? 'Total' : ctx.cols[c]);

/** Fill unknowns using only "a row or column with one gap". Returns deductions, or null if stuck. */
function solve(grid: number[][], shown: boolean[][], ctx: Ctx): Deduction[] | null {
  const known = shown.map((r) => r.slice());
  const val = grid.map((r, ri) => r.map((x, ci) => (known[ri][ci] ? x : NaN)));
  const out: Deduction[] = [];
  const lines: { cells: [number, number][]; total: [number, number] }[] = [];
  for (let r = 0; r < 3; r++) lines.push({ cells: [0, 1, 2].map((c) => [r, c] as [number, number]), total: [r, 3] });
  for (let c = 0; c < 4; c++) lines.push({ cells: [0, 1].map((r) => [r, c] as [number, number]), total: [2, c] });
  let progress = true;
  while (progress) {
    progress = false;
    for (const ln of lines) {
      const all = [...ln.cells, ln.total];
      const gaps = all.filter(([r, c]) => !known[r][c]);
      if (gaps.length !== 1) continue;
      const [gr, gc] = gaps[0];
      const isTotal = gr === ln.total[0] && gc === ln.total[1];
      const parts = ln.cells.filter(([r, c]) => !(r === gr && c === gc)).map(([r, c]) => val[r][c]);
      const value = isTotal ? parts.reduce((a, b) => a + b, 0) : val[ln.total[0]][ln.total[1]] - parts.reduce((a, b) => a + b, 0);
      val[gr][gc] = value;
      known[gr][gc] = true;
      const label = `${rowName(ctx, gr)}, ${colName(ctx, gc)}`;
      out.push({ r: gr, c: gc, how: isTotal ? `${label}: ${parts.join(' + ')} = ${value}` : `${label}: ${val[ln.total[0]][ln.total[1]]} ${MINUS} ${parts.join(` ${MINUS} `)} = ${value}` });
      progress = true;
    }
  }
  return known.every((r) => r.every(Boolean)) ? out : null;
}

export default defineTemplate<V>({
  id: 'prob-two-way-table',
  title: 'Two-way tables and probability',
  strand: 'Probability',
  subtopic: 'Probability tables',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'data',
  calculator: 'either',

  generate({ rng, tier, level }) {
    const t: Tier = tier;
    if (t === 'H') return higherGenerate(rng, level);
    const ctx = rng.pick(TWO_WAY_CONTEXTS);
    const max = tier === 'KS3' ? 25 : 45;
    const data = [0, 1].map(() => [0, 1, 2].map(() => rng.int(2, max)));
    const grid = [...data.map((r) => [...r, r[0] + r[1] + r[2]]), [0, 1, 2, 3].map((c) => data[0][c] ?? 0)];
    for (let c = 0; c < 4; c++) grid[2][c] = grid[0][c] + grid[1][c];
    // Show the grand total plus 5–6 other cells, chosen so the table can be completed.
    const cells: [number, number][] = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) if (!(r === 2 && c === 3)) cells.push([r, c]);
    const nShown = level === 'foundational' ? 6 : 5;
    const pick = rng.sample(cells, nShown);
    const shown = [0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => (r === 2 && c === 3) || pick.some(([pr, pc]) => pr === r && pc === c)));
    ensure(solve(grid, shown, ctx) !== null, 'table must be completable');
    ensure(solve(grid, shown, ctx)!.length >= 4, 'enough to find');
    const askRow = rng.int(0, 1);
    const askCol = rng.int(0, 2);
    return { level, ctx, grid, shown, askRow, askCol };
  },

  validate(v) {
    const p: string[] = [];
    for (let r = 0; r < 3; r++) if (v.grid[r][0] + v.grid[r][1] + v.grid[r][2] !== v.grid[r][3]) p.push(`row ${r} total`);
    for (let c = 0; c < 4; c++) if (v.grid[0][c] + v.grid[1][c] !== v.grid[2][c]) p.push(`col ${c} total`);
    if (v.grid.flat().some((x) => x <= 0)) p.push('every count positive');
    return p;
  },

  render(v) {
    if (v.tier === 'H') return higherRender(v);
    const { ctx, grid } = v;
    const N = grid[2][3];
    const header = ['', ...ctx.cols, 'Total'];
    const body = (blankAll: boolean) =>
      [0, 1, 2].map((r) => [rowName(ctx, r), ...[0, 1, 2, 3].map((c) => (r === 2 && c === 3 ? int(N) : !blankAll && v.shown[r][c] ? int(grid[r][c]) : ''))]);
    const intro = ctx.intro(int(N));
    const stem = [text(v.level === 'stretch' ? intro.replace('The two-way table shows some information about', 'Here is some information about') : intro), text(ctx.each)];
    if (v.level === 'stretch') {
      const clues: string[] = [];
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 4; c++) {
          if (!v.shown[r][c] || (r === 2 && c === 3)) continue;
          const n = int(grid[r][c]);
          if (r === 2) clues.push(`${n} of the ${ctx.noun} ${ctx.did(ctx.cols[c])}.`);
          else if (c === 3) clues.push(`${n} of the ${ctx.noun} ${ctx.inRow(ctx.rows[r])}.`);
          else clues.push(`${n} of the ${ctx.rowNoun(ctx.rows[r])} ${ctx.did(ctx.cols[c])}.`);
        }
      stem.push(...clues.map(text), table({ header, rows: body(true), rowHeaders: true }));
    } else stem.push(table({ header, rows: body(false), rowHeaders: true }));
    const complete = part('a', 3, text(v.level === 'stretch' ? 'Use this information to complete the two-way table.' : 'Complete the two-way table.'));
    if (v.level === 'foundational') {
      return {
        stem,
        parts: [complete, part('b', 1, text(`One of the ${int(N)} ${ctx.noun} is picked at random.`), text(`Write down the probability that this person is one of the ${ctx.rowNoun(ctx.rows[v.askRow])}.`))],
      };
    }
    return {
      stem,
      parts: [complete, part('b', 2, text(`One of the ${ctx.rowNoun(ctx.rows[v.askRow])} is picked at random.`), text(`Work out the probability that this person did not ${base(ctx.did(ctx.cols[v.askCol]))}.`))],
    };
  },

  answer(v) {
    if (v.tier === 'H') return higherAnswer(v);
    const { grid, ctx } = v;
    const rows = [0, 1, 2].map((r) => `${rowName(ctx, r)}: ${[0, 1, 2, 3].map((c) => int(grid[r][c])).join(', ')}`).join('; ');
    const tableAns = { text: `Completed table (${ctx.cols.join(', ')}, Total) — ${rows}` };
    if (v.level === 'foundational') return [tableAns, { text: frac(Q.of(grid[v.askRow][3], grid[2][3])) }];
    const rt = grid[v.askRow][3];
    return [tableAns, { text: frac(Q.of(rt - grid[v.askRow][v.askCol], rt)) }];
  },

  markScheme(v) {
    if (v.tier === 'H') return higherScheme(v);
    const ded = solve(v.grid, v.shown, v.ctx)!;
    // Split the deductions into three marks, like B3 / B2 / B1 on a mark scheme.
    const n = ded.length;
    const cut = [Math.ceil(n / 3), Math.ceil((2 * n) / 3)];
    const groups = [ded.slice(0, cut[0]), ded.slice(cut[0], cut[1]), ded.slice(cut[1])];
    const notes = ['Look for a row or column with only one gap: the numbers must add to the total.', 'Each value you find opens up another row or column.', 'Check that every row and column adds up.'];
    const tableSteps = groups.map((g, i) => step('B1', g.map((d) => d.how).join(';  ') || 'All entries correct', notes[i]));
    const { grid, ctx } = v;
    if (v.level === 'foundational') {
      const rt = grid[v.askRow][3];
      return [tableSteps, [step('B1', `${fracRaw(rt, grid[2][3])}${Q.of(rt, grid[2][3]).d !== BigInt(grid[2][3]) ? ` = ${frac(Q.of(rt, grid[2][3]))}` : ''}`, `Probability = number of ${ctx.rowNoun(ctx.rows[v.askRow])} ÷ total.`)]];
    }
    const rt = grid[v.askRow][3];
    const not = rt - grid[v.askRow][v.askCol];
    return [
      tableSteps,
      [
        step('M1', `${rt} ${MINUS} ${grid[v.askRow][v.askCol]} = ${not}`, `Only use the ${ctx.rowNoun(ctx.rows[v.askRow])} row, and find how many did NOT ${base(ctx.did(ctx.cols[v.askCol]))}.`),
        step('A1', `${fracRaw(not, rt)}${Q.of(not, rt).d !== BigInt(rt) ? ` = ${frac(Q.of(not, rt))}` : ''}`, `Divide by the ${ctx.rowNoun(ctx.rows[v.askRow])} total, not the whole table.`),
      ],
    ];
  },

  check(v, answers) {
    if (v.tier === 'H') return higherCheck(v, answers);
    const p: string[] = [];
    // Rebuild the table from the shown cells by brute force over the unknowns' row/col sums.
    const ded = solve(v.grid, v.shown, v.ctx);
    if (!ded) p.push('not solvable');
    else for (const d of ded) if (!d.how.endsWith(`= ${v.grid[d.r][d.c]}`)) p.push('deduction mismatch');
    const { grid } = v;
    const want = v.level === 'foundational' ? Q.of(grid[v.askRow][3], grid[2][3]) : Q.of(grid[v.askRow][3] - grid[v.askRow][v.askCol], grid[v.askRow][3]);
    if (answers[1].text !== frac(want)) p.push('probability');
    return p;
  },

  key: (v) => `${v.tier === 'H' ? 'H|' : ''}${v.grid.flat().join(',')}|${v.shown.flat().map(Number).join('')}|${v.askRow}${v.askCol}`,
});

function base(did: string): string {
  return did.replace(/^chose/, 'choose').replace(/^named/, 'name').replace(/^visited/, 'visit');
}

// ---------------------------------------------------------------- Higher versions
//
// Foundational: complete the table, then one person from each row (independent:
// multiply). Core: one row total is given as a fraction of everyone, and part (b)
// is conditional on a column. Stretch: the information is in sentences, and part
// (b) picks two people from one row without replacement.

function higherGenerate(rng: Rng, level: V['level']): V {
  const ctx = rng.pick(TWO_WAY_CONTEXTS);
  for (let tries = 0; tries < 400; tries++) {
    const data = [0, 1].map(() => [0, 1, 2].map(() => rng.int(2, 30)));
    const grid = [...data.map((r) => [...r, r[0] + r[1] + r[2]]), [0, 0, 0, 0]];
    for (let c = 0; c < 4; c++) grid[2][c] = grid[0][c] + grid[1][c];
    const cells: [number, number][] = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) if (!(r === 2 && c === 3)) cells.push([r, c]);
    const askRow = rng.int(0, 1);
    const askCol = rng.int(0, 2);
    const pick = rng.sample(cells, level === 'foundational' ? 6 : 5);
    if (level === 'core' && !pick.some(([r, c]) => r === askRow && c === 3)) continue; // that row total becomes the fraction clue
    const shown = [0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => (r === 2 && c === 3) || pick.some(([pr, pc]) => pr === r && pc === c)));
    const ded = solve(grid, shown, ctx);
    if (!ded || ded.length < 4) continue;
    const v: V = { level, tier: 'H', ctx, grid, shown, askRow, askCol };
    const want = higherProb(v);
    if (want.d > 1000n || want.eq(0)) continue;
    if (level === 'core' && Q.of(grid[askRow][3], grid[2][3]).d === BigInt(grid[2][3])) continue; // a fraction that simplifies
    return v;
  }
  reject('no tidy table');
}

/** Part (b) for each Higher level. */
function higherProb(v: V): Q {
  const g = v.grid;
  const c = v.askCol;
  if (v.level === 'foundational') return Q.of(g[0][c], g[0][3]).mul(Q.of(g[1][c], g[1][3]));
  if (v.level === 'core') return Q.of(g[v.askRow][c], g[2][c]);
  const k = g[v.askRow][c];
  const n = g[v.askRow][3];
  return Q.of(k * (k - 1), n * (n - 1));
}

function higherRender(v: V) {
  const { ctx, grid } = v;
  const N = grid[2][3];
  const header = ['', ...ctx.cols, 'Total'];
  const hideClue = (r: number, c: number) => v.level === 'core' && r === v.askRow && c === 3;
  const body = (blankAll: boolean) => [0, 1, 2].map((r) => [rowName(ctx, r), ...[0, 1, 2, 3].map((c) => (r === 2 && c === 3 ? int(N) : !blankAll && v.shown[r][c] && !hideClue(r, c) ? int(grid[r][c]) : ''))]);
  const intro = ctx.intro(int(N));
  const stem = [text(v.level === 'stretch' ? intro.replace('The two-way table shows some information about', 'Here is some information about') : intro), text(ctx.each)];
  if (v.level === 'stretch') {
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 4; c++) {
        if (!v.shown[r][c] || (r === 2 && c === 3)) continue;
        const n = int(grid[r][c]);
        if (r === 2) stem.push(text(`${n} of the ${ctx.noun} ${ctx.did(ctx.cols[c])}.`));
        else if (c === 3) stem.push(text(`${n} of the ${ctx.noun} ${ctx.inRow(ctx.rows[r])}.`));
        else stem.push(text(`${n} of the ${ctx.rowNoun(ctx.rows[r])} ${ctx.did(ctx.cols[c])}.`));
      }
    stem.push(table({ header, rows: body(true), rowHeaders: true }));
  } else stem.push(table({ header, rows: body(false), rowHeaders: true }));
  if (v.level === 'core') stem.push(text(`${frac(Q.of(grid[v.askRow][3], N))} of the ${ctx.noun} ${ctx.inRow(ctx.rows[v.askRow])}.`));
  const complete = part('a', 3, text(v.level === 'stretch' ? 'Use this information to complete the two-way table.' : 'Complete the two-way table.'));
  const col = ctx.cols[v.askCol];
  const row = ctx.rowNoun(ctx.rows[v.askRow]);
  if (v.level === 'foundational') {
    return { stem, parts: [complete, part('b', 2, text(`One of the ${ctx.rowNoun(ctx.rows[0])} and one of the ${ctx.rowNoun(ctx.rows[1])} are each picked at random.`), text(`Work out the probability that both of them ${ctx.did(col)}.`))] };
  }
  if (v.level === 'core') {
    return { stem, parts: [complete, part('b', 2, text(`One of the ${ctx.noun} who ${ctx.did(col)} is picked at random.`), text(`Work out the probability that this person is one of the ${row}.`))] };
  }
  return { stem, parts: [complete, part('b', 2, text(`Two of the ${row} are picked at random.`), text(`Work out the probability that both of them ${ctx.did(col)}.`))] };
}

function higherAnswer(v: V) {
  const { grid, ctx } = v;
  const rows = [0, 1, 2].map((r) => `${rowName(ctx, r)}: ${[0, 1, 2, 3].map((c) => int(grid[r][c])).join(', ')}`).join('; ');
  return [{ text: `Completed table (${ctx.cols.join(', ')}, Total) — ${rows}` }, { text: frac(higherProb(v)) }];
}

function higherScheme(v: V) {
  const { grid, ctx } = v;
  const N = grid[2][3];
  const shown = v.shown.map((r) => r.slice());
  const pre: string[] = [];
  if (v.level === 'core') pre.push(`${rowName(ctx, v.askRow)} total: ${frac(Q.of(grid[v.askRow][3], N))} ${TIMES} ${N} = ${grid[v.askRow][3]}`);
  const ded = solve(grid, shown, ctx)!.map((d) => d.how);
  const all = [...pre, ...ded];
  const cut = [Math.ceil(all.length / 3), Math.ceil((2 * all.length) / 3)];
  const groups = [all.slice(0, cut[0]), all.slice(cut[0], cut[1]), all.slice(cut[1])];
  const notes = [v.level === 'core' ? 'Turn the fraction into a number first, then look for a row or column with one gap.' : 'Look for a row or column with only one gap: the numbers must add to the total.', 'Each value you find opens up another row or column.', 'Check that every row and column adds up.'];
  const tableSteps = groups.map((g, i) => step('B1', g.join(';  ') || 'All entries correct', notes[i]));
  const c = v.askCol;
  const col = ctx.cols[c];
  const want = higherProb(v);
  if (v.level === 'foundational') {
    return [tableSteps, [step('M1', `$\\frac{${grid[0][c]}}{${grid[0][3]}} \\times \\frac{${grid[1][c]}}{${grid[1][3]}}$`, `Each probability is out of its own row total. The two picks are independent, so multiply.`), step('A1', frac(want), 'Simplify if you can.')]];
  }
  if (v.level === 'core') {
    return [tableSteps, [step('M1', `$\\frac{${grid[v.askRow][c]}}{${grid[2][c]}}$`, `Only look at the ${grid[2][c]} who ${ctx.did(col)}: the column total is the new total.`), step('A1', frac(want), 'Simplify if you can.')]];
  }
  const k = grid[v.askRow][c];
  const n = grid[v.askRow][3];
  return [tableSteps, [step('M1', `$\\frac{${k}}{${n}} \\times \\frac{${k - 1}}{${n - 1}}$`, 'The first person is not picked again, so there is one fewer on the second pick.'), step('A1', frac(want), 'Simplify if you can.')]];
}

function higherCheck(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  const ded = solve(v.grid, v.shown, v.ctx);
  if (!ded) p.push('not solvable');
  const g = v.grid;
  const c = v.askCol;
  let want: Q;
  if (v.level === 'foundational') {
    // Count every (row 1 person, row 2 person) pair.
    want = Q.of(g[0][c] * g[1][c], g[0][3] * g[1][3]);
  } else if (v.level === 'core') want = Q.of(1).sub(Q.of(g[1 - v.askRow][c], g[0][c] + g[1][c]));
  else {
    // Count ordered pairs of different people in the row.
    let both = 0;
    const n = g[v.askRow][3];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j && i < g[v.askRow][c] && j < g[v.askRow][c]) both++;
    want = Q.of(both, n * (n - 1));
  }
  if (answers[1].text !== frac(want)) p.push('probability');
  return p;
}
