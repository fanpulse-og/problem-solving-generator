"""
Independent re-solves for the tier versions (KS3 / Foundation / Higher) of:
num-as-many-as-possible, num-compare-cartons, num-counting, num-error-intervals,
num-estimation, num-fraction-left, num-hcf-problems, num-lcm-problems, num-packs-cost.

Loaded by scripts/crosscheck.py (entries here override its CHECKS). Each function
solves from the given values with exact fractions and shares no code with the app.
"""
import itertools
import math
import re
from fractions import Fraction as F


# ---------------------------------------------------------------- helpers (copied, python -I has no sys.path)


def q(x):
    if isinstance(x, dict) and "$q" in x:
        n, d = x["$q"].split("/")
        return F(int(n), int(d))
    return F(x)


def nums(text):
    t = text.replace("\xa0", "").replace(" ", "").replace(" ", "").replace(",", " ")
    out = []
    for m in re.finditer(r"(\d+)?\\frac\{(\d+)\}\{(\d+)\}|(\d+(?:\.\d+)?)", t):
        if m.group(2):
            out.append(int(m.group(1) or 0) + F(int(m.group(2)), int(m.group(3))))
        else:
            out.append(F(m.group(4)))
    return out


def pence(text):
    """'50p' -> 50, '£1.20' -> 120, '£3' -> 300."""
    n = nums(text)[0]
    return n if text.strip().endswith("p") and "£" not in text else n * 100


def one_sf(x):
    """Round a positive Fraction to 1 significant figure, halves up."""
    x = F(x)
    assert x > 0, "one_sf needs a positive number"
    unit = F(1)
    while x >= 10 * unit:
        unit *= 10
    while x < unit:
        unit /= 10
    k = x / unit
    r = math.floor(k + F(1, 2))
    return r * unit


def clock(m):
    return f"{m // 60 % 24:02d} {m % 60:02d}"


