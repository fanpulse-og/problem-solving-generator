"""
Independent Python solutions for the KS3 / Foundation / Higher versions of
group 3's templates (alg-rule-reverse, alg-sequence-explain,
alg-shape-expressions, alg-simultaneous-context, alg-straight-line,
alg-travel-graph, geom-bearings, geom-sectors, geom-similarity).

Each function re-solves the question from its given values with exact
fractions (math only for trig and pi) and compares with the answers the app
shows. Loaded by crosscheck.py, whose CHECKS these entries override.
Helpers are copied from crosscheck.py, since python -I puts nothing on sys.path.
"""
import math
import re
from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction as F


def q(x):
    if isinstance(x, dict) and "$q" in x:
        n, d = x["$q"].split("/")
        return F(int(n), int(d))
    return F(x)


def nums(text):
    """All numbers in an answer, with \\frac{a}{b} and mixed numbers read as fractions."""
    t = text.replace("\xa0", "").replace(" ", "").replace(",", " ")
    out = []
    for m in re.finditer(r"(\d+)?\\frac\{(\d+)\}\{(\d+)\}|(\d+(?:\.\d+)?)", t):
        if m.group(2):
            whole = int(m.group(1) or 0)
            out.append(whole + F(int(m.group(2)), int(m.group(3))))
        else:
            out.append(F(m.group(4)))
    return out


def signed_nums(text):
    t = text.replace("−", "-").replace(" ", "")
    out = []
    for m in re.finditer(r"(-?)\\frac\{(\d+)\}\{(\d+)\}|(-?\d+(?:\.\d+)?)", t):
        if m.group(2):
            out.append((-1 if m.group(1) else 1) * F(int(m.group(2)), int(m.group(3))))
        else:
            out.append(F(m.group(4)))
    return out


def last_num(text):
    return nums(text)[-1]


def round_dp(x, dp):
    if isinstance(x, F):
        return F((Decimal(x.numerator) / Decimal(x.denominator)).quantize(Decimal(1).scaleb(-dp), rounding=ROUND_HALF_UP))
    return F(Decimal(repr(float(x))).quantize(Decimal(1).scaleb(-dp), rounding=ROUND_HALF_UP))


def round_sf(x, sf):
    mag = math.floor(math.log10(abs(x)))
    return round_dp(x, sf - 1 - mag) if sf - 1 - mag >= 0 else F(round(x / 10 ** (mag - sf + 1)) * 10 ** (mag - sf + 1))


def isqrt_exact(x):
    x = F(x)
    n, d = math.isqrt(x.numerator), math.isqrt(x.denominator)
    return F(n, d) if n * n == x.numerator and d * d == x.denominator else None


def hm(text):
    """'3 hours 35 minutes' / '45 minutes' / '2 hours' -> minutes."""
    h = re.search(r"(\d+) hour", text)
    m = re.search(r"(\d+) minute", text)
    return (int(h.group(1)) * 60 if h else 0) + (int(m.group(1)) if m else 0)


def clk(m):
    return f"{int(m) // 60 % 24:02d} {int(m) % 60:02d}"


def comp(d, b):
    return d * math.sin(math.radians(b)), d * math.cos(math.radians(b))


def brg_of(e, n):
    """Bearing of the direction (east e, north n)."""
    return math.degrees(math.atan2(e, n)) % 360


# ---------------------------------------------------------------- alg-rule-reverse


