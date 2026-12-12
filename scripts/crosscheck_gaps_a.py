"""
Independent Python solutions for the algebra and graphs batch:
alg-quadratic-formula, alg-perpendicular-lines, alg-quadratic-graphs,
alg-inequality-number-line and alg-inequality-regions.

Each function re-solves the question from its given values (exact fractions
where the answer is exact) and compares with the answers the app shows.
Loaded by crosscheck.py. Helpers are written out here, since python -I puts
nothing on sys.path.
"""
import math
import re
from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction as F


def signed_nums(text):
    """Every number in an answer, with its sign: -3, 2.5, -\\frac{9}{2}."""
    t = text.replace("$", " ").replace("\u2212", "-").replace("(\u00b10.1)", "")
    out = []
    for m in re.finditer(r"(-?)\s*\\frac\{(\d+)\}\{(\d+)\}|(-?\d+(?:\.\d+)?)", t):
        if m.group(2):
            out.append((-1 if m.group(1) else 1) * F(int(m.group(2)), int(m.group(3))))
        else:
            out.append(F(m.group(4)))
    return out


def round_dp(x, dp):
    return F(Decimal(repr(x)).quantize(Decimal(1).scaleb(-dp), rounding=ROUND_HALF_UP))


def round_sf(x, sf):
    mag = math.floor(math.log10(abs(x)))
    return round_dp(x, sf - 1 - mag)


def squarefree(n):
    f = 2
    while f * f <= n:
        if n % (f * f) == 0:
            return False
        f += 1
    return True


def holds(a, op, b):
    return {"<": a < b, "<=": a <= b, ">": a > b, ">=": a >= b}[op]


def op_of(tex):
    return {"\\leqslant": "<=", "\\geqslant": ">=", "<": "<", ">": ">"}[tex]


# ---------------------------------------------------------------- alg-quadratic-formula


def alg_quadratic_formula(v, ans, level):
    if v["kind"] == "ball":
        # h = c0 + u t - 5 t^2 = H has roots (u -/+ sqrt(D)) / 10; the gap between them is sqrt(D) / 5.
        D = v["u"] ** 2 - 20 * (v["H"] - v["c0"])
        t1 = (v["u"] - math.sqrt(D)) / 10
        t2 = (v["u"] + math.sqrt(D)) / 10
        want = round_dp(t2 - t1, 2)
        return signed_nums(ans[0])[0] == want and t1 > 0, f"expected {float(want)} s"
    L, W, P = v["L"], v["W"], v["P"]
    want_P = {"given": P, "equal": L * W, "half": F(L * W, 2)}[v["rel"]]
    if want_P != P:
        return False, "area relation"
    # Border area (L + 2x)(W + 2x) - LW = P, i.e. 4x^2 + 2(L + W)x - P = 0.
    a, b, c = 4, 2 * (L + W), -P
    if v["calc"]:
        x = (-b + math.sqrt(b * b - 4 * a * c)) / (2 * a)
        if level == "foundational":
            # Coefficients written as e.g. "2x^2 + 9x - 29": read them back.
            m = re.match(r"\$(\d*)x\^2 \+ (\d*)x - (\d+) = 0\$", ans[0])
            if not m:
                return False, "equation format"
            A, B, C = (int(g) if g else 1 for g in m.groups())
            if F(A, a) != F(B, b) or F(A, a) != F(-C, c):
                return False, "equation not a multiple"
            want = round_dp(x, 2)
        else:
            want = round_dp(x, 2) if level == "foundational" else round_sf(x, 3)
        return signed_nums(ans[-1])[0] == want, f"expected {float(want)}"
    # Without a calculator: x^2 + 2s x - k = 0, so x = sqrt(s^2 + k) - s.
    s = F(L + W, 4)
    k = F(P, 4)
    if s.denominator != 1 or k.denominator != 1:
        return False, "not whole numbers"
    s, k = int(s), int(k)
    r2 = s * s + k
    if level != "stretch":
        m = re.search(r"\\sqrt\{(\d+)\} - (\d+)", ans[-1])
        return bool(m) and int(m.group(1)) == r2 and int(m.group(2)) == s, f"expected sqrt({r2}) - {s}"
    # Outer length L + 2x = (L - 2s) + 2 sqrt(r2), simplified.
    m = re.search(r"(\d+) \+ (\d+)\\sqrt\{(\d+)\}", ans[-1])
    if not m:
        return False, "format"
    p, qq, r = (int(g) for g in m.groups())
    return p == L - 2 * s and qq * qq * r == 4 * r2 and squarefree(r), f"expected {L - 2 * s} + 2 sqrt({r2})"


# ---------------------------------------------------------------- alg-perpendicular-lines


def _grad(line):
    return F(-line["a"], line["b"])


def _cross(g, P, axis):
    """Where the line through P with gradient g meets the axis."""
    c = F(P[1]) - g * P[0]
    return (F(0), c) if axis == "y" else (-c / g, F(0))


