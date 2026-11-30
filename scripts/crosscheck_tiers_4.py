"""Cross-check for tier group 4 (KS3 / Foundation / Higher versions of eight geometry templates).

Loaded by scripts/crosscheck.py; these entries replace the old functions there. Helpers are copied
from crosscheck.py (python -I puts nothing on sys.path). Each function re-solves the question from
the given values only, with exact fractions where the answer is exact.
"""
import math
import re
from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction as F


def q(x):
    """Rational from the export ({"$q": "n/d"}) or a plain number."""
    if isinstance(x, dict) and "$q" in x:
        n, d = x["$q"].split("/")
        return F(int(n), int(d))
    return F(x)


def nums(text):
    """All numbers in an answer, with \\frac{a}{b} and mixed numbers read as fractions."""
    t = text.replace(" ", "").replace(",", " ")
    out = []
    for m in re.finditer(r"(\d+)?\\frac\{(\d+)\}\{(\d+)\}|(\d+(?:\.\d+)?)", t):
        if m.group(2):
            whole = int(m.group(1) or 0)
            out.append(whole + F(int(m.group(2)), int(m.group(3))))
        else:
            out.append(F(m.group(4)))
    return out


def last_num(text):
    return nums(text)[-1]


def round_dp(x, dp):
    return F(Decimal(str(float(x) if not isinstance(x, F) else x.numerator / x.denominator)).quantize(Decimal(1).scaleb(-dp), rounding=ROUND_HALF_UP)) if not isinstance(x, F) else F(
        (Decimal(x.numerator) / Decimal(x.denominator)).quantize(Decimal(1).scaleb(-dp), rounding=ROUND_HALF_UP)
    )


def round_sf(x, sf):
    mag = math.floor(math.log10(abs(x)))
    return round_dp(x, sf - 1 - mag) if sf - 1 - mag >= 0 else F(round(x / 10 ** (mag - sf + 1)) * 10 ** (mag - sf + 1))


def close(a, b, tol=F(0)):
    return abs(F(a) - F(b)) <= tol


# ---------------------------------------------------------------- original (Foundation) versions


def _old_geom_isosceles_area(v, ans, level):
    b = float(q(v["base"]))
    if level == "foundational":
        s = float(q(v["side"]))
        h = math.sqrt(s * s - (b / 2) ** 2)
        return close(nums(ans[0])[0], F(h).limit_denominator(1000)) and close(nums(ans[1])[0], F(b * h / 2).limit_denominator(1000)), "found"
    if level == "core":
        P = float(q(v["perimeter"]))
        s = (P - b) / 2
        A = b / 2 * math.sqrt(s * s - (b / 2) ** 2)
        expect = round_sf(A, 3) if v["calc"] == "calc" else F(A).limit_denominator(1000)
        return nums(ans[0])[0] == expect, f"expected {float(expect)}"
    A = float(q(v["area"]))
    h = 2 * A / b
    per = 2 * math.hypot(b / 2, h) + b
    expect = round_sf(per, 3) if v["calc"] == "calc" else F(per).limit_denominator(1000)
    return nums(ans[0])[0] == expect, f"expected {float(expect)}"


def _old_geom_paint_floor(v, ans, level):
    W, H, T, cover = q(v["W"]), q(v["H"]), q(v["T"]), q(v["cover"])
    area = W * H + T * H / 2
    tins = math.ceil(area * v["coats"] / cover)
    cost = F(tins * v["priceP"], 100)
    if level == "foundational":
        return nums(ans[0])[0] == area and nums(ans[1])[0] == tins, f"area {area}, tins {tins}"
    if level == "stretch":
        yes = cost <= F(v["budgetP"], 100)
        n = nums(ans[0])
        return ans[0].startswith("Yes" if yes else "No") and n[0] == tins and n[1] == cost and n[2] == F(v["budgetP"], 100), f"cost {cost}"
    return nums(ans[0])[0] == cost, f"expected £{float(cost):.2f}"