def alg_rule_reverse(v, ans, level):
    tier = v.get("tier", "F")
    rate, fixed = F(v["rate"]), F(v["fixed"])
    x1, x2 = q(v["x1"]), q(v["x2"])
    out = lambda x: rate * x + fixed  # noqa: E731
    if tier == "F":
        if level == "stretch":
            a, b = q(v["known"][0]), q(v["known"][1])
            r = (out(b) - out(a)) / (b - a)
            f = out(a) - r * a
            expect = r * x2 + f
            if v["kind"] == "cook":
                return hm(ans[0]) == expect if "hour" in ans[0] else nums(ans[0])[0] == expect, f"expected {expect} minutes"
            return last_num(ans[0]) == expect, f"expected {expect}"
        ok = nums(ans[0])[0] == out(x1)
        expect = math.floor((v["budget"] - fixed) / rate) if v["kind"] == "hire" and level == "core" else (out(x2) - fixed) / rate
        return ok and nums(ans[1])[0] == expect, f"expected {out(x1)} and {expect}"
    if tier == "KS3":
        if level == "foundational":
            want = [rate * n + fixed for n in v["table"]]
            return nums(ans[0]) == want and nums(ans[1])[0] == (out(x2) - fixed) / rate, f"table {want}"
        if level == "core":
            m = re.fullmatch(r"\$C = (\d+)n \+ (\d+)\$", ans[0])
            return bool(m) and (F(m.group(1)), F(m.group(2))) == (rate, fixed) and nums(ans[1])[0] == (out(x2) - fixed) / rate, "formula"
        a, b = q(v["known"][0]), q(v["known"][1])
        A, B = out(a), out(b)
        r = (B - A) / (b - a)
        f = A - r * a
        return [nums(x)[0] for x in ans] == [r, f, r * x2 + f], f"rule {r}, {f}"
    # Higher
    if level == "core":
        a, f, b, g = v["rate"], v["fixed"], v["rateB"], v["fixedB"]
        n = next(k for k in range(1, 200) if a * k + f < b * k + g)
        return nums(ans[0])[0] == n, f"least n {n}"
    T = out(x2)
    if level == "foundational":
        m = re.search(r"T - (\d+)\}\{(\d+)\}", ans[0])
        ok = bool(m) and (T - int(m.group(1))) / int(m.group(2)) == x2
        return ok and nums(ans[1])[0] == (T - fixed) / rate, "subject"
    a, b = q(v["known"][0]), q(v["known"][1])
    A, B = out(a), out(b)
    r = (B - A) / (b - a)
    f = A - r * a
    return nums(ans[0])[0] == (T - f) / r, f"weight {(T - f) / r}"


# ---------------------------------------------------------------- alg-sequence-explain


def parse_linear_n(t, var="n"):
    """'$3n - 1$', '$32 - 6n$', '$-6n - 5$' -> (d, c) with nth term d*n + c."""
    s = t.replace("$", "").replace("−", "-").replace(" ", "")
    m = re.fullmatch(r"(-?\d*)" + var + r"([+-]\d+)?", s)
    if m:
        d = int(m.group(1)) if m.group(1) not in ("", "-") else (-1 if m.group(1) == "-" else 1)
        return d, int(m.group(2) or 0)
    m = re.fullmatch(r"(-?\d+)-(\d*)" + var, s)
    return -int(m.group(2) or 1), int(m.group(1))


def ordinal(n):
    return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"


def snum(text):
    return signed_nums(text.replace("$", ""))