def ceil_div(a, b):
    return -(-a // b)


# ---------------------------------------------------------------- as many as possible


def as_many(v, ans, level):
    tier = v.get("tier")
    if tier == "KS3":
        if level == "foundational":
            n = ceil_div(v["count"], v["cap"])
            return nums(ans[0])[0] == n and nums(ans[1])[0] == n * v["cap"] - v["count"], f"{n}"
        if level == "core":
            n = v["budgetP"] // v["eachP"]
            return nums(ans[0])[0] == n and pence(ans[1]) == v["budgetP"] - n * v["eachP"], f"{n}"
        a, b = (int(q(x) * 100) // v["side"] for x in v["wall"])
        return nums(ans[0])[0] == a * b, f"{a * b}"
    if tier == "H":
        if level == "foundational":
            left = v["kg"] * 1000 % v["grams"] % v["grams2"]
            return ans[0] == f"{left} g", f"{left} g"
        if level == "core":
            best = max(p * v["packSize"] + (v["budgetP"] - p * v["packP"]) // v["eachP"] for p in range(v["budgetP"] // v["packP"] + 1))
            return nums(ans[0])[0] == best, f"{best}"
        cm = [int(q(x) * 100) for x in v["box"]]
        best = max(math.prod(c // d for c, d in zip(cm, perm)) for perm in itertools.permutations(v["dims"]))
        return nums(ans[0])[0] == best, f"{best}"
    if level == "foundational":
        g = v["kg"] * 1000
        n = g // v["grams"]
        return nums(ans[0])[0] == n and nums(ans[1])[0] == g - n * v["grams"], "tins"
    if level == "core":
        n = (v["budgetP"] - v["fixedP"]) // v["eachP"]
        return nums(ans[0])[0] == n, f"{n}"
    counts = [int(q(x) * 100 // v["side"]) for x in v["box"]]
    return nums(ans[0])[0] == math.prod(counts), f"{counts}"


# ---------------------------------------------------------------- comparing cartons


def cartons(v, ans, level):
    tier = v.get("tier")
    jp = F(v["pctP"] * v["volP"], 100)
    if tier == "KS3":
        if level == "foundational":
            j = q(v["fracJ"]) * v["volP"]
            return nums(ans[0])[0] == j and nums(ans[1])[0] == v["volP"] - j, f"{j}"
        if level == "core":
            t = jp + q(v["fracJ"]) * v["volQ"]
            return nums(ans[0])[0] == t, f"{t}"
        pq = F(100 * v["juiceQ"], v["volQ"])
        w = "P" if v["pctP"] > pq else "Q"
        return ans[0].startswith(f"Carton {w} ") and nums(ans[0])[:2] == [v["pctP"], pq], w
    if tier == "H":
        a, b = v["ratioQ"]
        if level == "foundational":
            w = F(v["volP"] * (100 - v["pctP"]), 100) + F(v["volQ"] * b, a + b)
            return nums(ans[0])[0] == w, f"{w}"
        if level == "core":
            added = jp * 100 / v["target"] - v["volP"]
            return nums(ans[0])[0] == added, f"{added}"
        mix = (jp + F(v["volQ"] * a, a + b)) * 100 / (v["volP"] + v["volQ"])
        naive = (v["pctP"] + F(100 * a, a + b)) / 2
        return ans[0].startswith("No") and nums(ans[0])[0] == mix and mix != naive, f"{mix}%"
    if level == "stretch":
        a, b = v["ratioQ"]
        w = "P" if F(v["pctP"], 100) > F(a, a + b) else "Q"
        return ans[0].startswith(f"Carton {w} ") and nums(ans[0]) == [F(v["pctP"]), F(100 * a, a + b)], w
    expect = abs(jp - v["juiceQ"])
    ok = nums(ans[-1])[0] == expect
    if level == "foundational":
        ok = ok and nums(ans[0])[0] == jp and nums(ans[1])[0] == v["juiceQ"]
    return ok, f"{expect}"


# ---------------------------------------------------------------- packs


def packs(v, ans, level):
    tier = v.get("tier")
    P = v["packs"]
    if tier == "KS3":
        if level == "foundational":
            (s, p), = P
            return nums(ans[0])[0] * 100 == v["extra"] * p and pence(ans[1]) == F(p, s), "cost"
        if level == "core":
            (a, pa), (b, pb) = P
            w = "small" if F(pa, a) < F(pb, b) else "large"
            return ans[0].startswith(f"The {w} pack"), w
        (s, p), = P
        n = ceil_div(v["need"], s)
        return nums(ans[0])[0] * 100 == (n - n // 3) * p, "offer"
    if tier == "H":
        if level == "foundational":
            (s, p), = P
            pay = F(ceil_div(v["need"], s) * p * (100 - v["off"]), 100)
            return nums(ans[0])[0] * 100 == pay, f"{pay}"
        (a, pa), (b, pb) = P
        if level == "core":
            C = v["bought"][0] * pa + v["bought"][1] * pb
            sols = [(x, y) for x in range(v["need"] + 1) for y in range(v["need"] + 1) if x * a + y * b == v["need"] and x * pa + y * pb == C]
            n = nums(ans[0])
            return len(sols) == 1 and n == [sols[0][0], a, sols[0][1], b], f"{sols}"
        best = min(x * pa + y * pb for x in range(v["need"] + 1) for y in range(v["need"] // b + 2) if x * a + y * b >= v["need"])
        return nums(ans[0])[0] * 100 == best, f"{best}"
    if level == "stretch":
        (a, pa), (b, pb) = P
        best = min(x * pa + y * pb for x in range(v["need"] + 1) for y in range(v["need"] + 1) if x * a + y * b == v["need"])
        return nums(ans[0])[0] * 100 == best, f"{best}"
    (s, p), = P
    n = ceil_div(v["need"], s)
    ok = nums(ans[-1])[0] * 100 == n * p
    if level == "foundational":
        ok = ok and nums(ans[0])[0] == n
    return ok, "pack cost"


# ---------------------------------------------------------------- counting


def counting(v, ans, level):
    tier = v.get("tier")
    if level == "foundational" and tier == "KS3":
        A, B = v["lists"]
        want = {f"{x} and {y}" for x in A for y in B}
        got = ans[0].split(", ")
        return set(got) == want and len(got) == len(want) and int(ans[1]) == len(A) * (len(B) + v["added"]), "list"
    if level == "foundational" and tier == "H":
        a, b, c = v["counts"]
        n = a * b * c // (a * c)
        meals = sum(1 for s in range(a + 1) for d in range(c + 1) if s or d) * n
        return nums(ans[0])[0] == n and nums(ans[1])[0] == meals, f"{n}, {meals}"
    if level == "foundational":
        a, b, c = v["counts"]
        return nums(ans[0]) + nums(ans[1]) == [a * b * c, b * (a + c)], "meals"
    if level == "core":
        L, rule = v["L"], v["rule"]
        want = {"evenEnd": 9 * 10 ** (L - 2) * 5, "oddEnd": 9 * 10 ** (L - 2) * 5, "noRepeat": 9 * math.perm(9, L - 1), "allOdd": math.perm(5, L)}.get(rule, math.perm(9, L - 1))
        return nums(ans[0])[0] == want, f"{want}"
    n = v["teams"]
    k = n * (n - 1)
    root = (1 + math.isqrt(1 + 4 * k)) // 2
    return ans[0] == str(root), f"{root}"


# ---------------------------------------------------------------- error intervals


def rnd(n, s):
    return (n + s // 2) // s * s


def error_intervals(v, ans, level):
    tier = v.get("tier")
    if tier == "KS3":
        if level == "foundational":
            val, u = q(v["value"]), q(v["unit"])
            return nums(ans[0])[0] == val - u / 2 and nums(ans[1])[:2] == [val - u / 2, val + u / 2] and ans[2].startswith("No"), "interval"
        if level == "core":
            c = v["count"]
            fits = [n for n in range(c - 10, c + 11) if rnd(n, 10) == c and n % v["k"] == 0]
            return len(fits) == 1 and nums(ans[0])[0] == c - 5 and nums(ans[1])[0] == fits[0], f"{fits}"
        r, t = q(v["value"]), q(v["trunc"])
        lo, hi = max(r - F(1, 20), t), min(r + F(1, 20), t + F(1, 10))
        return nums(ans[0])[:2] == [lo, hi], f"{lo}..{hi}"
    if tier == "H":
        if level == "foundational":
            unit = F(10) ** v["sfExp"]
            m = v["sfMant"]
            a, b = v["sides"]
            return nums(ans[0])[:2] == [(m - F(1, 2)) * unit, (m + F(1, 2)) * unit] and nums(ans[1])[0] == 2 * (a + b) + 2, "bounds"
        if level == "core":
            c, u = v["count"], v["unitN"]
            most = max(n for n in range(c - u, c + u) if rnd(n, u) == c)
            return nums(ans[0])[0] == most and nums(ans[1])[0] == ceil_div(most, v["cap"]), f"{most}"
        left = q(v["value"]) * 100 - 5 - (v["cut"] + F(1, 2))
        return nums(ans[0])[0] == left, f"{left}"
    if level == "foundational":
        val, u, t = q(v["value"]), q(v["unit"]), q(v["trunc"])
        return nums(ans[0])[:2] == [val - u / 2, val + u / 2] and nums(ans[1])[:2] == [t, t + F(1, 10)], "interval"
    if level == "core":
        c, u = v["count"], v["unitN"]
        ok = [n for n in range(c - u, c + u + 1) if rnd(n, u) == c]
        m = q(v["value"])
        return [nums(a)[0] for a in ans[:2]] == [ok[0], ok[-1]] and ans[2].startswith("No") and nums(ans[2])[:2] == [m + F(5, 100), m + F(45, 1000)], "count"
    (s1, s2), (a, b) = v["s"], v["ab"]
    want = [n for n in range(0, 100000) if rnd(n, s1) == a and rnd(n, s2) == b]
    return ans[0] == ", ".join(map(str, want)), f"{want}"


# ---------------------------------------------------------------- estimation


def estimation(v, ans, level):
    tier = v.get("tier")
    h = lambda x: F(x, 100)
    if tier == "KS3":
        if level == "foundational":
            return nums(ans[0])[0] == one_sf(h(v["a"])) and nums(ans[1])[0] == one_sf(h(v["a"])) * one_sf(h(v["b"])), "estimate"
        if level == "core":
            est = one_sf(h(v["a"])) * one_sf(h(v["b"]))
            exact = h(v["a"]) * h(v["b"])
            ratio = v["claim"] / exact
            return nums(ans[0])[0] == est and (ratio < F(1, 5) or ratio > 5), f"{est}"
        (n1, n2), (p1, p2) = v["n"], v["p"]
        est = one_sf(n1) * one_sf(h(p1)) + one_sf(n2) * one_sf(h(p2))
        real = h(n1 * p1 + n2 * p2)
        yes = ans[0].startswith("Yes")
        return yes == (est < v["budget"]) == (real < v["budget"]) and nums(ans[0])[0] == est, f"{est}"
    ra, rb, rc = (one_sf(h(v[k])) if v[k] else F(0) for k in "abc")
    if tier == "H":
        if level == "foundational":
            inside = ra * rb / rc
            root = math.isqrt(int(inside))
            return inside == root * root and nums(ans[0])[0] == root, f"{root}"
        if level == "core":
            est = ra / rb * rc
            exact = h(v["a"]) / h(v["b"]) * h(v["c"])
            return nums(ans[0])[0] == est and ans[1].startswith("Over" if est > exact else "Under"), f"{est}"
        est = 3 * ra * ra * rb / rc
        real = math.pi * float(h(v["a"])) ** 2 * float(h(v["b"])) / float(h(v["c"]))
        yes = ans[0].startswith("Yes")
        return yes == (est <= v["budget"]) == (real <= v["budget"]) and nums(ans[0])[0] == est, f"{est}"
    if level == "foundational":
        return nums(ans[0])[0] == ra * rb / rc, "estimate"
    if level == "core":
        word = "Overestimate" if ra > h(v["a"]) else "Underestimate"
        return (ra > h(v["a"])) == (rb > h(v["b"])) and nums(ans[0])[0] == ra * rb and ans[1].startswith(word), "estimate"
    est = ra * rb * rc
    real = F(v["a"] * v["b"] * v["c"], 10**6)
    yes = ans[0].startswith("Yes")
    return yes == (est < v["budget"]) == (real < v["budget"]) and nums(ans[0])[0] == est, f"{est}"


# ---------------------------------------------------------------- fraction left


def fraction_left(v, ans, level):
    fr = [q(f) for f in v["fracs"]]
    if v.get("ofRest"):
        f1, f2 = fr
        if level == "stretch":
            start = F(v["left"] + v["fixed"]) / (1 - f2) / (1 - f1)
            return nums(ans[0])[0] == start, f"{start}"
        left = v["start"] * (1 - f1) * (1 - f2) - v["fixed"]
        ok = nums(ans[-1])[0] == left / v["start"]
        if level == "foundational":
            ok = ok and nums(ans[0])[0] == left
        return ok, f"{left}"
    if level == "stretch":
        start = F(v["left"] + v["fixed"]) / (1 - sum(fr))
        return nums(ans[0])[0] == start, f"{start}"
    start = v["start"]
    left = start - sum(f * start for f in fr) - v["fixed"]
    ok = nums(ans[-1])[0] == F(left, start)
    if level == "foundational":
        ok = ok and nums(ans[0])[0] == left
    return ok, f"{left}"


# ---------------------------------------------------------------- HCF and LCM

PR = [2, 3, 5, 7]


def val(e):
    return math.prod(p**k for p, k in zip(PR, e))


def hcf(v, ans, level):
    if v.get("higher"):
        if level == "foundational":
            a, b = v["nums"]
            g = math.gcd(a, b)
            return nums(ans[0])[0] == (a // g) * (b // g), "tiles"
        if level == "core":
            h, l = v["hl"]
            pairs = [(a, l * h // a) for a in range(h + 1, l + 1) if (l * h) % a == 0 and a < l * h // a and math.gcd(a, l * h // a) == h and l * h // a > h]
            return len(pairs) == 1 and nums(ans[0]) == list(pairs[0]), f"{pairs}"
        ea, eb = v["ea"], v["eb"]
        H = math.gcd(val(ea), val(eb))
        L = val(ea) * val(eb) // H
        fits = [(x, y) for x in range(9) for y in range(9) if math.gcd(val([x] + ea[1:]), val([eb[0], y] + eb[2:])) == H and math.lcm(val([x] + ea[1:]), val([eb[0], y] + eb[2:])) == L]
        return len(fits) == 1 and [nums(ans[0])[0], nums(ans[1])[0]] == list(fits[0]), f"{fits}"
    if level == "stretch":
        A, B = val(v["ea"]), val(v["eb"])

        def value(t):
            return math.prod(int(b) ** int(e or 1) for b, e in re.findall(r"(\d+)(?:\^\{(\d+)\})?", t.replace("$", "")))

        return value(ans[0]) == math.gcd(A, B) and value(ans[1]) == math.lcm(A, B), "index form"
    g = math.gcd(*v["nums"])
    want = g if level == "foundational" else sum(n // g for n in v["nums"])
    return ans[0] == str(want), f"{want}"


def lcm(v, ans, level):
    L = math.lcm(*v["sizes"])
    if v.get("higher"):
        if level == "foundational":
            return ans[0] == clock(v["start"] + L), clock(v["start"] + L)
        if level == "core":
            N = ceil_div(v["atLeast"], L) * L
            return nums(ans[0]) == [N // v["sizes"][0], N // v["sizes"][1]], f"{N}"
        a = v["sizes"][0]
        lo, hi = v["range"]
        fits = [n for n in range(lo, hi + 1) if math.lcm(a, n) == L]
        return len(fits) == 1 and nums(ans[0])[0] == fits[0], f"{fits}"
    if level == "foundational":
        want = clock(v["start"] + L) if v["ctx"] == 0 else f"{L} seconds"
        return ans[0] == want, want
    if level == "core":
        return nums(ans[0]) == [L // v["sizes"][0], L // v["sizes"][1]], "packs"
    p = sum(L // n * pr for n, pr in zip(v["sizes"], v["pricesP"]))
    return nums(ans[0])[0] * 100 == p, f"{p}"


CHECKS = {
    "num-as-many-as-possible": as_many,
    "num-compare-cartons": cartons,
    "num-counting": counting,
    "num-error-intervals": error_intervals,
    "num-estimation": estimation,
    "num-fraction-left": fraction_left,
    "num-hcf-problems": hcf,
    "num-lcm-problems": lcm,
    "num-packs-cost": packs,
}