def _old_geom_parallel_angles(v, ans, level):
    a, b = v["a"], v["b"]
    if level == "stretch":
        # 180 − (3x + c1) + (x + c2) + (x + c3) = 180  →  x = c2 + c3 − c1
        x = v["c2"] + v["c3"] - v["c1"]
        n = nums(ans[0])
        return n[0] == x + v["c3"] and n[1] == x, "stretch angle"
    if level == "foundational":
        return nums(ans[0])[0] == 180 - a and nums(ans[2])[0] == b and ans[1] == "Angles on a straight line add up to 180°" and ans[3] == "Alternate angles are equal", "x and y"
    return nums(ans[0])[0] == a - b, "x"


def _old_geom_polygon_algebra(v, ans, level):
    S = (v["sides"] - 2) * 180
    k = sum(a[0] for a in v["angles"])
    c = sum(a[1] for a in v["angles"])
    x = F(S - c, k)
    if level == "stretch":
        return nums(ans[0])[0] == max(a[0] * x + a[1] for a in v["angles"]), "largest angle"
    ok = nums(ans[0])[0] == x
    if level == "foundational":
        ok = ok and ans[1] == "Angles in a quadrilateral add up to 360°"
    return ok, f"expected x = {x}"


def _old_geom_pressure_density(v, ans, level):
    got = nums(ans[0])[0]
    if level == "foundational":
        want = q(v["force"]) / (q(v["len"]) * q(v["wid"]))
        return got == want, f"expected {want}"
    if level == "core":
        p_ = q(v["force"]) / (q(v["len"]) * q(v["wid"]))
        want = q(v["force"]) / p_ / q(v["len"])
        return got == want, f"expected {want}"
    if v["tier"] == "H":
        m1, d1, m2, D = q(v["m1"]), q(v["d1"]), q(v["m2"]), q(v["D"])
        d2 = m2 / ((m1 + m2) / D - m1 / d1)
        return got == round_sf(float(d2), 3), f"expected {float(d2):.4g}"
    want = (q(v["d1"]) * v["v1"] + q(v["D"]) * v["v2"]) / (v["v1"] + v["v2"])
    return got == want, f"expected {want}"


def _old_geom_regular_polygons(v, ans, level):
    if level == "foundational":
        return nums(ans[0])[0] == F(360, v["n"]) and nums(ans[1])[0] == 180 - F(360, v["n"]), "angles"
    if level == "core":
        interior = 180 - F(360, v["n"])
        sides = F(360, 180 - interior)
        bad = F(360, 180 - v["impossible"])
        n = nums(ans[1])
        return nums(ans[0])[0] == sides and bad.denominator != 1 and n[0] == 180 - v["impossible"] and n[1] == 360 and n[2] == 180 - v["impossible"], "sides"
    i1, i2 = 180 - F(360, v["m1"]), 180 - F(360, v["m2"])
    n = F(360, 180 - (360 - i1 - i2))
    return nums(ans[0])[0] == n, f"expected n = {n}"


def _old_geom_right_trig(v, ans, level):
    r = math.radians
    if level == "foundational":
        x = v["hyp"] * math.sin(r(v["angle"]))
        y = math.degrees(math.atan2(v["opp2"], v["adj2"]))
        return nums(ans[0])[0] == round_sf(x, 3) and nums(ans[1])[0] == round_dp(y, 1), "found"
    if level == "core":
        a = math.degrees(math.acos(v["d"] / v["L"]))
        safe = v["rule"][0] < a < v["rule"][1]
        return ans[0].startswith("Yes" if safe else "No") and nums(ans[0]) == [round_dp(a, 1), v["rule"][0], v["rule"][1]], f"angle {a}"
    h = v["dist"] * math.tan(r(v["elev"]))
    beta = math.degrees(math.atan2(h, v["dist"] + v["back"]))
    return nums(ans[0])[0] == round_dp(beta, 1), f"beta {beta}"


