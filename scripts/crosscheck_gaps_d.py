"""
Independent Python solutions for the fourth batch of new question types:
geom-loci, geom-plans-elevations, geom-congruence, geom-enlargement,
geom-similar-solids and stats-bar-charts.

Each function re-solves the question from the values it shows (read from the
exported vars) by its own route, and compares with the answers the app prints.
Loaded by crosscheck.py. Helpers are copied, since python -I puts nothing on
sys.path. Words in answers (proofs, descriptions of drawings) are not checked,
except where the answer starts with a decision (Yes / No) or a condition (SAS).
"""
import math
import re
from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction as F
from itertools import product


def q(x):
    if isinstance(x, dict) and "$q" in x:
        n, d = x["$q"].split("/")
        return F(int(n), int(d))
    return F(x)


def nums(text):
    """All numbers in an answer: \\frac{a}{b} (with a sign or a whole part) read as fractions."""
    t = text.replace("\xa0", "").replace(" ", "").replace(" ", "").replace(",", " ").replace("−", "-")
    out = []
    for m in re.finditer(r"(-)?(\d+)?\\frac\{(\d+)\}\{(\d+)\}|(-?\d+(?:\.\d+)?)", t):
        if m.group(3):
            x = int(m.group(2) or 0) + F(int(m.group(3)), int(m.group(4)))
            out.append(-x if m.group(1) else x)
        else:
            out.append(F(m.group(5)))
    return out


def round_dp(x, dp):
    x = F(x)
    return F((Decimal(x.numerator) / Decimal(x.denominator)).quantize(Decimal(1).scaleb(-dp), rounding=ROUND_HALF_UP))


def fdp(x, dp):
    """A float rounded to dp places, as an exact fraction."""
    return round_dp(F(Decimal(repr(x))), dp)


# ---------------------------------------------------------------- geom-loci


def geom_loci(v, ans, level):
    tier = v["tier"]
    if tier == "F" and level == "foundational":
        # Count the 1 m squares of the garden that are at least d from every edge.
        n = sum(1 for x in range(v["W"]) for y in range(v["H"]) if v["d"] <= x and x + 1 <= v["W"] - v["d"] and v["d"] <= y and y + 1 <= v["H"] - v["d"])
        return nums(ans[2]) == [n] and nums(ans[0]) == [v["r"]], f"{n} m²"
    if level == "core":
        A, B, C = v["A"], v["B"], v["C"]
        # The perpendicular bisector of AB: points equidistant from A and B.
        if A[0] == B[0]:
            line, val = "y", F(A[1] + B[1], 2)
        else:
            line, val = "x", F(A[0] + B[0], 2)
        ok = f"{line} =" in ans[0].replace("$", "") and nums(ans[0]) == [val]
        if tier == "F":
            P = v["P"]
            d2 = lambda X, Y: (X[0] - Y[0]) ** 2 + (X[1] - Y[1]) ** 2
            yes = d2(P, A) < d2(P, B) and d2(P, C) < v["r"] ** 2
            ok = ok and nums(ans[1]) == [val, v["r"]] and ans[2].startswith("Yes" if yes else "No")
            if "from C" in ans[2]:
                pc = math.isqrt(d2(P, C))  # P is on the same grid line as C
                ok = ok and pc * pc == d2(P, C) and nums(ans[2]) == [pc, v["r"]]
            return ok, f"{line} = {val}; {'Yes' if yes else 'No'}"
        # Length of the bisector inside the circle: a chord at distance |C - val| from the centre.
        off = abs(F(C[1] if line == "y" else C[0]) - val)
        half2 = v["r"] ** 2 - off**2
        chord = 2 * F(math.isqrt(int(half2)))
        return ok and math.isqrt(int(half2)) ** 2 == half2 and nums(ans[1]) == [chord], f"{line} = {val}; {chord} km"
    if tier == "F":
        # Rectangle 2d by L, plus two semicircles = one circle.
        area = 2 * v["d"] * v["L"] + math.pi * v["d"] ** 2
        return nums(ans[1]) == [fdp(area, 1)] and nums(ans[0])[:2] == [v["L"], 2 * v["d"]], f"{area:.1f} m²"
    if level == "foundational":
        # The field minus two quarter circles (they must not overlap: r + s < W).
        area = v["W"] * v["H"] - math.pi * (v["r"] ** 2 + v["s"] ** 2) / 4
        return v["r"] + v["s"] < v["W"] and nums(ans[1]) == [fdp(area, 1)], f"{area:.1f} m²"
    # Rail of length L along a wall: area within d on one side = Ld + ½πd². Solve by bisection.
    lo, hi = 0.0, 100.0
    for _ in range(200):
        mid = (lo + hi) / 2
        if v["L"] * mid + math.pi * mid * mid / 2 < v["target"]:
            lo = mid
        else:
            hi = mid
    return nums(ans[0]) == [fdp(lo, 2)], f"{lo:.2f} m"


