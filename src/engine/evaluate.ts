/**
 * Evaluate a simple maths expression as written in an answer (KaTeX-style),
 * for independent checks: "6x^2 - 12xy + 15", "3(x + 4)", "(x - 2)(x + 5)",
 * "\frac{y - 3}{2}", "2^{5}", "-\frac{1}{4}". Implicit multiplication, brackets,
 * powers, \frac, \sqrt, \times and \div are understood. Throws on anything else.
 */
export function evaluate(expr: string, vars: Record<string, number> = {}): number {
  const s = expr
    .replace(/\$/g, '')
    .replace(/\\left|\\right/g, '')
    .replace(/[−–]/g, '-')
    .replace(/\\times|×/g, '*')
    .replace(/\\div|÷/g, '/')
    .replace(/\\cdot/g, '*')
    .replace(/\s+/g, '');
  let i = 0;
  const peek = () => s[i];
  const eat = (t: string) => {
    if (!s.startsWith(t, i)) throw new Error(`expected "${t}" at ${i} in "${s}"`);
    i += t.length;
  };

  function expression(): number {
    let v = term();
    while (peek() === '+' || peek() === '-') {
      const op = s[i++];
      const t = term();
      v = op === '+' ? v + t : v - t;
    }
    return v;
  }
  function term(): number {
    let v = power();
    for (;;) {
      if (peek() === '*') {
        i++;
        v *= power();
      } else if (peek() === '/') {
        i++;
        v /= power();
      } else if (peek() !== undefined && /[0-9a-z(\\{.]/i.test(peek()) && !s.startsWith('\\right', i)) {
        v *= power(); // implicit multiplication: 3x, 2(x + 1), (x + 1)(x - 2)
      } else return v;
    }
  }
  function power(): number {
    let base = unary();
    if (peek() === '^') {
      i++;
      const e = peek() === '{' ? braced() : peek() === '-' ? (i++, -digitOrVar()) : digitOrVar();
      base = base ** e;
    }
    return base;
  }
  function digitOrVar(): number {
    // A single-character exponent: x^2, 2^5.
    const c = s[i++];
    if (/\d/.test(c)) return Number(c);
    if (c in vars) return vars[c];
    throw new Error(`bad exponent "${c}"`);
  }
  function unary(): number {
    if (peek() === '-') {
      i++;
      return -power();
    }
    if (peek() === '+') {
      i++;
      return power();
    }
    return primary();
  }
  function braced(): number {
    eat('{');
    const v = expression();
    eat('}');
    return v;
  }
  function primary(): number {
    const c = peek();
    if (c === '(') {
      i++;
      const v = expression();
      eat(')');
      return v;
    }
    if (c === '{') return braced();
    if (s.startsWith('\\frac', i)) {
      i += 5;
      const n = braced();
      return n / braced();
    }
    if (s.startsWith('\\sqrt', i)) {
      i += 5;
      return Math.sqrt(braced());
    }
    if (s.startsWith('\\pi', i)) {
      i += 3;
      return Math.PI;
    }
    const num = s.slice(i).match(/^\d+(\.\d+)?/);
    if (num) {
      i += num[0].length;
      return Number(num[0]);
    }
    if (c !== undefined && /[a-z]/i.test(c) && c in vars) {
      i++;
      return vars[c];
    }
    throw new Error(`unexpected "${s.slice(i, i + 6)}" in "${s}"`);
  }

  const v = expression();
  if (i !== s.length) throw new Error(`unread "${s.slice(i)}" in "${s}"`);
  return v;
}

/** Do two expressions agree at several values of their variables? */
export function sameExpression(a: string, b: string, names = ['x', 'y']): boolean {
  const points = [
    [1.7, -0.6],
    [-2.3, 3.1],
    [4.9, 1.3],
  ];
  return points.every((p) => {
    const vars = Object.fromEntries(names.map((n, k) => [n, p[k] ?? 0.4]));
    const [u, w] = [evaluate(a, vars), evaluate(b, vars)];
    return Math.abs(u - w) <= 1e-9 * Math.max(1, Math.abs(u));
  });
}