def _old_geom_scales(v, ans, level):
    s_ = v["s"]
    a, b = q(v["a"]), q(v["b"])
    if level == "foundational":
        return nums(ans[0])[0] == a * s_ / 100000 and nums(ans[1])[0] == b * 100000 / s_, "map"
    if level == "core":
        return nums(ans[0])[0] == b * s_ / 100, f"expected {b * s_ / 100}"
    area_m2 = a * b * s_ * s_ / 10000
    want = area_m2 / 10000 * v["price"]
    got = F(ans[0].replace("£", "").replace(" ", "").replace(" ", ""))
    return got == want, f"expected £{want}"


# ---------------------------------------------------------------- tier versions


SURD = re.compile(r"(?:(\d+) \+ )?(\d*)\\sqrt\{(\d+)\}")


def surd_parts(text):
    """(whole part, k, n) for '$a + k\\sqrt{n}$' or '$k\\sqrt{n}$'; plain numbers give (x, 0, 1)."""
    m = SURD.search(text)
    if not m:
        return nums(text)[0], 0, 1
    return F(m.group(1) or 0), F(m.group(2) or 1), int(m.group(3))


def squarefree(n):
    return all(n % (f * f) for f in range(2, int(math.isqrt(n)) + 1))


def solve2(a1, b1, c1, a2, b2, c2):
    """a1 x + b1 y = c1, a2 x + b2 y = c2 by Cramer's rule."""
    det = F(a1 * b2 - a2 * b1)
    return (c1 * b2 - c2 * b1) / det, (a1 * c2 - a2 * c1) / det


def geom_isosceles_area(v, ans, level):
    t = v.get("tier")
    if t not in ("KS3", "H"):
        return _old_geom_isosceles_area(v, ans, level)
    if t == "KS3":
        hb, h = q(v["half"]), q(v["height"])
        if level == "foundational":
            side = F(math.isqrt(int(hb * hb + h * h)))
            return nums(ans[0])[0] == hb * h and nums(ans[1])[0] == side and side * side == hb * hb + h * h, "area, side"
        if level == "core":
            s = q(v["side"])
            half = F(math.isqrt(int(s * s - h * h)))
            return half * half == s * s - h * h and nums(ans[0])[0] == half * h, "area"
        AC, A = q(v["base"]), q(v["area"])
        BD = 2 * A / AC
        side2 = (AC / 2) ** 2 + (BD / 2) ** 2
        side = F(math.isqrt(int(side2)))
        return side * side == side2 and nums(ans[0])[0] == 4 * side, "rhombus perimeter"
    if level == "foundational":
        s, hb = q(v["side"]), q(v["half"])
        h2 = s * s - hb * hb
        _, k, n = surd_parts(ans[0])
        _, k2, n2 = surd_parts(ans[1])
        return k * k * n == h2 and squarefree(n) and k2 * k2 * n2 == hb * hb * h2, "exact height and area"
    if level == "core":
        a, h = v["a"], q(v["height"])
        x = (h * h - a * a) / (2 * a)
        return nums(ans[0])[0] == x * h, f"x = {x}"
    if v["calc"] == "calc":
        A, th = float(q(v["area"])), math.radians(v["apex"])
        s = math.sqrt(2 * A / math.sin(th))
        b = math.sqrt(2 * s * s * (1 - math.cos(th)))
        return nums(ans[0])[0] == round_sf(2 * s + b, 3), "perimeter"
    b, A = q(v["base"]), q(v["area"])
    h = 2 * A / b
    side2 = (b / 2) ** 2 + h * h
    whole, k, n = surd_parts(ans[0])
    return whole == b and k * k * n == 4 * side2 and squarefree(n), "a + b√c"