# ---------------------------------------------------------------- geom-plans-elevations


def geom_plans_elevations(v, ans, level):
    tier = v["tier"]
    if level == "foundational":
        h, e = v["h"], v["e"]
        R, C = len(h), len(h[0])
        cubes = {(r, c, k) for r in range(R) for c in range(C) for k in range(h[r][c])}
        front = [max(h[r][c] for r in range(R)) for c in range(C)]
        side = [max(h[r]) for r in range(R)]
        if tier == "F":
            ok = nums(ans[0]) == [len(cubes)] and nums(ans[1]) == front and nums(ans[2])[0] == sum(side) * e * e
            return ok, f"{len(cubes)}; {front}; {sum(side) * e * e}"
        exposed = sum(1 for (r, c, k) in cubes for d in [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)] if (r + d[0], c + d[1], k + d[2]) not in cubes)
        return nums(ans[0]) == side and nums(ans[1])[0] == exposed * e * e, f"{side}; {exposed * e * e}"
    if (tier == "F" and level == "stretch") or (tier == "H" and level == "core"):
        Fv, S = v["F"], v["S"]
        R, C = len(S), len(Fv)
        # Try every set of stack heights (1 to 4 on each square) and keep the ones with these views.
        totals = []
        for hs in product(range(1, 5), repeat=R * C):
            g = [hs[r * C:(r + 1) * C] for r in range(R)]
            if [max(g[r][c] for r in range(R)) for c in range(C)] == Fv and [max(row) for row in g] == S:
                totals.append(sum(hs))
        if tier == "F":
            return nums(ans[0]) == [max(totals)], f"{max(totals)}"
        return nums(ans[0]) == [max(totals)] and nums(ans[1]) == [min(totals)], f"{max(totals)}, {min(totals)}"
    if tier == "F":
        W, Ht, a, b, D = v["W"], v["Ht"], v["a"], v["b"], v["D"]
        # Left column (W - a wide, full height) plus right part (a wide, Ht - b tall).
        area = (W - a) * Ht + a * (Ht - b)
        return nums(ans[0])[0] == area * D and nums(ans[1])[0] == W * D, f"{area * D} cm³; {W * D} cm²"
    w, wall, rise, d = F(v["w"]), F(v["wall"]), q(v["rise"]), F(v["d"])
    vol = (w * wall + w * rise / 2) * d
    slope2 = (w / 2) ** 2 + rise**2
    roof = None
    for s in [F(n, 2) for n in range(1, 200)]:
        if s * s == slope2:
            roof = 2 * s * d
    return roof is not None and nums(ans[0])[0] == vol and nums(ans[1])[0] == roof, f"{vol} m³; {roof} m²"


# ---------------------------------------------------------------- geom-congruence

CONDITIONS = {"SSS", "SAS", "ASA", "RHS"}


def geom_congruence(v, ans, level):
    tier = v["tier"]
    if tier == "F":
        if level == "foundational":
            kind = v["kind"]
            ok = ans[0].startswith(kind + ":")
            if kind == "RHS":
                third = math.isqrt(v["r"] ** 2 - v["p"] ** 2)
                return ok and third**2 == v["r"] ** 2 - v["p"] ** 2 and nums(ans[1]) == [third], f"{third} cm"
            if kind == "ASA":
                A, B = math.radians(v["angA"]), math.radians(v["angB"])
                Cc = math.pi - A - B
                per = v["c"] + fdp(v["c"] * math.sin(A) / math.sin(Cc), 1) + fdp(v["c"] * math.sin(B) / math.sin(Cc), 1)
                return ok and nums(ans[1]) == [per], f"{float(per)} cm"
            return ok and nums(ans[1]) == [v["angA"]], f"{v['angA']}°"
        if level == "core":
            # Kite: angles B and D equal (congruent triangles), the four angles add to 360.
            z = 360 - v["y"] - v["x"] - v["x"]
            return ans[0].endswith("(SSS)") and nums(ans[1]) == [z], f"{z}°"
        # Isosceles triangle split by its altitude: base 2p, height q.
        return ans[0].endswith("(RHS)") and nums(ans[1]) == [F(2 * v["p"] * v["q"], 2)], f"{v['p'] * v['q']} cm²"
    if level == "foundational":
        # PQ = AB: a3 x + b3 = a1 x + b1.
        x = F(v["b1"] - v["b3"], v["a3"] - v["a1"])
        per = (v["a1"] * x + v["b1"]) + (v["a2"] * x + v["b2"]) + v["rp"]
        return nums(ans[0]) == [x] and nums(ans[1]) == [per], f"x = {x}; {per} cm"
    if level == "core":
        return ans[0].endswith("(RHS)") and nums(ans[1]) == [v["p"] * v["q"]], f"{v['p'] * v['q']} cm²"
    # Square side p with B at the origin; E on BC with BE = q, F on CD with CF = q. X = AE ∩ BF.
    p, qq = F(v["p"]), F(v["q"])
    # A + t(E - A) = s F: t q = s p and p - t p = s q.
    s = p * qq / (p * p + qq * qq)
    bx2 = s * s * (p * p + qq * qq)
    got = nums(ans[2])[0]
    return ans[0].endswith("(SAS)") and got * got == bx2, f"BX² = {bx2}"