def alg_perpendicular_lines(v, ans, level):
    H = v["tier"] == "H"
    if level == "foundational":
        lines = v["lines"]
        letters = "ABCD"
        hits = []
        for i in range(4):
            for j in range(i + 1, 4):
                gi, gj = _grad(lines[i]), _grad(lines[j])
                if (gi * gj == -1) if H else (gi == gj):
                    hits.append(f"{letters[i]} and {letters[j]}")
        if hits != [ans[0]]:
            return False, f"pair {hits}"
        if H:
            want = -1 / _grad(lines[v["other"]])
            return signed_nums(ans[1]) == [want], f"expected {want}"
        g = _grad(lines[v["pair"][0]])
        c = F(v["P"][1]) - g * v["P"][0]
        m = re.match(r"\$y = (-?)(\\frac\{\d+\}\{\d+\}|\d*)x(?: ([+-]) (\d+))?\$", ans[1])
        if not m:
            return False, "format"
        mg = signed_nums(m.group(2))[0] if m.group(2) else F(1)
        mg = -mg if m.group(1) else mg
        mc = F(int(m.group(4))) * (-1 if m.group(3) == "-" else 1) if m.group(3) else F(0)
        return mg == g and mc == c, f"expected y = {g}x + {c}"
    if level == "core":
        g = _grad(v["L"])
        if H:
            g = -1 / g
        want = list(_cross(g, v["P"], v["axis"]))
    else:
        A, B = v["A"], v["B"]
        g = F(B[1] - A[1], B[0] - A[0])
        want = list(_cross(-1 / g, B, v["axis"]) if H else _cross(g, v["D"], v["axis"]))
    return signed_nums(ans[0]) == want, f"expected {want}"


# ---------------------------------------------------------------- alg-quadratic-graphs


def alg_quadratic_graphs(v, ans, level):
    h, qv, k, m, n = v["h"], v["q"], v["k"], v["m"], v["n"]
    b, c = -2 * h, h * h + qv

    def roots(B, C):
        """Real roots of x^2 + Bx + C = 0, smaller first."""
        d = math.sqrt(B * B - 4 * C)
        return [(-B - d) / 2, (-B + d) / 2]

    def exact(text, want):
        return [float(x) for x in signed_nums(text)] == [round(w) for w in want] and all(abs(w - round(w)) < 1e-9 for w in want)

    def near(text, want):
        got = [float(x) for x in signed_nums(text)]
        return len(got) == 2 and all(abs(g - w) <= 0.05 + 1e-9 for g, w in zip(got, want))

    tp = signed_nums(ans[0]) == [h, qv] if not (level == "foundational" and v["tier"] == "F") else True
    if v["tier"] == "F":
        if level == "foundational":
            ok = signed_nums(ans[0]) == [0, c] and exact(ans[1], roots(b, c)) and signed_nums(ans[2]) == [h, qv]
        elif level == "core":
            ok = tp and exact(ans[1], roots(b, c - k))
        else:
            # x^2 + bx + (c - k) = 0 is the curve meeting y = k; one solution where y = p touches the curve.
            ok = exact(ans[0], roots(b, c - k)) and signed_nums(ans[1]) == [F(c) - F(b * b, 4)]
        return ok, f"curve x^2 + {b}x + {c}"
    if level == "foundational":
        ok = tp and near(ans[1], roots(b, c)) and near(ans[2], roots(b, c - k))
    elif level == "core":
        ok = tp and near(ans[1], roots(b - m, c - n))
    else:
        ok = signed_nums(ans[0]) == [b, c] and near(ans[1], roots(b - m, c - n))
    return ok, f"curve x^2 + {b}x + {c}"


# ---------------------------------------------------------------- alg-inequality-number-line


def _member(x, I):
    lo, hi = I.get("lo"), I.get("hi")
    if lo and not (x >= lo["at"] if lo["closed"] else x > lo["at"]):
        return False
    if hi and not (x <= hi["at"] if hi["closed"] else x < hi["at"]):
        return False
    return True


def _ints(test):
    return [x for x in range(-60, 61) if test(x)]


def _list(text):
    return [int(t) for t in text.replace("\u2212", "-").split(",")]


def _ineq(text):
    """An inequality answer as a test: x > 3, -2 < x \\leqslant 4, x \\geqslant -\\frac{1}{2}."""
    t = text.replace("$", "").strip()
    m = re.match(r"^(-?\d+) (<|\\leqslant) x (<|\\leqslant) (-?\d+)$", t)
    if m:
        lo, o1, o2, hi = int(m.group(1)), op_of(m.group(2)), op_of(m.group(3)), int(m.group(4))
        return lambda x: holds(lo, o1, x) and holds(x, o2, hi)
    m = re.match(r"^x (<|>|\\leqslant|\\geqslant) (.+)$", t)
    if m:
        o, k = op_of(m.group(1)), signed_nums(m.group(2))[0]
        return lambda x: holds(x, o, k)
    return None


def _same_set(f, g):
    return all(f(F(i, 4)) == g(F(i, 4)) for i in range(-240, 241))