def alg_sequence_explain(v, ans, level):
    tier = v.get("tier", "F")
    s, d = v["start"], v["diff"]
    terms = [s + (n - 1) * d for n in range(1, 400)]
    if tier == "F":
        if v["notTerm"] in terms:
            return False, "notTerm is a term"
        if level == "foundational":
            return nums(ans[0])[0] == terms[5] and nums(ans[2])[0] == terms[v["nth"] - 1] and ans[1] == f"Add {d} to the previous term", "next/nth term"
        if level == "core":
            dd, c = parse_linear_n(ans[0])
            ok = dd == d and c == s - d
            if "whole number" in ans[1]:
                ok = ok and nums(ans[1])[-1] == F(v["notTerm"] - (s - d), d)
            else:
                m2 = re.match(r"All the terms are (odd|even) numbers, but (\d+) is (odd|even)\.", ans[1])
                ok = ok and bool(m2) and d % 2 == 0 and m2.group(1) == ("odd" if s % 2 else "even") and int(m2.group(2)) == v["notTerm"] and m2.group(3) == ("odd" if v["notTerm"] % 2 else "even")
            return ok, "nth term / explanation"
        usable = [t for t in terms if t <= v["sticks"]]
        got = nums(ans[0])
        return got[0] == len(usable) and got[1] == v["sticks"] - usable[-1], "sticks"
    first_neg = next(t for t in terms if t < 0) if d < 0 else None
    if tier == "KS3":
        if level == "foundational":
            return snum(ans[0]) == [terms[5], terms[6]] and snum(ans[1]) == [first_neg], f"first negative {first_neg}"
        if level == "core":
            dd, c = parse_linear_n(ans[1])
            N = s + (v["ask"] - 1) * d
            n = F(N - c, dd)
            return nums(ans[0])[0] == terms[v["nth"] - 1] and (dd, c) == (d, s - d) and nums(ans[2])[0] == n, "pattern"
        # Solve a1 + (n-1)d1 = b1 - (n-1)d2 for n.
        n = 1 + F(v["b1"] - s, d + v["d2"])
        val = s + (n - 1) * d
        return nums(ans[0]) == [n, val], f"meet at {n}, {val}"
    if level == "foundational":
        dd, c = parse_linear_n(ans[0])
        n = math.floor(F(c, -dd)) + 1
        return (dd, c) == (d, s - d) and snum(ans[1]) == [dd * n + c], "first negative"
    if level == "core":
        p1, p2 = v["pos"]
        t1, t2 = s + (p1 - 1) * d, s + (p2 - 1) * d
        dd = F(t2 - t1, p2 - p1)
        c = t1 - p1 * dd
        n = F(v["notTerm"] - c, dd)
        ok = parse_linear_n(ans[0]) == (dd, c)
        if n.denominator == 1 and n > 0:
            ok = ok and ans[1] == f"Yes: it is the {ordinal(int(n))} term"
        else:
            ok = ok and ans[1].startswith("No")
        return ok, f"n = {n}"
    c = s - d
    k = F(v["sticks"] - 2 * c, 3 * d)
    return nums(ans[0]) == [k], f"k = {k}"


# ---------------------------------------------------------------- alg-shape-expressions


def solve_x(eq):
    """The unique positive whole number x with eq(x) true, by search."""
    xs = [x for x in range(1, 200) if eq(x)]
    return xs[0] if len(xs) == 1 else None


def alg_shape_expressions(v, ans, level):
    tier = v.get("tier", "F")
    g = v
    if tier == "F":
        x = g["x"]
        if level == "foundational":
            return ans[0] == f"$x = {x}$" and nums(ans[1])[0] == (g["a"] * x + g["b"]) * (x + g["d"]), "rectangle"
        if level == "core":
            return 6 * x + g["p"] + g["q"] - g["r"] == 4 * (x + g["s"]) and nums(ans[0])[0] == (x + g["s"]) ** 2, "square"
        R, S = (2 * x + g["u"]) * (x - g["w"]), (x + g["t"]) ** 2
        return ("rectangle" if R > S else "square") in ans[0] and nums(ans[0])[0] == abs(R - S), f"{R} vs {S}"
    if tier == "KS3":
        if level == "foundational":
            k = g["p"] + g["q"]
            P = 4 * g["x"] + k
            x = F(P - k, 4)
            return ans[0] == f"$4x + {k}$" and nums(ans[1]) == [x], f"x = {x}"
        if level == "core":
            x = F(4 * g["s"] - 3 * g["p"], 2)  # 3(2x + p) = 4(x + s)
            return ans[0] == f"$6x + {3 * g['p']}$" and nums(ans[1])[0] == x + g["s"], f"side {x + g['s']}"
        a, u = g["a"], g["u"]
        P = 2 * ((a + 1) * g["x"] + u)
        w = F(P - 2 * u, 2 * a + 2)
        return nums(ans[0])[0] == w * (a * w + u), "area"
    if level == "foundational":
        b, d = g["b"], g["d"]
        P = 2 * (3 * g["x"] + b + d)
        x = F(P - 2 * b - 2 * d, 6)
        co = signed_nums(ans[0].split("=")[1])  # 2, 2, k, m from 2x^2 + kx + m
        ok = co == [2, 2, 2 * d + b, b * d]
        return ok and nums(ans[1])[0] == (2 * x + b) * (x + d), "area"
    if level == "core":
        t, u, w, N = g["t"], g["u"], g["w"], g["area"]
        x = solve_x(lambda z: z > w and (z + t) ** 2 - (z + u) * (z - w) == N)
        return x is not None and nums(ans[0])[0] == 4 * (x + t), f"x = {x}"
    u, w, A = g["u"], g["w"], g["area"]
    # Quadratic formula on 2x^2 + (u - 2w)x - (uw + A) = 0, positive root.
    B, C = u - 2 * w, -(u * w + A)
    disc = B * B - 8 * C
    r = math.isqrt(disc)
    if r * r != disc:
        return False, "not a perfect square"
    x = F(-B + r, 4)
    return nums(ans[0])[0] == 2 * (2 * x + u) + 2 * (x - w), f"x = {x}"