def geom_paint_floor(v, ans, level):
    t = v.get("tier")
    if t not in ("KS3", "H"):
        return _old_geom_paint_floor(v, ans, level)
    W, H, T, cover = q(v["W"]), q(v["H"]), q(v["T"]), q(v["cover"])
    if t == "KS3":
        if level == "foundational":
            return nums(ans[0])[0] == H and nums(ans[1])[0] == math.ceil(W * H / cover), "width, tins"
        C, B = q(v["C"]), q(v["B"])
        area = W * B + C * (H - B)
        if level == "core":
            return nums(ans[0])[0] == F(math.ceil(area / cover) * v["priceP"], 100), "cost"
        c1 = math.ceil(area / cover) * v["priceP"]
        c2 = math.ceil(area / q(v["cover2"])) * v["price2P"]
        return ans[0].startswith("Small" if c1 < c2 else "Large"), f"{c1} vs {c2}"
    if level == "foundational":
        S = q(v["S"])
        base = F(math.isqrt(int(S * S - H * H)))
        area = W * H + base * H / 2
        return base * base == S * S - H * H and nums(ans[0])[0] == area and nums(ans[1])[0] == math.ceil(area / cover), "area, tins"
    if level == "core":
        area = W * H + T * H / 2
        n = math.ceil(area / cover)
        best = min(p * v["packP"] + max(0, n - 3 * p) * v["priceP"] for p in range(n + 1))
        return nums(ans[0])[0] == F(best, 100), f"least {best}"
    area = v["used"] * cover / 2
    x = 2 * area / H - W
    return nums(ans[0])[0] == x, f"x = {x}"


def geom_parallel_angles(v, ans, level):
    t = v.get("tier")
    if t not in ("KS3", "H"):
        return _old_geom_parallel_angles(v, ans, level)
    a, b = v["a"], v["b"]
    if t == "KS3":
        if level == "foundational":
            prq = 180 - (180 - a) - (a - b)  # from the two given angles
            return nums(ans[0])[0] == prq and nums(ans[1])[0] == prq, "PRQ, RQD"
        if level == "core":
            qpr = 180 - a
            return nums(ans[0])[0] == qpr and nums(ans[1])[0] == 180 - qpr - (a - b), "QPR, RQD"
        x = F(180 - b, v["k"] + v["m"])
        n = nums(ans[0])
        return n[0] == 180 - v["k"] * x and n[1] == x, "APQ"
    if level == "foundational":
        return nums(ans[1])[0] == a - (a - b), "RQD"
    if level == "core":
        return nums(ans[0])[0] == 180 - F(180 - b, 2), "APQ"
    (p1, q1), (p2, q2), (p3, q3) = v["co"]
    pqr = a - b  # the angle given as a number
    x, y = solve2(p1 + p2, q1 + q2, 180, p2 + p3, q2 + q3, 180 - pqr)
    n = nums(ans[0])
    return n[0] == p3 * x + q3 * y and n[1] == x and n[2] == y, f"x={x}, y={y}"


def geom_polygon_algebra(v, ans, level):
    t = v.get("tier")
    if t not in ("KS3", "H"):
        return _old_geom_polygon_algebra(v, ans, level)
    S = (v["sides"] - 2) * 180
    angs = v["angles"]
    if v.get("sq") is not None:
        k = sum(a[0] for i, a in enumerate(angs) if i != v["sq"])
        c = sum(a[1] for a in angs) - S
        x = (-k + math.isqrt(k * k - 4 * c)) / 2  # positive root of x² + kx + c = 0
        return nums(ans[0])[0] == x and x * x + k * x + c == 0, f"x = {x}"
    if v.get("ky"):
        ky = v["ky"]
        x, y = solve2(sum(a[0] for a in angs), sum(ky), S - sum(a[1] for a in angs), angs[0][0] - angs[2][0], ky[0] - ky[2], angs[2][1] - angs[0][1])
        vals = [a[0] * x + a[1] + ky[i] * y for i, a in enumerate(angs)]
        n = nums(ans[0])
        return n[0] == max(vals) and n[1] == x and n[2] == y, f"x={x}, y={y}"
    x = F(S - sum(a[1] for a in angs), sum(a[0] for a in angs))
    vals = [a[0] * x + a[1] for a in angs]
    if t == "KS3":
        if level == "stretch":
            return nums(ans[0])[0] == min(vals), "smallest"
        return S in nums(ans[0]) and nums(ans[1])[0] == x, f"x = {x}"
    return nums(ans[1])[0] == max(vals), "largest"