def _drawn(text, member):
    for kind, at in re.findall(r"(open|filled) circle at (\u2212?\d+)", text):
        a = int(at.replace("\u2212", "-"))
        if member(a) != (kind == "filled") or member(F(2 * a - 1, 2)) == member(F(2 * a + 1, 2)):
            return False
    if "right" in text and not member(1000):
        return False
    if "left" in text and not member(-1000):
        return False
    return True


def alg_inequality_number_line(v, ans, level):
    tier = v["tier"]
    shown = v["shown"]

    def alg(x):
        return holds(v["al"] * x + v["be"], v["op"], v["ga"] * x + v["de"])

    if tier == "KS3":
        if level == "foundational":
            ok = all(_ineq(ans[i]) and _same_set(_ineq(ans[i]), lambda x, I=shown[i]: _member(x, I)) for i in range(2))
        elif level == "core":
            ok = _drawn(ans[0], lambda x: _member(x, v["ask"])) and _list(ans[1]) == _ints(lambda x: _member(x, v["ask"]))
        else:
            ok = _list(ans[0]) == _ints(lambda x: _member(x, shown[0]) and _member(x, shown[1]))
        return ok, "KS3"
    if tier == "F":
        if level == "foundational":
            f0, f1 = _ineq(ans[0]), _ineq(ans[1])
            ok = bool(f0 and f1) and _same_set(f0, lambda x: _member(x, shown[0])) and _same_set(f1, alg) and _drawn(ans[2], alg)
        elif level == "core":
            ok = _list(ans[0]) == _ints(lambda x: _member(x, shown[0]) and alg(x))
        else:
            # (al - ga)x op de - k with its end at the number line's end m.
            end = (shown[0].get("lo") or shown[0].get("hi"))["at"]
            k = v["de"] - (v["al"] - v["ga"]) * end
            ok = signed_nums(ans[0]) == [k]
        return ok, "F"
    if level == "foundational":
        f0 = _ineq(ans[0])
        sol = [x for x in range(-60, 61) if alg(x)]
        big = alg(1000)
        extreme = min(sol) if big else max(sol)
        ok = bool(f0) and _same_set(f0, alg) and _drawn(ans[1], alg) and signed_nums(ans[2]) == [extreme]
    elif level == "core":
        ok = _list(ans[0]) == _ints(lambda x: _member(x, shown[0]) and holds(F(v["be"] + v["al"] * x, v["m"]), v["op"], F(v["de"], v["m"])))
    else:
        # p op c - ax op2 q: the left end x = L gives q, the right end x = R gives p.
        L, R = shown[0]["lo"]["at"], shown[0]["hi"]["at"]
        ok = signed_nums(ans[0]) == [v["de"] - v["al"] * R, v["de"] - v["al"] * L]
    return ok, "H"


# ---------------------------------------------------------------- alg-inequality-regions


def _linear(expr, x, y):
    """Value of a linear expression such as 2y, x + 2y, -2x + 14, x - 3."""
    s = expr.replace(" ", "")
    total = F(0)
    for term in re.findall(r"[+-]?[^+-]+", s):
        m = re.match(r"^([+-]?)(\d*)([xy]?)$", term)
        sign = -1 if m.group(1) == "-" else 1
        if m.group(3):
            coef = int(m.group(2)) if m.group(2) else 1
            total += sign * coef * (x if m.group(3) == "x" else y)
        else:
            total += sign * int(m.group(2))
    return total


def alg_inequality_regions(v, ans, level):
    T = v["T"]

    def cross(i, x, y):
        a, b = T[i], T[(i + 1) % 3]
        return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])

    def inside(x, y, strict=(False, False, False)):
        c = [cross(i, x, y) for i in range(3)]
        if not (all(k >= 0 for k in c) or all(k <= 0 for k in c)):
            return False
        return all(not (strict[i] and c[i] == 0) for i in range(3))

    strict = tuple(v["strict"]) if level == "core" else (False, False, False)
    count = sum(1 for x in range(-30, 31) for y in range(-30, 31) if inside(x, y, strict))
    if level != "stretch" and signed_nums(ans[-1]) != [count]:
        return False, f"expected {count} points"
    if level == "core":
        return True, ""
    tests = []
    for part in ans[0].split("$, $"):
        m = re.match(r"^\$?(.*) (\\leqslant|\\geqslant|<|>) (.*?)\$?$", part)
        if not m:
            return False, "format"
        tests.append((m.group(1), op_of(m.group(2)), m.group(3)))
    for i in range(4 * (v["x0"] - 2), 4 * (v["x1"] + 2) + 1):
        for j in range(4 * (v["y0"] - 2), 4 * (v["y1"] + 2) + 1):
            x, y = F(i, 4), F(j, 4)
            mine = all(holds(_linear(l, x, y), o, _linear(r, x, y)) for l, o, r in tests)
            if mine != inside(x, y):
                return False, f"region differs at ({x}, {y})"
    return True, ""


CHECKS = {
    "alg-quadratic-formula": alg_quadratic_formula,
    "alg-perpendicular-lines": alg_perpendicular_lines,
    "alg-quadratic-graphs": alg_quadratic_graphs,
    "alg-inequality-number-line": alg_inequality_number_line,
    "alg-inequality-regions": alg_inequality_regions,
}
