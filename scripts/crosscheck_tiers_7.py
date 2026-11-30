"""Cross-checks for the tier versions of group 7's templates (loaded by scripts/crosscheck.py).

Each function re-solves every tier version from the given values with exact fractions.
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
    t = text.replace("\xa0", "").replace(" ", "").replace(",", " ")
    out = []
    for m in re.finditer(r"(\d+)?\\frac\{(\d+)\}\{(\d+)\}|(\d+(?:\.\d+)?)", t):
        if m.group(2):
            out.append(int(m.group(1) or 0) + F(int(m.group(2)), int(m.group(3))))
        else:
            out.append(F(m.group(4)))
    return out


def frac_of(text):
    m = re.search(r"\\frac\{(\d+)\}\{(\d+)\}", text)
    return F(int(m.group(1)), int(m.group(2))) if m else F(nums(text)[0])


def round_dp(x, dp):
    return F((Decimal(x.numerator) / Decimal(x.denominator)).quantize(Decimal(1).scaleb(-dp), rounding=ROUND_HALF_UP))


def hm(text):
    h = re.search(r"(\d+) hours?", text)
    m = re.search(r"(\d+) minutes?", text)
    return (int(h.group(1)) if h else 0) * 60 + (int(m.group(1)) if m else 0)


def clock_of(text):
    a, b = re.findall(r"\d+", text)[:2]
    return int(a) * 60 + int(b)


def tidy1(x):
    return x if (x * 10).denominator == 1 else round_dp(x, 1)


# ---------------------------------------------------------------- ratio-speed-journey


def ratio_speed_journey(v, ans, level):
    tier = v.get("tier")
    if tier == "KS3":
        if level == "foundational":
            d = F(v["speed"]) * F(v["minutes"], 60)
            mins = F(v["speed"] * v["minutes2"], 60) / v["speed"] * 60
            return nums(ans[0])[0] == d and nums(ans[1])[0] == mins, "ks3 distance/time"
        if level == "core":
            s1 = F(v["s1"] * v["t1"], 60) / F(v["t1"], 60)
            s2 = F(v["s2"] * v["t2"], 60) / F(v["t2"], 60)
            who = v["name"] if s1 > s2 else v["other"]
            return ans[0].startswith(who + ":") and sorted(nums(ans[0])) == sorted([s1, s2]), f"faster {who}"
        a_ms = F(v["kmh"] * 1000, 3600)
        who = v["name"] if a_ms > v["ms"] else v["other"]
        km = F(v["ms"] * 60 * v["minutes"], 1000)
        return ans[0].startswith(who + ":") and a_ms in nums(ans[0]) and nums(ans[1])[0] == km, f"{a_ms} m/s, {km} km"
    if tier == "H":
        if level == "foundational":
            d = F(v["speed"] * v["minutes"], 60)
            return nums(ans[0])[0] == d / v["speed"] * 60 and nums(ans[1])[0] == F(v["speed"] * 1000, 3600), "H foundational"
        if level == "core":
            d = v["d"]
            avg = F(2 * d) / (F(d, v["s1"]) + F(d, v["s2"]))
            return nums(ans[0])[0] == tidy1(avg), f"expected {float(avg)}"
        total_time = F(v["d"], v["avg"])
        t2 = total_time - F(v["t1"], 60)
        s2 = (v["d"] - F(v["s1"] * v["t1"], 60)) / t2
        return nums(ans[0])[0] == tidy1(s2) and t2 == F(v["t2"], 60), f"expected {float(s2)}"
    # Foundation (and old KS3 links): the original questions.
    if level == "foundational":
        d1 = F(v["speed"] * v["minutes"], 60)
        speed = d1 / F(v["minutes"], 60)
        d2 = F(v["speed"] * v["minutes2"], 60)
        return nums(ans[0])[0] == speed and hm(ans[1]) == d2 / speed * 60, "foundational journey"
    if level == "core":
        d = F(v["speed"] * v["minutes"], 60)
        return clock_of(ans[0]) == v["start"] + d / v["speed"] * 60 + v["stop"], "arrival"
    d = F(v["s1"] * v["t1"], 60) + F(v["s2"] * v["t2"], 60)
    avg = d / F(v["t1"] + v["t2"], 60)
    return nums(ans[0])[0] == tidy1(avg), f"expected {float(avg)}"


# ---------------------------------------------------------------- ratio-three-part


def ratio_three_part(v, ans, level):
    tier, r, u = v.get("tier"), v["r"], v["unit"]
    if tier == "KS3":
        if level == "foundational":
            total = sum(r) * u
            shares = [total * F(x, sum(r)) for x in r]
            return nums(ans[0]) == shares and frac_of(ans[1]) == F(r[2], sum(r)), "ks3 shares"
        if level == "core":
            part = F(r[1] * u, r[1])
            return nums(ans[0])[-1] == part * sum(r), "ks3 total"
        m, n = v["m"], v["n"]
        ratio = [m, 1, m * n]
        total = sum(ratio) * u
        return nums(ans[0])[0] == total * F(ratio[2], sum(ratio)), "ks3 statements"
    if tier == "H":
        if level == "foundational":
            f, p, qq = q(v["f"]), v["p"], v["q"]
            cf = (1 - f) * F(qq, p + qq)
            C = r[2] * u
            return frac_of(ans[0]) == cf and nums(ans[1])[0] == C / cf, "H fraction and ratio"
        if level == "core":
            # a x + g = c x - g
            x = F(2 * v["g"], r[2] - r[0])
            return nums(ans[0])[-1] == x * sum(r), f"x = {x}"
        # q(b x + g) = p(c x - g)
        p, qq, g = v["p"], v["q"], v["g"]
        x = F(g * (p + qq), p * r[2] - qq * r[1])
        return nums(ans[0])[0] == x * r[0], f"x = {x}"
    if level == "stretch":
        r = [v["m"], 1, v["m"] * v["n"]]
    D = (max(r) - min(r)) * u
    part = F(D, max(r) - min(r))
    if level == "foundational":
        fr = v["fr"]
        T = sum(fr) * v["fUnit"]
        return nums(ans[0])[0] == F(T, sum(fr)) * max(fr) and nums(ans[1])[-1] == part * sum(r), "foundational"
    expect = part * r[1] if (level == "core" and v["ask"] == "middle") else part * sum(r)
    return nums(ans[0])[-1] == expect, f"expected {expect}"


# ---------------------------------------------------------------- prob-algebra-table


def prob_algebra_table(v, ans, level):
    tier = v.get("tier")
    if tier in ("KS3", "F"):
        if tier == "F" and level == "stretch":
            x = F(v["T"] - v["a"], v["m"] + 2)
            return frac_of(ans[0]) == v["m"] * x / v["T"], "F counters"
        if tier == "KS3" and level == "foundational":
            c, N = v["counts"], v["N"]
            missing = N - sum(x for i, x in enumerate(c) if i != v["mi"])
            return nums(ans[0])[0] == missing and frac_of(ans[1]) == 1 - F(c[v["ask"]], N), "ks3 frequency"
        h = [F(x, 100) for x in v["h"]]
        N = v["N"]
        if tier == "KS3" and level == "core":
            total = F(h[0] * N) / h[0]
            return nums(ans[0])[0] == (1 - h[0] - h[1] - h[2]) * total, "ks3 core"
        if tier == "KS3":
            each = (1 - h[0] - h[1]) / 2
            return nums(ans[0])[0] == (h[0] - each) * N, "ks3 stretch"
        if level == "foundational":
            x = (1 - h[0] - h[1]) / 2
            return nums(ans[0])[0] == x and nums(ans[1])[0] == h[0] * N / h[0], "F x twice"
        d = F(v["d"], 100)
        x = (1 - h[0] - h[1] - d) / 2
        return nums(ans[0])[0] == (x + d) * N, "F x + d"
    if level == "stretch":
        T = v["T"]
        red = q(v["redFrac"]) * T
        x = red - v["a"]
        yellow = T - red - (x - v["b"]) - v["m"] * x
        return frac_of(ans[0]) == F(yellow) / T, f"expected {F(yellow) / T}"
    N, c = v["N"], v["counts"]
    probs = [F(x, N) for x in c]
    if level == "foundational":
        x = 1 - probs[0] - probs[1] - probs[2]
        return nums(ans[0])[0] == x and nums(ans[1])[0] == x * N, "found"
    x = (1 - probs[0] - probs[1]) / (v["k"] + 1)
    return nums(ans[0])[0] == v["k"] * x * (c[0] / probs[0]), "core"


# ---------------------------------------------------------------- prob-frequency-tree


def prob_frequency_tree(v, ans, level):
    a, b, a1, b1 = v["a"], v["b"], v["a1"], v["b1"]
    g0, g1, o0, o1 = [("adult", "child", "passed", "failed"), ("Year 10", "Year 11", "job", "no job"), ("petrol", "diesel", "passed", "failed")][v["ctx"]]
    N = a + b
    tier = v.get("tier")
    if tier == "H" and level == "foundational":
        # Rebuild from: a, a1, and a1 + b1 altogether.
        B = N - a
        B1 = (a1 + b1) - a1
        nodes = f"{g0} {a} ({o0} {a1}, {o1} {a - a1}); {g1} {B} ({o0} {B1}, {o1} {B - B1})"
        return ans[0] == nodes and frac_of(ans[1]) == F(a - a1, (a - a1) + (B - B1)), "H foundational"
    if tier == "H" and level == "core":
        p, qq = v["rp"]
        A = N * F(p, p + qq)
        A1 = A * F(v["pa"], 100)
        B = N - A
        B2 = F(b - b1, N) * N
        B1 = B - B2
        nodes = f"{g0} {A} ({o0} {A1}, {o1} {A - A1}); {g1} {B} ({o0} {B1}, {o1} {B2})"
        return ans[0] == nodes and frac_of(ans[1]) == B1 / (A1 + B1), "H core"
    nodes = f"{g0} {a} ({o0} {a1}, {o1} {a - a1}); {g1} {b} ({o0} {b1}, {o1} {b - b1})"
    want = F(a - a1, N) if level == "foundational" else F(a1 + b1, N) if level == "core" else F(b1, a1 + b1) if tier == "H" else F(b1, N)
    return ans[0] == nodes and frac_of(ans[1]) == want, f"expected {nodes}, {want}"


# ---------------------------------------------------------------- prob-missing-expected


def prob_missing_expected(v, ans, level):
    p = [F(x, 100) for x in v["p"]]
    tier = v.get("tier")
    miss = v["missing"]
    known = sum(p[i] for i in range(4) if i not in miss)
    if tier == "KS3":
        a = miss[0]
        if level == "foundational":
            return nums(ans[0])[0] == 1 - known and nums(ans[1])[0] == 1 - p[v["ask"]], "ks3 foundational"
        if level == "core":
            pa = 1 - known
            return nums(ans[0])[0] == pa and nums(ans[1])[0] == v["E"] / pa, "ks3 trials"
        c = v["orWith"]
        pa = (p[a] + p[c]) - p[c]
        pb = 1 - known - pa
        return nums(ans[0])[0] == pb * v["trials"], "ks3 or"
    if tier == "H":
        a = miss[0]
        if level == "foundational":
            pa = 1 - known
            return nums(ans[0])[0] == pa and nums(ans[1])[0] == pa * pa, "H twice"
        if level == "core":
            pa = F(v["E"], v["trials"])
        else:
            sq = p[a] * p[a]
            pa = F(math.isqrt(sq.numerator), math.isqrt(sq.denominator))
            assert pa * pa == sq
        pb = 1 - known - pa
        return nums(ans[0])[0] == pb * v["trials"], "H expected"
    rest = 1 - known
    if level == "stretch":
        target = rest * v["mult"] / (v["mult"] + 1)
    elif v["ask"] in miss:
        target = rest
    else:
        target = p[v["ask"]]
    ok = nums(ans[-1])[0] == target * v["trials"]
    if level == "foundational":
        ok = ok and nums(ans[0])[0] == rest
    if level == "core":
        i, j = v["orPair"]
        ok = ok and nums(ans[0])[0] == p[i] + p[j]
    return ok, f"expected {target * v['trials']}"


# ---------------------------------------------------------------- prob-relative-frequency


def prob_relative_frequency(v, ans, level):
    if v.get("tier") == "H":
        (n1, r1), (n2, r2) = v["trials"]
        if level == "foundational":
            count = q(v["rf"]) * n1
            return nums(ans[0])[0] == count and frac_of(ans[1]) == (count + r2) / (n1 + n2), "H combine"
        p = F(r1 + r2, n1 + n2)
        if level == "core":
            return nums(ans[0])[0] == p * v["next"], "H estimate"
        return frac_of(ans[0]) == p * (1 - p) + (1 - p) * p, "H exactly once"
    if level == "foundational":
        N = sum(v["freq"])
        rf = F(v["freq"][v["colour"]], N)
        return frac_of(ans[0]) == rf and nums(ans[1])[0] == rf * v["more"], f"{rf}"
    if level == "core":
        return ans[0].startswith("Probably not") and nums(ans[0]) == [F(v["rolls"], 6), v["sixes"]] and v["rolls"] > v["small"][0] and ans[1].startswith(v["names"][0]), "fair"
    (n1, r1), (n2, r2) = v["trials"]
    p = F(r1 + r2, n1 + n2)
    return frac_of(ans[0]) == p * p, f"{p}²"


# ---------------------------------------------------------------- prob-sample-space


def prob_sample_space(v, ans, level):
    pairs = [(x, y) for x in v["a"] for y in v["b"]]
    n = len(pairs)
    if v.get("tier") == "H":
        if level == "foundational":
            over = [(x, y) for x, y in pairs if x + y > v["target"]]
            top = [1 for x, y in over if x == max(v["a"])]
            fr = [F(int(a), int(b)) for a, b in re.findall(r"\\frac\{(\d+)\}\{(\d+)\}", ans[0] + ans[1])]
            return fr == [F(len(over), n), F(len(top), len(over))], "H conditional"
        if level == "core":
            e = F(sum(1 for x, y in pairs if x * y % 2 == 0), n)
            both, one = e * e, 2 * e * (1 - e)
            return ans[0].startswith("Win both" if both > one else "Win exactly one") and frac_of(ans[0]) == both, "H twice"
        wins = F(sum(1 for x, y in pairs if x + y >= v["target"]), n) * v["plays"]
        prize = (v["plays"] * v["costP"] - v["profitP"]) / wins
        return nums(ans[0])[0] * 100 == prize, f"prize {prize}p"
    if level == "foundational":
        totals = [x + y for x, y in pairs]
        counts = {t: totals.count(t) for t in totals}
        mode = max(counts, key=lambda t: (counts[t], -t))
        return frac_of(ans[0]) == F(counts[v["target"]], n) and ans[1] == str(mode), f"{counts}"
    if level == "core":
        even = sum(1 for x, y in pairs if x * y % 2 == 0)
        fr = [F(int(a), int(b)) for a, b in re.findall(r"\\frac\{(\d+)\}\{(\d+)\}", ans[0])]
        winner = v["names"][0] if 2 * even > n else v["names"][1]
        return ans[0].startswith("No") and fr == [F(even, n), F(n - even, n)] and winner in ans[0], f"{even}/{n}"
    wins = F(sum(1 for x, y in pairs if x + y >= v["target"]), n) * v["plays"]
    profit = F(v["plays"] * v["costP"]) - wins * v["prizeP"]
    return nums(ans[0])[0] * 100 == profit, f"{profit}p"


# ---------------------------------------------------------------- prob-tree-diagram


def prob_tree_diagram(v, ans, level):
    p_, q_ = q(v["p"]), q(v["q"])
    tier = v.get("tier")
    r, b = v["r"], v["b"]
    n = r + b
    if tier == "H" and level == "foundational":
        both = p_ * q_
        q2 = both / p_
        one = p_ * (1 - q2) + (1 - p_) * q2
        done = [F(x) for x in re.findall(r"\d+\.\d+|\d+", ans[0])]
        return F(ans[1]) == one and done == [1 - p_, q2, 1 - q2], f"exactly one {float(one)}"
    if tier != "H" and level == "core":
        diff = 2 * F(r, n) * F(b, n)
        raw = [tuple(map(int, m)) for m in re.findall(r"\\frac\{(\d+)\}\{(\d+)\}", ans[0])]
        return frac_of(ans[1]) == diff and raw == [(r, n), (b, n)], f"different {diff}"
    if level == "foundational" or (level == "stretch" and tier != "H"):
        neither = (1 - p_) * (1 - q_)
        if level == "foundational":
            done = [F(x) for x in re.findall(r"\d+\.\d+|\d+", ans[0])]
            return F(ans[1]) == neither and done == [1 - p_, q_, 1 - q_], f"expected {float(neither)}"
        got = [F(x) for x in re.findall(r"\d+\.\d+|\d+", ans[0])]
        return ans[0].startswith("Yes" if 1 - neither > F(1, 2) else "No") and got == [F(1), 1 - p_, 1 - q_, 1 - neither, F(1, 2)], "decision"
    if level == "core":
        same = F(r, n) * F(r - 1, n - 1) + F(b, n) * F(b - 1, n - 1)
        raw = [tuple(map(int, m)) for m in re.findall(r"\\frac\{(\d+)\}\{(\d+)\}", ans[0])]
        return frac_of(ans[1]) == same and raw == [(r - 1, n - 1), (b, n - 1), (r, n - 1), (b - 1, n - 1)], f"expected {same}"
    P = F(r * (r - 1), n * (n - 1))
    c = F(r * (r - 1)) / P
    root = (1 + math.isqrt(int(1 + 4 * c))) // 2
    return nums(ans[1])[0] == root and f"n^2 - n - {int(c)} = 0" in ans[0], f"expected n = {root}"


# ---------------------------------------------------------------- prob-two-way-table


def prob_two_way_table(v, ans, level):
    g, shown = v["grid"], v["shown"]
    val = [[g[r][c] if shown[r][c] else None for c in range(4)] for r in range(3)]
    lines = [[(r, 0), (r, 1), (r, 2), (r, 3)] for r in range(3)] + [[(0, c), (1, c), (2, c)] for c in range(4)]
    changed = True
    while changed:
        changed = False
        for ln in lines:
            gaps = [(r, c) for r, c in ln if val[r][c] is None]
            if len(gaps) != 1:
                continue
            (gr, gc), tot = gaps[0], ln[-1]
            parts = [val[r][c] for r, c in ln[:-1] if (r, c) != (gr, gc)]
            val[gr][gc] = sum(parts) if (gr, gc) == tot else val[tot[0]][tot[1]] - sum(parts)
            changed = True
    if any(x is None for row in val for x in row) or val != g:
        return False, "table not reconstructable"
    rows = [[int(n) for n in m] for m in re.findall(r": (\d+), (\d+), (\d+), (\d+)", ans[0].replace("\xa0", ""))]
    if rows != val:
        return False, "completed table text"
    r, c = v["askRow"], v["askCol"]
    if v.get("tier") == "H":
        if level == "foundational":
            expect = F(val[0][c], val[0][3]) * F(val[1][c], val[1][3])
        elif level == "core":
            expect = F(val[r][c], val[0][c] + val[1][c])
        else:
            k, m = val[r][c], val[r][3]
            expect = F(k, m) * F(k - 1, m - 1)
    else:
        expect = F(val[r][3], val[2][3]) if level == "foundational" else F(val[r][3] - val[r][c], val[r][3])
    return frac_of(ans[1]) == expect, f"expected {expect}"


CHECKS = {
    "ratio-speed-journey": ratio_speed_journey,
    "ratio-three-part": ratio_three_part,
    "prob-algebra-table": prob_algebra_table,
    "prob-frequency-tree": prob_frequency_tree,
    "prob-missing-expected": prob_missing_expected,
    "prob-relative-frequency": prob_relative_frequency,
    "prob-sample-space": prob_sample_space,
    "prob-tree-diagram": prob_tree_diagram,
    "prob-two-way-table": prob_two_way_table,
}