# ---------------------------------------------------------------- alg-simultaneous-context


def pounds_of(text):
    """Every £ amount in a line, in pence."""
    return [int(F(m.replace("\xa0", "")) * 100) for m in re.findall(r"£([\d.\xa0]+\d)", text)]


def alg_simultaneous_context(v, ans, level):
    x, y = v["x"], v["y"]
    if v.get("tier", "F") == "F":
        if level == "stretch":
            N, T = v["n1"] + v["n2"], v["n1"] * x + v["n2"] * y
            return nums(ans[0])[0] == F(T - x * N, y - x), "count"
        (a1, b1), (a2, b2) = v["e1"], v["e2"]
        t1, t2 = a1 * x + b1 * y, a2 * x + b2 * y
        det = a1 * b2 - a2 * b1
        got = [n for a in ans for n in nums(a)]
        return got == [F(t1 * b2 - t2 * b1, det) / 100, F(a1 * t2 - a2 * t1, det) / 100], "prices"
    if level == "foundational":
        a, b = v["e1"]
        d, T = x - y, a * x + b * y
        yy = F(T - a * d, a + b)
        return pounds_of(ans[0]) == [yy] and pounds_of(ans[1]) == [yy + d], f"cake {yy}"
    if level == "core":
        (a1, b1), (a2, b2) = v["e1"], v["e2"]
        t1, t2 = a1 * x + b1 * y, a2 * x + b2 * y
        # Eliminate x instead of y this time.
        yy = F(a2 * t1 - a1 * t2, a2 * b1 - a1 * b2)
        xx = (t1 - b1 * yy) / a1
        c, e = v["want"]
        cost = c * xx + e * yy
        return ans[0].startswith("Yes" if cost <= v["budget"] else "No") and pounds_of(ans[0]) == [cost], f"cost {cost}"
    N, D = v["n1"] + v["n2"], v["n1"] * x - v["n2"] * y
    c = F(x * N - D, x + y)
    return nums(ans[0])[0] == N - c, f"a = {N - c}"


# ---------------------------------------------------------------- alg-straight-line


def line_of(t):
    """'$y = -\\frac{1}{4}x - 6$' -> (gradient, intercept)."""
    s = t.replace("$", "").replace(" ", "").replace("y=", "")
    m = re.fullmatch(r"(-?)(\\frac\{\d+\}\{\d+\}|\d*)x(?:([+-])(\\frac\{\d+\}\{\d+\}|\d+))?", s)
    if not m:
        return None
    val = lambda x: signed_nums(x)[0] if x else F(1)  # noqa: E731
    g = val(m.group(2)) * (-1 if m.group(1) else 1)
    c = val(m.group(4)) * (-1 if m.group(3) == "-" else 1) if m.group(3) else F(0)
    return g, c