# ---------------------------------------------------------------- geom-enlargement


def geom_enlargement(v, ans, level):
    tier = v["tier"]
    k = F(v["kn"], v["kd"])
    C = [F(c) for c in v["C"]]
    A = [[F(c) for c in pt] for pt in v["A"]]
    image = lambda P, kk=k, CC=C: [CC[0] + kk * (P[0] - CC[0]), CC[1] + kk * (P[1] - CC[1])]

    def area(pts):
        return abs(sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))) / 2

    if level == "foundational":
        P = image(A[0])
        B = [image(X) for X in A]
        ok = nums(ans[0]) == P and nums(ans[1]) == [c for X in B for c in X]
        if tier == "F":
            per = sum(abs(B[i][0] - B[(i + 1) % len(B)][0]) + abs(B[i][1] - B[(i + 1) % len(B)][1]) for i in range(len(B)))
            return ok and nums(ans[2]) == [per], f"{P}; perimeter {per}"
        return ok and nums(ans[2]) == [area(B)], f"{P}; area {area(B)}"
    if tier == "F" and level == "core":
        return nums(ans[0]) == C and nums(ans[1]) == image(A[1]), f"centre {C}; {image(A[1])}"
    if tier == "F":
        return nums(ans[0]) == [k] and nums(ans[1]) == C and nums(ans[2]) == image(A[2]), f"k = {k}; {C}; {image(A[2])}"
    if level == "core":
        # The area ratio gives k², the image is upside down so k < 0.
        k2 = area([image(X) for X in A]) / area(A)
        kk = -next(F(n, d) for d in range(1, 5) for n in range(1, 13) if F(n, d) ** 2 == k2)
        return nums(ans[0]) == [kk] and nums(ans[1]) == image(A[0], kk), f"k = {kk}; {image(A[0], kk)}"
    k2 = F(v["k2n"], v["k2d"])
    C2 = [F(c) for c in v["C2"]]
    both = lambda P: image(image(P), k2, C2)
    # The centre of the single enlargement is the point that stays put: solve x = both(x) coordinate-wise.
    o = both([F(0), F(0)])
    kk = k * k2
    centre = [o[i] / (1 - kk) for i in range(2)]
    return nums(ans[0]) == [kk] and nums(ans[1]) == centre and both(centre) == centre, f"k = {kk}; centre {centre}"


# ---------------------------------------------------------------- geom-similar-solids


def cube_root(x):
    """Exact cube root of a fraction of small whole numbers."""
    for d in range(1, 50):
        for n in range(1, 50):
            if F(n, d) ** 3 == x:
                return F(n, d)
    return None


def geom_similar_solids(v, ans, level):
    p, qq = v["p"], v["q"]
    if level == "foundational":
        # Volumes of A (small) and B (large) are shown; the length factor is the cube root of their ratio.
        vBig = v["vSmall"] * F(p, qq) ** 3
        k = cube_root(vBig / v["vSmall"])
        return nums(ans[0])[0] == k * v["hSmall"] and nums(ans[1])[0] == v["aBig"] / k**2, f"{k * v['hSmall']} cm; {v['aBig'] / k ** 2} cm²"
    if level == "core":
        mBig = v["vSmall"] * F(p, qq) ** 3
        k = cube_root(mBig / v["vSmall"])
        paint = v["paint"] * k * k
        cost = paint / 1000 * v["priceP"] / 100
        return nums(ans[0])[0] == paint and nums(ans[1])[0] == cost, f"{paint} ml; £{float(cost):.2f}"
    if v["kind"] == "jugs":
        # Small capacity s: s (p/q)³ - s = diff.
        s = F(v["diff"]) / (F(p, qq) ** 3 - 1)
        return nums(ans[0])[0] == s, f"{s} cm³"
    water = F(v["full"]) * F(v["depth"], v["hSmall"]) ** 3
    return nums(ans[0])[0] == v["full"] - water, f"{v['full'] - water} ml"