def geom_pressure_density(v, ans, level):
    if v.get("tier") != "F" or level == "stretch":
        return _old_geom_pressure_density(v, ans, level)
    L, W, force = q(v["len"]), q(v["wid"]), q(v["force"])
    if level == "foundational":
        p_ = force / (L * W)  # the pressure the question gives
        return nums(ans[0])[0] == p_ * L * W, "force"
    e = [L, W, q(v["ht"])]
    best = max(force / (e[i] * e[j]) for i in range(3) for j in range(i + 1, 3))
    return nums(ans[0])[0] == best, f"expected {best}"


def geom_regular_polygons(v, ans, level):
    if v.get("tier") != "H":
        return _old_geom_regular_polygons(v, ans, level)
    if v.get("ratio"):
        p_, q_ = v["ratio"]
        ext = F(180 * q_, p_ + q_)
        return nums(ans[0])[0] == ext and nums(ans[1])[0] == 360 / ext, "ratio"
    if v.get("alg"):
        a, c, b, d, _ = v["alg"]
        x = F(180 - c - d, a + b)
        return nums(ans[0])[0] == 360 / (b * x + d), f"x = {x}"
    e, diff = v["extra"], v["diff"]
    k = F(360 * e, diff)
    n = (-e + math.isqrt(int(e * e + 4 * k))) / 2
    return nums(ans[0])[0] == n and n * n + e * n == k, f"n = {n}"


def geom_right_trig(v, ans, level):
    if v.get("tier") != "H":
        return _old_geom_right_trig(v, ans, level)
    if level == "foundational":
        sin2 = {30: F(1, 4), 45: F(1, 2), 60: F(3, 4)}[v["angle"]]
        h = v["hyp"]
        bc2, ab2 = h * h * sin2, h * h * (1 - sin2)
        w, k, n = surd_parts(ans[0])
        bc_ok = (k * k * n == bc2) if k else (w * w == bc2)
        per = h + math.sqrt(bc2) + math.sqrt(ab2)
        w2, k2, n2 = surd_parts(ans[1])
        return bc_ok and abs(float(w2) + float(k2) * math.sqrt(n2) - per) < 1e-9, "exact sides"
    if level == "core":
        pr = math.hypot(v["d1"], v["d2"])
        brg = v["brg"] + math.degrees(math.atan2(v["d2"], v["d1"]))
        return nums(ans[0])[0] == round_sf(pr, 3) and nums(ans[1])[0] == round_dp(brg, 0), f"{pr}, {brg}"
    L, d = v["L"], v["d"]
    lo = math.degrees(math.acos((d + 0.05) / (L - 0.05)))
    hi = math.degrees(math.acos((d - 0.05) / (L + 0.05)))
    sure = lo > v["rule"][0] and hi < v["rule"][1]
    n = nums(ans[0])
    return ans[0].startswith("Yes" if sure else "No") and n[0] == round_dp(lo, 1) and n[1] == round_dp(hi, 1), f"{lo}..{hi}"


def geom_scales(v, ans, level):
    if v.get("tier") != "H":
        return _old_geom_scales(v, ans, level)
    s_, a = v["s"], q(v["a"])
    if level == "foundational":
        km = F(s_, 100000)
        return nums(ans[0])[0] == km and nums(ans[1])[0] == a * km * km, "area"
    if level == "core":
        n2 = q(v["b"]) * 10 ** 10 / a
        n = math.isqrt(int(n2))
        return n * n == n2 and nums(ans[0]) == [1, n], f"1 : {n}"
    return nums(ans[0])[0] == q(v["b"]) * 10000 / s_ ** 2 and nums(ans[1])[0] == F(v["vol"] * s_ ** 3, 10 ** 6), "model"


CHECKS = {
    "geom-isosceles-area": geom_isosceles_area,
    "geom-paint-floor": geom_paint_floor,
    "geom-parallel-angles": geom_parallel_angles,
    "geom-polygon-algebra": geom_polygon_algebra,
    "geom-pressure-density": geom_pressure_density,
    "geom-regular-polygons": geom_regular_polygons,
    "geom-right-trig": geom_right_trig,
    "geom-scales": geom_scales,
}
