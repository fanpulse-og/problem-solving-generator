"""
Independent Python solutions for the geometry, statistics and number batch of
new question types: stats-box-plots, stats-frequency-polygon,
geom-pyramids-cones-frustums, ratio-one-to-n and alg-pattern-sequences.

Each function re-solves the question from the values it shows (read from the
exported vars) with exact fractions, and compares with the answers the app
prints. Loaded by crosscheck.py. Helpers are copied, since python -I puts
nothing on sys.path. Context tables (class widths, place names, the pattern
rules) are restated here from what the questions show, not imported.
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
    t = text.replace("\xa0", "").replace(" ", "").replace(" ", "").replace(",", " ")
    out = []
    for m in re.finditer(r"(-?\d+)?\\frac\{(\d+)\}\{(\d+)\}|(-?\d+(?:\.\d+)?)", t):
        if m.group(2):
            whole = int(m.group(1) or 0)
            out.append(whole + F(int(m.group(2)), int(m.group(3))))
        else:
            out.append(F(m.group(4)))
    return out


def round_dp(x, dp):
    x = F(x)
    return F((Decimal(x.numerator) / Decimal(x.denominator)).quantize(Decimal(1).scaleb(-dp), rounding=ROUND_HALF_UP))


def shown_1dp(x):
    x = F(x)
    return x if (x * 10).denominator == 1 else round_dp(x, 1)


def round_sf(x, sf):
    mag = math.floor(math.log10(abs(x)))
    return round_dp(F(x), sf - 1 - mag) if sf - 1 - mag >= 0 else F(round(x / 10 ** (mag - sf + 1)) * 10 ** (mag - sf + 1))


# ---------------------------------------------------------------- stats-box-plots

BOX_GROUPS = [
    ("boys", "girls"),
    ("plants in field A", "plants in field B"),
    ("Year 10 students", "Year 11 students"),
    ("people at the cinema", "people at the bowling alley"),
    ("suitcases on the morning flight", "suitcases on the evening flight"),
]


def quarters_beyond(five, x, direction):
    """Quarters of the data above (or below) x, when x is a quartile or the median."""
    below = [five[1], five[2], five[3]].index(x) + 1
    return F(4 - below, 4) if direction == "more" else F(below, 4)


def stats_box_plots(v, ans, level):
    A, B = v["A"], v["B"]
    if level == "foundational":
        count = quarters_beyond(A, v["X"], v["dir"]) * v["nA"]
        ok = nums(ans[0])[0] == A[2] and nums(ans[1])[0] == A[3] - A[1] and nums(ans[2])[0] == count
        return ok, f"median {A[2]}, IQR {A[3] - A[1]}, count {count}"
    if level == "core":
        g = BOX_GROUPS[v["ctx"]]
        hi = g[0] if A[2] > B[2] else g[1]
        steady = g[0] if A[3] - A[1] < B[3] - B[1] else g[1]
        iqrs = sorted([A[3] - A[1], B[3] - B[1]])
        ok = [int(x) for x in nums(ans[0])] == A
        ok = ok and f"median for the {hi} is higher ({max(A[2], B[2])} compared with {min(A[2], B[2])})" in ans[1]
        ok = ok and f"range for the {steady} is smaller ({iqrs[0]} compared with {iqrs[1]})" in ans[1]
        return ok, f"draw {A}; higher median {hi}; smaller IQR {steady}"
    cA = quarters_beyond(A, v["X"], v["dir"]) * v["nA"]
    cB = quarters_beyond(B, v["X"], v["dir"]) * v["nB"]
    yes = cB > cA
    ok = ans[0].startswith("Yes" if yes else "No") and f"about {cA} " in ans[0] and f" {cB} " in ans[0]
    return ok, f"{cA} vs {cB}: {'Yes' if yes else 'No'}"


# ---------------------------------------------------------------- stats-frequency-polygon

POLY_CLASSES = [(0, 10), (0, 4), (40, 4), (0, 20), (0, 20)]  # (start, class width) for each context


def stats_frequency_polygon(v, ans, level):
    start, w = POLY_CLASSES[v["ctx"]]
    mids = [start + w * i + F(w, 2) for i in range(5)]
    fA, fB = v["fA"], v["fB"]

    def mean(f):
        return sum(m * x for m, x in zip(mids, f)) / sum(f)

    if v["tier"] != "H":
        if level == "foundational":
            modal = fA.index(max(fA))
            pts = all(f"({m}, {x})" in ans[0] for m, x in zip(mids, fA))
            return pts and ans[1].startswith(f"{start + modal * w} <"), "points at midpoints; modal class"
        if level == "core":
            m = shown_1dp(mean(fA))
            return nums(ans[0])[0] == m, f"mean {float(m)}"
        over = lambda f: sum(x for i, x in enumerate(f) if start + i * w >= v["X"])
        pA, pB = F(over(fA), sum(fA)), F(over(fB), sum(fB))
        pct = lambda p: shown_1dp(p * 100)
        shown = [over(fA), sum(fA), pct(pA), over(fB), sum(fB), pct(pB)]
        return ans[0].startswith("Yes" if pB > pA else "No") and nums(ans[0]) == shown, f"{float(pA):.3f} vs {float(pB):.3f}"
    if level == "foundational":
        c = mids.index(v["X"])
        est = F(fA[c], 2) + sum(fA[c + 1 :])
        words = {"upper": "upper ends", "lower": "lower ends", "closed": "joined back", "point": "wrong frequency"}[v["wrong"]]
        return nums(ans[1])[0] == est and words in ans[0], f"estimate {est}; mistake {words}"
    if level == "core":
        k = v["missing"]
        M = mean(fA)  # the estimate given in the question
        S = sum(m * x for i, (m, x) in enumerate(zip(mids, fA)) if i != k)
        N = sum(x for i, x in enumerate(fA) if i != k)
        f = (M * N - S) / (mids[k] - M)
        return nums(ans[0]) == [mids[k], f], f"point ({mids[k]}, {f})"
    d = shown_1dp(mean(fB)) - shown_1dp(mean(fA))
    return ans[0].startswith("Yes" if d > v["D"] else "No") and nums(ans[0]) == [shown_1dp(mean(fA)), shown_1dp(mean(fB)), d], f"difference {float(d)}"


# ---------------------------------------------------------------- geom-pyramids-cones-frustums


def geom_pyramids_cones_frustums(v, ans, level):
    if v["tier"] != "H":
        area = F((v["a"] + v["b"]) * v["h"], 2)
        if level == "foundational":
            vol = area * v["L"]
            return [nums(a)[0] for a in ans] == [area, vol, vol / 1000], f"{area} cm², {vol} cm³"
        if level == "core":
            l, w, t = v["bar"]
            n = math.floor(F(l * w * t) / F(v["p"] * v["q"] * v["s"], 2))
            return nums(ans[0])[0] == n, f"{n} prisms"
        m3 = area * v["L"] / 1_000_000
        bags = math.ceil(m3 / q(v["bagM3"]))
        cost = F(bags * v["priceP"], 100)
        return nums(ans[0])[0] == cost, f"{bags} bags, £{float(cost):.2f}"
    if level == "foundational":
        vol = F(v["a"] ** 2 * v["h"], 3)
        cost = vol * v["count"] * v["priceP"] / 100 / 100
        return nums(ans[0])[0] == vol and nums(ans[1])[0] == cost, f"{vol} cm³, £{float(cost):.2f}"
    R, r, d = v["R"], v["r"], v["d"]
    # Frustum from the areas of its two ends: V = d/3 (A1 + A2 + sqrt(A1 A2)), where sqrt(A1 A2) = R r (times π).
    k = F(d, 3) * (R * R + r * r + R * r)
    if level == "core":
        if v["shape"] == "cone":
            want = round_sf(float(k) * math.pi, 3)
            return nums(ans[0])[0] == want, f"{float(want)} cm³"
        return nums(ans[0])[0] == k, f"{k} cm³"
    n = math.floor(k / (v["e"] ** 2 * v["f"]))
    return nums(ans[0])[0] == n, f"{n} discs"


# ---------------------------------------------------------------- ratio-one-to-n

RATIO_PLACES = [("class p", "class q"), ("the saturday session", "the sunday session"), ("car park a", "car park b")]


def ratio_one_to_n(v, ans, level):
    if v["tier"] != "H":
        if level == "foundational":
            n0 = F(v["g0"][1], v["g0"][0])
            n1 = F(v["g1"][1], v["g1"][0])
            win = RATIO_PLACES[v["ctx"]][1 if n1 > n0 else 0]
            hi, lo = (n1, n0) if n1 > n0 else (n0, n1)
            return nums(ans[0]) == [1, n0] and ans[1].lower().startswith(win) and nums(ans[1])[-4:] == [1, hi, 1, lo], f"1 : {n0}; {win}"
        if level == "core":
            nA = F(v["wA"], v["cA"])
            nB = F(v["tB"] - v["cB"], v["cB"])
            win = v["name2"] if nB < nA else v["name"]
            return ans[0].startswith(win + "’s") and nums(ans[0]) == [1, nA, 1, nB], f"{win} (1 : {float(nA)} vs 1 : {float(nB)})"
        nA, nB = q(v["nA"]), q(v["nB"])
        teachers = F(v["sA"]) / nA + v["tB2"]
        students = v["sA"] + nB * v["tB2"]
        return nums(ans[0]) == [1, students / teachers], f"1 : {float(students / teachers)}"
    if level == "foundational":
        n = F(100 * v["L"]) / F(v["l10"], 10)
        longer = v["name2"] if n < v["k"] else v["name"]
        return nums(ans[0]) == [1, n] and ans[1].startswith(longer + "’s") and sorted(nums(ans[1])) == sorted([1, 1, n, F(v["k"])]), f"1 : {n}; {longer}"
    if level == "core":
        ca, cb = F(v["va"], v["a"] + 1), F(v["vb"], v["b"] + 1)
        conc = ca + cb
        water = v["va"] + v["vb"] - conc
        return nums(ans[0]) == [1, water / conc], f"1 : {float(water / conc)}"
    m = q(v["m"])
    n = (m * v["x"] + v["q"]) / (v["x"] + v["p"])  # the new ratio shown in the question
    x = (n * v["p"] - v["q"]) / (m - n)
    return nums(ans[0])[0] == m * x, f"{m * x}"


# ---------------------------------------------------------------- alg-pattern-sequences

LINEAR_RULES = [(3, 1), (2, 1), (5, 1), (5, 2), (2, 1), (4, 1), (3, 1), (2, 2), (4, 0), (3, 0)]
TWO_WHITE = [lambda n: 2 * n + 6, lambda n: 2 * n + 2]
QUAD_WHITE = [lambda n: 4 * n + 4, lambda n: 4 * n + 6]
QUAD_SHADED = [lambda n: n * n, lambda n: n * (n + 1)]
QUAD_TOTAL = ["$(n + 2)^2$", "$(n + 2)(n + 3)$"]


def alg_pattern_sequences(v, ans, level):
    if v["tier"] == "H":
        white, shaded = QUAD_WHITE[v["fam"]], QUAD_SHADED[v["fam"]]
        if level == "foundational":
            return nums(ans[0])[0] == white(v["k"]) and ans[1] == QUAD_TOTAL[v["fam"]], f"{white(v['k'])} white"
        if level == "core":
            hits = [n for n in range(1, 100) if shaded(n) - white(n) == v["N"]]
            return len(hits) == 1 and nums(ans[0]) == [hits[0]], f"n = {hits}"
        n = 0
        while white(n + 1) <= v["W"] and shaded(n + 1) <= v["G"]:
            n += 1
        return nums(ans[0]) == [n], f"n = {n}"
    if level == "stretch":
        white = TWO_WHITE[v["fam"]]
        k = v["k"]
        if v["mode"] == "white":
            n = next(n for n in range(1, 200) if white(n) == white(k))  # the pattern with that many white tiles
            return nums(ans[0])[0] == n, f"{n} shaded"
        total = white(k) + k
        n = next(n for n in range(1, 200) if white(n) + n == total)
        return nums(ans[0])[0] == white(n), f"{white(n)} white"
    d, c = LINEAR_RULES[v["fam"]]
    if level == "foundational":
        rule = f"${d}n" + (f" + {c}" if c else "") + "$"
        return nums(ans[0])[0] == d * v["k"] + c and ans[1] == rule, f"{d * v['k'] + c}; {rule}"
    yes = (v["N"] - c) % d == 0
    n = F(v["N"] - c, d)
    shown = [n, v["N"]] if yes else [d, c, v["N"], n] if c else [d, v["N"], n]
    return ans[0].startswith("Yes" if yes else "No") and nums(ans[0]) == shown, f"{'Yes' if yes else 'No'}, n = {n}"


CHECKS = {
    "stats-box-plots": stats_box_plots,
    "stats-frequency-polygon": stats_frequency_polygon,
    "geom-pyramids-cones-frustums": geom_pyramids_cones_frustums,
    "ratio-one-to-n": ratio_one_to_n,
    "alg-pattern-sequences": alg_pattern_sequences,
}
