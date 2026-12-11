"""
Independent Python solutions for the templates that split thin GCSE Higher
algebra and probability topics into separate question types (functions,
algebraic fractions, conditional probability).

Each function re-solves the question from its given values with exact
fractions (or sympy-free polynomial arithmetic) and compares with the answers
the app shows. Loaded by crosscheck.py. Helpers are copied, since python -I
puts nothing on sys.path.
"""
import math
import re
from fractions import Fraction as F


def q(x):
    if isinstance(x, dict) and "$q" in x:
        n, d = x["$q"].split("/")
        return F(int(n), int(d))
    return F(x)


def signed_values(text):
    """Signed numbers after 'x =' in an answer, fractions included: '$x = -\\frac{3}{2}$ or $x = 4$'."""
    out = []
    for m in re.finditer(r"x\s*=\s*(-?)\s*(?:\\frac\{(\d+)\}\{(\d+)\}|(\d+(?:\.\d+)?))", text.replace("−", "-")):
        v = F(int(m.group(2)), int(m.group(3))) if m.group(2) else F(m.group(4))
        out.append(-v if m.group(1) else v)
    return out


def parse_poly(text, var="x"):
    """{power: coefficient} for a polynomial such as 2x^3 - 7x^2 + 3."""
    out = {}
    for term in re.findall(r"[+-]?[^+-]+", text.replace(" ", "").replace("$", "")):
        m = re.fullmatch(r"([+-]?)(\d*)(?:" + var + r"(?:\^(\d+))?)?", term)
        power = (int(m.group(3)) if m.group(3) else 1) if var in term else 0
        k = int(m.group(2)) if m.group(2) else 1
        out[power] = out.get(power, 0) + (-k if m.group(1) == "-" else k)
    return {p: c for p, c in out.items() if c}


def poly_mul(p, r):
    out = {}
    for i, a in p.items():
        for j, b in r.items():
            out[i + j] = out.get(i + j, 0) + a * b
    return {k: c for k, c in out.items() if c}


def poly_add(p, r):
    out = dict(p)
    for k, c in r.items():
        out[k] = out.get(k, 0) + c
    return {k: c for k, c in out.items() if c}


def compose(outer, inner):
    """outer(inner(x)) for polynomials as {power: coefficient}."""
    out = {}
    for p, c in outer.items():
        term = {0: c}
        for _ in range(p):
            term = poly_mul(term, inner)
        out = poly_add(out, term)
    return out


def result(ok, expect):
    return (True, "") if ok else (False, f"expected {expect}")


# ---------------------------------------------------------------- alg-functions-algebra


def alg_functions_algebra(v, ans, level):
    a, b, c = v["a"], v["b"], v["c"]
    f = {1: a, 0: b} if b else {1: a}
    g = {2: 1, 0: c} if c else {2: 1}
    if level == "foundational":
        fg = parse_poly(ans[0].split("=")[1])
        gf = parse_poly(ans[1].split("=")[1])
        return result(fg == compose(f, g) and gf == compose(g, f), (compose(f, g), compose(g, f)))
    if level == "core":
        # f(x) = (x - b)/a at the fixed point of f: ax + b = x.
        x = F(-b, a - 1)
        inv_ok = "\\frac{x" in ans[0] and (f"+ {-b}" if b < 0 else f"- {b}") in ans[0] and f"{{{a}}}" in ans[0]
        return result(inv_ok and signed_values(ans[1]) == [x], x)
    diff = poly_add(compose(g, f), {k: -c2 for k, c2 in compose(f, g).items()})
    A, B, C = diff.get(2, 0), diff.get(1, 0), diff.get(0, 0)
    d = B * B - 4 * A * C
    s = math.isqrt(d)
    roots = sorted({F(-B + s, 2 * A), F(-B - s, 2 * A)}) if s * s == d else None
    return result(roots is not None and sorted(signed_values(ans[0])) == roots, roots)


# ---------------------------------------------------------------- alg-fractions-combine


def read_frac(text):
    """(numerator poly, [roots-shift of each (x + p) factor]) from $\\frac{N}{(x + p)(x + q)}$."""
    m = re.search(r"\\frac\{([^}]*)\}\{([^}]*)\}", text)
    top = parse_poly(m.group(1))
    shifts = [int(s) * (-1 if sign == "-" else 1) for sign, s in re.findall(r"x ([+-]) (\d+)", m.group(2))]
    return top, sorted(shifts)


def alg_fractions_combine(v, ans, level):
    a, b, p, qq = v["a"], v["b"], v["p"], v["q"]
    if level == "foundational":
        s = -1 if v["sub"] else 1
        # a(x + q) ± b(x + p)
        want = poly_add({1: a, 0: a * qq}, {1: s * b, 0: s * b * p})
        top, shifts = read_frac(ans[0])
        return result(top == want and shifts == sorted([p, qq]), want)
    if level == "core":
        # Numerator a(x + q) - b; when it is a multiple of (x + p) cancel it.
        n1, n0 = a, a * qq - b
        assert n0 == n1 * p, "does not cancel"
        top, shifts = read_frac(ans[0])
        return result(top == {0: n1} and shifts == [qq], (n1, qq))
    A, B = a + b, a * qq + b * p
    # a + b = A, q a + p b = B  ->  a = (B - pA) / (q - p)
    x = F(B - p * A, qq - p)
    y = A - x
    m = re.search(r"a = (-?\d+)\$, \$b = (-?\d+)", ans[0])
    return result(m and (F(m.group(1)), F(m.group(2))) == (x, y), (x, y))


# ---------------------------------------------------------------- prob-conditional-given


def read_fraction(text):
    m = re.search(r"\\frac\{(\d+)\}\{(\d+)\}", text)
    if m:
        return F(int(m.group(1)), int(m.group(2)))
    m = re.search(r"(\d+)", text)
    return F(int(m.group(1))) if m else None


def prob_conditional_given(v, ans, level):
    t = v["t"]
    if level == "foundational":
        x = t[v["r"]][v["c"]]
        want = [F(x, t[0][v["c"]] + t[1][v["c"]]), F(x, sum(t[v["r"]]))]
        return result([read_fraction(a) for a in ans] == want, want)
    if level == "core":
        g, (p1, p2) = F(t[0][0], 100), (F(t[1][0], 100), F(t[1][1], 100))
        joint = [g * p1, (1 - g) * p2]
        want = joint[v["r"]] / sum(joint)
        return result(read_fraction(ans[0]) == want, want)
    r, b = t[0]
    n = r + b
    both = F(r, n) * F(r - 1, n - 1)
    some = 1 - F(b, n) * F(b - 1, n - 1)
    want = both / some
    return result(read_fraction(ans[0]) == want, want)


CHECKS = {
    "prob-conditional-given": prob_conditional_given,
    "alg-fractions-combine": alg_fractions_combine,
    "alg-functions-algebra": alg_functions_algebra,
}