# ---------------------------------------------------------------- stats-bar-charts


# What the charts show: the bars of the composite charts and the two groups of the dual charts, in the order the app uses.
COMPOSITE_BARS = [["Year 7", "Year 8", "Year 9"], ["Friday", "Saturday", "Sunday"], ["Week 1", "Week 2", "Week 3"]]
GROUP_NAMES = [("boys", "girls"), ("Year 10 students", "Year 11 students")]


def pct(n, d):
    return F(n) * 100 / F(d)


def stats_bar_charts(v, ans, level):
    tier = v["tier"]
    if level == "foundational":
        sym = [F(s).limit_denominator(4) for s in v["sym"]]
        if tier == "F":
            k = v["k"]
            return nums(ans[0]) == [sym[v["i1"]] * k] and nums(ans[1]) == [sym[v["miss"]]] and nums(ans[2]) == [sum(sym) * k], f"{sym[v['i1']] * k}; {sum(sym) * k}"
        key = F(v["N"]) / sum(sym)
        return nums(ans[0]) == [key] and nums(ans[1]) == [sym[v["i1"]] * key] and nums(ans[2]) == [pct(sym[v["i2"]] * key, v["N"])], f"key {key}"
    if level == "core" and tier == "F":
        a, miss, N = v["a"], v["miss"], v["N"]
        missing = N - sum(x for i, x in enumerate(a) if i != miss)
        return nums(ans[0]) == [missing] and nums(ans[2]) == [F(a[v["i1"]], N)] and "\\frac" in ans[2], f"{missing}; {F(a[v['i1']], N)}"
    if level == "core":
        comp = v["comp"]
        i1, i2, i3, sec = v["i1"], v["i2"], v["i3"], v["miss"]
        j = (i1 + 1) % 3
        yes = F(comp[i1][i3], sum(comp[i1])) > F(comp[j][i3], sum(comp[j]))
        bars = COMPOSITE_BARS[v["ctx"]]
        said = nums(bars[i1]) + [comp[i1][i3], sum(comp[i1]), pct(comp[i1][i3], sum(comp[i1]))] + nums(bars[j]) + [comp[j][i3], sum(comp[j]), pct(comp[j][i3], sum(comp[j]))]
        ok = nums(ans[0]) == [comp[i1][sec]] and nums(ans[1]) == [pct(comp[i2][i3], sum(comp[i2]))] and ans[2].startswith("Yes" if yes else "No") and nums(ans[2]) == said
        return ok, f"{comp[i1][sec]}; {pct(comp[i2][i3], sum(comp[i2]))}%; {'Yes' if yes else 'No'}"
    a, b = v["a"], v["b"]
    if tier == "F":
        i1, i2, i3 = v["i1"], v["i2"], v["i3"]
        says_a = a[i3] > b[i3]
        yes = (F(a[i3], sum(a)) > F(b[i3], sum(b))) == says_a
        g0, g1 = GROUP_NAMES[v["ctx"] % 2]
        said = [a[i3], sum(a)] + nums(g0) + [pct(a[i3], sum(a)), b[i3], sum(b)] + nums(g1) + [pct(b[i3], sum(b))]
        bigger = g0 if F(a[i3], sum(a)) > F(b[i3], sum(b)) else g1
        ok = nums(ans[0]) == [b[i1] - a[i1]] and nums(ans[1]) == [F(b[i2], a[i2] + b[i2])] and ans[2].startswith("Yes" if yes else "No") and nums(ans[2]) == said + nums(bigger)
        return ok, f"{b[i1] - a[i1]}; {F(b[i2], a[i2] + b[i2])}; {'Yes' if yes else 'No'}"
    miss, i1, N = v["miss"], v["i1"], v["N"]
    # The second group's bars shown (all but the missing one) must leave room for the missing bar.
    g = F(a[miss], sum(a)) * N
    shown = sum(x for i, x in enumerate(b) if i != miss)
    both = a[i1] + (g if i1 == miss else b[i1])
    return shown + g == N and nums(ans[0]) == [g] and nums(ans[1]) == [pct(both, sum(a) + N)], f"{g}; {pct(both, sum(a) + N)}%"


CHECKS = {
    "geom-loci": geom_loci,
    "geom-plans-elevations": geom_plans_elevations,
    "geom-congruence": geom_congruence,
    "geom-enlargement": geom_enlargement,
    "geom-similar-solids": geom_similar_solids,
    "stats-bar-charts": stats_bar_charts,
}