def alg_straight_line(v, ans, level):
    A, B, tier = v["A"], v["B"], v["tier"]
    t = ans[0]
    if tier == "H" and level == "foundational":
        b, c, (px, py) = v["b"], v["c"], v["P"]
        g = F(-1, b)
        return line_of(t) == (g, py - g * px), "perpendicular"
    if tier == "KS3":
        b, c = v["b"], v["c"]
        if level == "foundational":
            x, y = v["R"]
            on = b * x + c == y
            return signed_nums(ans[0]) == [b] and signed_nums(ans[1]) == [0, c] and ans[2].startswith("Yes" if on else "No"), "read off"
        if level == "core":
            (px, py), (k, r) = v["P"], v["R"]
            cc = py - b * px
            return line_of(t) == (b, cc) and signed_nums(ans[1]) == [F(r - cc, b)], "core"
        g = F(B[1] - A[1], B[0] - A[0])
        return signed_nums(ans[0]) == [g] and line_of(ans[1]) == (g, A[1] - g * A[0]) and line_of(ans[2]) == (g, c), "stretch"
    if level == "foundational":
        lc = line_of(t)
        return lc is not None and all(lc[0] * x + lc[1] == y for x, y in (A, B)), "line"
    if level == "core":
        a, b = v["a"], v["b"]
        P, R = v["P"], v["R"]
        g = F(b, a)
        c = P[1] - g * P[0]
        yR = g * R[0] + c
        on = yR == R[1]
        want = [g] + ([c] if c != 0 else []) + [R[0], yR] + ([] if on else [R[1]])
        return t.startswith("Yes" if on else "No") and signed_nums(t) == want, f"want {want}"
    m = F(B[1] - A[1], B[0] - A[0])
    xy = signed_nums(t)
    if tier == "H":
        Mx, My = F(A[0] + B[0], 2), F(A[1] + B[1], 2)
        return xy == [0, My + Mx / m], "perp bisector"
    return xy == [A[0] - F(A[1]) / m, 0], "x-intercept"


# ---------------------------------------------------------------- alg-travel-graph


def alg_travel_graph(v, ans, level):
    h = v.get("h")
    if v.get("tier") == "H":
        if h["kind"] == "meet":
            # Solve vA t + vB (t - late) = 60 d for t in minutes.
            tm = F(60 * h["d"] + h["vB"] * h["late"], h["vA"] + h["vB"])
            x = h["vA"] * tm / 60
            return tm.denominator == 1 and ans[0] == clk(v["start"] + int(tm)) and nums(ans[1]) == [x], f"meet {tm}, {x}"
        if h["kind"] == "last":
            d1 = F(h["v1"] * h["m1"], 60)
            hours_left = F(h["D"], h["S"]) - F(h["m1"] + h["stop"], 60)
            want = (h["D"] - d1) / hours_left
            return nums(ans[0]) == [want], f"last part {want}"
        k, up = h["k"], h["up"]
        dist = (lambda t: k * t * t) if up else (lambda t: k * (20 * t - t * t))
        chord = F(dist(h["a2"]) - dist(h["a1"]), h["a2"] - h["a1"])
        s = F(dist(h["a"] + 1) - dist(h["a"] - 1), 2)  # symmetric chord: exact for a parabola
        lo, hi = math.floor(s * F(9, 10)), math.ceil(s * F(11, 10))
        ok = nums(ans[0]) == [chord] and nums(ans[1]) == [s, lo, hi] and ans[2].startswith("Speeding" if up else "Slowing")
        return ok, f"{chord}, {s} ({lo}-{hi})"
    d = F(v["d"]).limit_denominator(2)
    v1 = d / v["t1"] * 60
    v3 = d / v["t3"] * 60
    if level == "foundational":
        got = [nums(x)[0] for x in ans]
        return got == [v["stay"], v1 * v["at"] / 60, v1], "reading"
    if level == "core":
        return ans[0].startswith("On the way there" if v1 > v3 else "On the way home") and nums(ans[0])[:2] == [v1, v3], f"{v1} vs {v3}"
    arrive = v["late"] + d / v["vb"] * 60
    leaves = v["t1"] + v["stay"]
    times = re.findall(r"\d\d \d\d", ans[0])
    return ans[0].startswith("Yes" if arrive < leaves else "No") and times == [clk(v["start"] + arrive), clk(v["start"] + leaves)], "times"


# ---------------------------------------------------------------- geom-bearings


def geom_bearings(v, ans, level):
    tier = v.get("tier")
    if tier == "H" and level == "foundational":
        # Law of sines in triangle ABC is not needed: place B and C on a unit circle about A.
        eb, nb = comp(1, v["b1"])
        ec, nc = comp(1, v["b2"])
        want = round(brg_of(ec - eb, nc - nb)) % 360
        return ans == [f"{want:03d}°"], f"expected {want}"
    if tier == "F" and level == "core":
        # Angle at B between B->A and B->C, from the cosine of the difference of bearings.
        back = (v["b1"] + 180) % 360
        ang = math.degrees(math.acos(math.cos(math.radians(back - v["b2"]))))
        return abs(nums(ans[0])[0] - F(ang).limit_denominator(1000)) < F(1, 10 ** 6) or float(nums(ans[0])[0]) == round(ang, 6), f"angle {ang}"
    if tier == "F" and level == "stretch":
        E = v["d1"] if v["b1"] == 90 else -v["d1"]
        N = v["d2"] if v["b2"] == 0 else -v["d2"]
        dist = math.sqrt(E * E + N * N)
        b = round(brg_of(E, N)) % 360
        return nums(ans[0])[0] == round_dp(dist, 1) and ans[1] == f"{b:03d}°", f"{dist:.3f}, {b}"
    if level == "foundational":
        want = [f"{(b + 180) % 360:03d}°" for b in (v["b1"], v["b2"])]
        return ans == want, f"expected {want}"
    if level == "core":
        e, n = comp(v["d1"], v["b1"])
        return nums(ans[0])[0] == round_dp(abs(e), 1) and nums(ans[1])[0] == round_dp(abs(n), 1), "components"
    e1, n1 = comp(v["d1"], v["b1"])
    e2, n2 = comp(v["d2"], v["b2"])
    E, N = e1 + e2, n1 + n2
    dist = math.hypot(E, N)
    b = round(brg_of(-E, -N)) % 360
    return nums(ans[0])[0] == round_dp(dist, 1) and ans[1] == f"{b:03d}°", f"{dist:.2f}, {b}"


# ---------------------------------------------------------------- geom-sectors


def geom_sectors(v, ans, level):
    r, ang, tier = v["r"], v["angle"], v.get("tier")
    if tier == "H" and level == "foundational":
        theta = F(v["given"] * 360, r * r)  # (theta/360) pi r^2 = k pi
        arc_k = theta * r / 180  # arc = (theta/360) 2 pi r = arc_k pi
        got = nums(ans[1].replace("\\pi", " "))
        return nums(ans[0]) == [theta] and got == [arc_k, 2 * r], f"{theta}, {arc_k}pi + {2 * r}"
    if tier == "H" and level == "core":
        th = math.radians(ang)
        seg = r * r / 2 * (th - math.sin(th))  # sector minus triangle in radians
        return nums(ans[0])[0] == round_sf(seg, 3), f"segment {seg:.4f}"
    if level == "foundational":
        A = ang / 360 * math.pi * r * r
        P = ang / 360 * 2 * math.pi * r + 2 * r
        return nums(ans[0])[0] == round_dp(A, 1) and nums(ans[1])[0] == round_dp(P, 1), "area/perimeter"
    if level == "core":
        n = math.ceil((v["a"] * v["b"] - math.pi * r * r / 4) / v["cover"])
        return nums(ans[0])[0] == n, f"expected {n}"
    if tier == "H":
        rr = math.sqrt(v["given"] * 360 / (math.pi * ang))
        return nums(ans[0])[0] == round_sf(ang / 360 * 2 * math.pi * rr + 2 * rr, 3), "perimeter"
    return nums(ans[0])[0] == round(v["given"] / (2 * math.pi * r) * 360), "angle"


CHECKS = {
    "geom-sectors": geom_sectors,
    "geom-bearings": geom_bearings,
    "alg-travel-graph": alg_travel_graph,
    "alg-straight-line": alg_straight_line,
    "alg-rule-reverse": alg_rule_reverse,
    "alg-sequence-explain": alg_sequence_explain,
    "alg-shape-expressions": alg_shape_expressions,
    "alg-simultaneous-context": alg_simultaneous_context,
}
