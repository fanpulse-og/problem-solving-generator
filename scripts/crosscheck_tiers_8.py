"""
Independent Python solutions for the KS3 / Foundation / Higher versions of
group 8's templates (prob-venn-diagram, stats-capture-recapture,
stats-combined-mean, stats-frequency-table, stats-grouped-mean,
stats-mean-missing, stats-median-range, stats-pie-chart, stats-scatter-graph,
stats-stem-leaf).

Each function re-solves the question from its given values with exact
fractions and compares with the answers the app shows. Loaded by
crosscheck.py, whose CHECKS these entries override. Helpers are copied from
crosscheck.py, since python -I puts nothing on sys.path.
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
    t = text.replace("\xa0", "").replace("\u202f", "").replace(" ", "").replace(",", " ")
    out = []
    for m in re.finditer(r"(\d+)?\\frac\{(\d+)\}\{(\d+)\}|(\d+(?:\.\d+)?)", t):
        if m.group(2):
            whole = int(m.group(1) or 0)
            out.append(whole + F(int(m.group(2)), int(m.group(3))))
        else:
            out.append(F(m.group(4)))
    return out


def frac_of(text):
    m = re.search(r"\\frac\{(\d+)\}\{(\d+)\}", text)
    return F(int(m.group(1)), int(m.group(2))) if m else F(nums(text)[0])


def round_dp(x, dp):
    x = F(x)
    return F((Decimal(x.numerator) / Decimal(x.denominator)).quantize(Decimal(1).scaleb(-dp), rounding=ROUND_HALF_UP))


def shown_dp(x, dp=1):
    """The value as the app shows it: exact if it terminates within dp places, else rounded."""
    x = F(x)
    return x if (x * 10**dp).denominator == 1 else round_dp(x, dp)


# ---------------------------------------------------------------- prob-venn-diagram

VENN_SETS = [
    lambda x: x % 2 == 1,
    lambda x: 24 % x == 0,
    lambda x: 36 % x == 0,
    lambda x: x > 1 and all(x % d for d in range(2, x)),
    lambda x: math.isqrt(x) ** 2 == x,
]


def prob_venn_diagram(v, ans, level):
    tier = v["tier"]
    if level == "core":
        N, a = v["N"], v["a"]
        inB = VENN_SETS[v["setB"]]
        region = lambda x: "A and B" if x % a == 0 and inB(x) else "A only" if x % a == 0 else "B only" if inB(x) else "outside"
        want_regions = {r_: ", ".join(str(x) for x in range(1, N + 1) if region(x) == r_) for r_ in ("A only", "A and B", "B only", "outside")}
        got_regions = {k_: v_.strip() for k_, v_ in re.findall(r"(A only|A and B|B only|outside): ([\d, ]+)", ans[0])}
        both = sum(1 for x in range(1, N + 1) if x % a == 0 and inB(x))
        inb = sum(1 for x in range(1, N + 1) if inB(x))
        union = sum(1 for x in range(1, N + 1) if x % a == 0 or inB(x))
        want = F(both, N) if tier == "KS3" else F(both, inb) if tier == "H" else F(union, N)
        return frac_of(ans[1]) == want and got_regions == want_regions, f"expected {want}"
    n = v["aOnly"] + v["both"] + v["bOnly"] + v["neither"]
    A_total, B_total = v["aOnly"] + v["both"], v["bOnly"] + v["both"]
    if tier == "H" and level == "foundational":
        # Probabilities in hundredths: rebuild the regions from P(A), P(B), P(A and B).
        a_only, b_only = A_total - v["both"], B_total - v["both"]
        neither = 100 - (A_total + B_total - v["both"])
        want = {"aOnly": a_only, "neither": neither, "union": A_total + B_total - v["both"]}[v["ask"]]
        regions = nums(ans[0])
        return regions == [F(a_only, 100), F(v["both"], 100), F(b_only, 100), F(neither, 100)] and nums(ans[1])[0] == F(want, 100), f"expected {F(want, 100)}"
    if tier == "KS3" and level == "foundational":
        return nums(ans[0])[0] == A_total and frac_of(ans[1]) == F(v["both"], n), "count or probability"
    if tier == "KS3" and level == "stretch":
        both = A_total + B_total - (n - v["neither"])
        regions = [int(x) for x in re.findall(r"\d+", ans[0])]
        return regions == [A_total - both, both, B_total - both, v["neither"]] and frac_of(ans[1]) == F(A_total - both, n), "regions or probability"
    if level == "foundational":
        a_only, b_only = A_total - v["both"], B_total - v["both"]
        neither = n - a_only - b_only - v["both"]
        want = {"aOnly": a_only, "neither": neither, "one": a_only + b_only}[v["ask"]]
        regions = [int(x) for x in re.findall(r"\d+", ans[0])]
        return frac_of(ans[1]) == F(want, n) and regions == [a_only, v["both"], b_only, neither], f"expected {F(want, n)}"
    x = F(n - B_total - v["neither"], v["k"])
    want = x / B_total if tier == "H" else (v["k"] * x + B_total - x) / n
    return frac_of(ans[0]) == want, f"expected {want}"

# ---------------------------------------------------------------- stats-stem-leaf


def lead(text):
    return nums(text)[0]


def stats_stem_leaf(v, ans, level):
    xs = sorted(v["values"])
    n = len(xs)
    med = F(xs[(n - 1) // 2] + xs[n // 2], 2)
    tier = v.get("tier", "F")
    if tier == "KS3":
        if level == "foundational":
            counts = {x: xs.count(x) for x in xs}
            top = max(counts.values())
            modes = [x for x, c in counts.items() if c == top]
            return lead(ans[0]) == xs[-1] and len(modes) == 1 and lead(ans[1]) == modes[0] and lead(ans[2]) == xs[-1] - xs[0], "greatest, mode or range"
        if level == "core":
            rows = {}
            for x in v["order"]:
                rows.setdefault(x // 10, []).append(x % 10)
            want = "; ".join(f"{s_} | {' '.join(str(l) for l in sorted(rows.get(s_, [])))}" for s_ in range(min(rows), max(rows) + 1))
            got = re.sub(r"\s+", " ", ans[0].split(" (Key")[0])
            return got == want and lead(ans[1]) == med, f"expected {want}"
        k = sum(1 for x in xs if x > v["cut"])
        return lead(ans[0]) == med and ans[1].startswith("Yes") == (2 * k > n), f"{k} of {n}"
    if tier == "H":
        lq, uq = xs[(n + 1) // 4 - 1], xs[3 * (n + 1) // 4 - 1]
        if level == "foundational":
            return lead(ans[0]) == med and lead(ans[1]) == uq - lq, f"median {med}, IQR {uq - lq}"
        if level == "core":
            got = nums(ans[0])
            avg_ok = ("greater (median" in ans[1]) == (med > v["m2"])
            spread_ok = ("more spread out" in ans[1]) == (uq - lq > v["q2"])
            return got[0] == med and got[1] == uq - lq and avg_ok and spread_ok, "median, IQR or comparison"
        h = v["hole"]
        stem = xs[h] // 10 * 10
        fits = []
        for leaf in range(10):
            ys = xs[:h] + [stem + leaf] + xs[h + 1:]
            if ys != sorted(ys):
                continue
            if ys[3 * (n + 1) // 4 - 1] - ys[(n + 1) // 4 - 1] == uq - lq:
                fits.append(leaf)
        return len(fits) == 1 and lead(ans[0]) == fits[0], f"fits {fits}"
    if level == "stretch":
        w = xs[0] - v["rise"] if v["low"] else xs[-1] + v["rise"]
        return lead(ans[0]) == w, f"expected {w}"
    if lead(ans[0]) != med:
        return False, f"median {med}"
    if level == "foundational":
        return lead(ans[1]) == xs[-1] - xs[0], "range"
    return lead(ans[1]) == F(100 * sum(1 for x in xs if x > v["cut"]), n), "percentage"

# ---------------------------------------------------------------- stats-pie-chart


def stats_pie_chart(v, ans, level):
    N, f = v["N"], v["freqs"]
    tier = v.get("tier", "F")
    angles = [F(k * 360, N) for k in f]
    if tier == "KS3":
        if level == "foundational":
            got = [F(x) for x in re.findall(r"(\d+)°", ans[1])]
            return nums(ans[0])[0] == F(360, N) and got == angles, f"expected {angles}"
        if level == "core":
            a, b = v["ask"]
            c = v["third"]
            return nums(ans[0])[0] == angles[a] * N / 360 and nums(ans[1])[0] == (angles[b] - angles[c]) * N / 360, "count or difference"
        a, b = v["ask"]
        k = f[a] - f[b]
        want = 360 / ((angles[a] - angles[b]) / k)
        return nums(ans[0])[0] == want, f"expected {want}"
    if tier == "H":
        if level == "foundational":
            i0, i1 = v["ask"]
            d0, d1 = v["d"]
            rest = [j for j in range(len(f)) if j not in (i0, i1, v["third"])][0]
            x = F(360 - d0 - d1 - angles[rest], 4)
            want = (2 * x + d0) * N / 360
            return nums(ans[0])[0] == want, f"expected {want}"
        if level == "core":
            i, j = v["ask"]
            r = F(f[i], f[j])
            left = 360 - sum(a for k_, a in enumerate(angles) if k_ not in (i, j))
            ai = left * r.numerator / (r.numerator + r.denominator)
            want = ai / (angles[v["third"]] / f[v["third"]])
            return nums(ans[0])[0] == want, f"expected {want}"
        i = v["ask"][0]
        y7 = angles[i] / (F(360, N))
        y11 = F(v["freqs2"][i] * 360, v["N2"]) / F(360, v["N2"])
        want = (y7 + y11) / (N + v["N2"]) * 360
        return nums(ans[0])[0] == want, f"expected {want}"
    if level == "foundational":
        a, b = v["ask"]
        angle = F(f[a] * 360, N)
        return nums(ans[0])[0] == angle and frac_of(ans[1]) == F(f[b], N), f"expected {angle}, {F(f[b], N)}"
    if level == "core":
        known, find = v["ask"]
        missing = 360 - sum(a for i, a in enumerate(angles) if i != find)
        want = missing / (angles[known] / f[known])
        return nums(ans[0])[0] == want, f"expected {want}"
    i = v["ask"][0]
    y7 = F(f[i] * 360, N) / 360 * N
    y11 = F(v["freqs2"][i] * 360, v["N2"]) / 360 * v["N2"]
    ok = ans[0].startswith("Yes" if y11 > y7 else "No") and nums(ans[0])[:4] == [y7, 7, y11, 11]
    return ok, f"Y7 {y7}, Y11 {y11}"

# ---------------------------------------------------------------- stats-capture-recapture


def stats_capture_recapture(v, ans, level):
    if v.get("tier") == "F":
        M = v["M"]
        if level == "foundational":
            N = F(M * v["S"], v["m"])
            return frac_of(ans[0]) == F(v["m"], v["S"]) and nums(ans[1])[0] == N, f"expected {N}"
        if level == "core":
            N = F(M) / F(v["pct"], 100)
            return nums(ans[0])[0] == N, f"expected {N}"
        n1, n2 = F(M * v["S"], v["m"]), F(M * v["S2"], v["m2"])
        better = v["name"] if v["S"] > v["S2"] else v["name2"]
        return nums(ans[0]) == [n1, n2] and ans[1].startswith(better), f"expected {n1}, {n2}"
    N = F(v["M"] * v["S"], v["m"])
    if level != "stretch":
        return nums(ans[0])[0] == N, f"expected {N}"
    got = [int(t) for t in re.findall(r"\d+", ans[0].replace(" ", "").replace(" ", ""))]
    ok = ans[0].startswith("Yes" if N > v["claim"] else "No") and got[:2] == [N, v["claim"]] and "too big" in ans[1]
    return ok, f"expected {N}"

# ---------------------------------------------------------------- stats-combined-mean


def stats_combined_mean(v, ans, level):
    n1, n2, m1, m2 = v["n1"], v["n2"], v["m1"], q(v["m2"])
    if v.get("tier") == "H":
        if level == "foundational":
            want = (n1 * m1 + n2 * m2 + v["n3"] * v["m3"]) / F(n1 + n2 + v["n3"])
            return nums(ans[0])[0] == want, f"expected {want}"
        M = (n1 * m1 + n2 * m2) / F(n1 + n2)
        if level == "core":
            # n1 (M - m1) = n (m2 - M)
            n = n1 * (M - m1) / (m2 - M)
            return nums(ans[0])[0] == n, f"expected {n}"
        r = (m2 - M) / (M - m1)  # n1 : n2
        a = v["T"] * r.numerator / (r.numerator + r.denominator)
        return nums(ans[0]) == [r.numerator, r.denominator] and nums(ans[1])[0] == a, f"expected {r}, {a}"
    overall = (n1 * m1 + n2 * m2) / (n1 + n2)
    if level == "stretch":
        back = (overall * (n1 + n2) - n1 * m1) / n2
        return nums(ans[0])[0] == back, f"expected {back}"
    expect = overall if v["exact"] else round_dp(overall, 1)
    ok = nums(ans[-1])[0] == expect
    if level == "foundational":
        ok = ok and nums(ans[0])[0] == n1 * m1
    return ok, f"expected {float(expect)}"

# ---------------------------------------------------------------- stats-mean-missing


def stats_mean_missing(v, ans, level):
    mean = q(v["mean"])
    known = v["known"]
    if v.get("tier") == "H":
        if level == "foundational":
            want = (mean * v["n"] - q(v["m1"]) * v["part"]) / (v["n"] - v["part"])
            return nums(ans[0])[0] == want, f"expected {want}"
        if level == "core":
            n = len(known) + 2
            y = (mean * n - sum(known) - v["a"]) / 2
            return nums(ans[0]) == [y + v["a"], y], f"expected y = {y}"
        # x^2 + 2x + (a + K - 5 mean) = 0: the positive root by the formula.
        c = v["a"] + sum(known) - 5 * mean
        x = (-2 + F(math.isqrt(int(4 - 4 * c)))) / 2
        ok = (4 - 4 * c) == math.isqrt(int(4 - 4 * c)) ** 2 and nums(ans[1])[-1] == x and nums(ans[0])[-2] == -c
        return ok, f"expected x = {x}, c = {c}"
    if level == "stretch":
        x = (5 * mean - sum(known) - v["a"]) / (2 + v["k"])
    else:
        x = mean * (len(known) + 1) - sum(known)
    ok = nums(ans[-1])[-1] == x
    if level == "foundational":
        ok = ok and nums(ans[0])[0] == mean * (len(known) + 1)
    return ok, f"expected {x}"


# ---------------------------------------------------------------- stats-median-range


def stats_median_range(v, ans, level):
    vals = v["values"]
    if v.get("tier") == "H":
        return median_range_h(v, ans, level)

    def median(xs):
        s = sorted(xs)
        n = len(s)
        return F(s[n // 2]) if n % 2 else F(s[n // 2 - 1] + s[n // 2], 2)

    if level == "foundational":
        c = min(vals[0], vals[1]) + (max(vals) - min(vals))
        return nums(ans[0])[0] == c and nums(ans[1])[0] == F(sum(vals), 3), "found"
    if level == "core":
        med, R = median(vals), max(vals) - min(vals)
        sols = [(c, d) for d in range(0, 250) for c in range(d + 1, 250) if median([vals[0], vals[1], c, d]) == med and max(vals[0], vals[1], c, d) - min(vals[0], vals[1], c, d) == R]
        return len(sols) == 1 and nums(ans[0])[:2] == [F(sols[0][0]), F(sols[0][1])], f"solutions {sols[:3]}"
    unk = v["unknown"]
    med, R = median(vals), max(vals) - min(vals)
    counts = {x: vals.count(x) for x in vals}
    mode = max(counts, key=counts.get)
    sols = []
    for x in range(0, 41):
        for y in range(0, 41):
            for z in range(0, 41):
                xs = list(vals)
                for i, val in zip(unk, (x, y, z)):
                    xs[i] = val
                if xs != sorted(xs):
                    continue
                cs = {t: xs.count(t) for t in xs}
                best = max(cs.values())
                modes = [t for t in cs if cs[t] == best]
                if max(xs) - min(xs) == R and median(xs) == med and best > 1 and modes == [mode]:
                    sols.append((x, y, z))
    return len(sols) == 1 and tuple(int(n) for n in nums(ans[0])) == sols[0], f"solutions {sols[:3]}"


def median_range_h(v, ans, level):
    vals = v["values"]
    if level == "foundational":
        M, md, R = F(sum(vals), 3), vals[1], vals[-1] - vals[0]
        s_ = 3 * M - md  # smallest + largest
        a, c = (s_ - R) / 2, (s_ + R) / 2
        return nums(ans[0]) == [a, md, c], f"expected {a}, {md}, {c}"
    if level == "core":
        m3, c3 = v["ex"][2]
        x = F(vals[2] - c3, m3)
        ys = [m * x + c for m, c in v["ex"]]
        return ys == sorted(ys) and nums(ans[0])[0] == ys[-1] - ys[0], f"expected {ys[-1] - ys[0]}"
    mode, md, R = vals[0], vals[2], vals[-1] - vals[0]
    total = sum(vals)  # 5 x mean
    want = [mode, mode, md, total - 2 * mode - md - (mode + R), mode + R]
    return [int(n) for n in nums(ans[0])] == want and want[2] < want[3] < want[4], f"expected {want}"


# ---------------------------------------------------------------- stats-frequency-table


def stats_frequency_table(v, ans, level):
    vals, f = v["values"], v["freqs"]
    if v.get("tier") == "H":
        return frequency_table_h(v, ans, level)
    if level == "foundational":
        data = [x for x, k in zip(vals, f) for _ in range(k)]
        n = len(data)
        med = F(data[n // 2]) if n % 2 else F(data[n // 2 - 1] + data[n // 2], 2)
        mode = max(set(data), key=data.count)
        mean = F(sum(data), n)
        return [F(a) for a in ans] == [mode, med, mean], f"expected {mode}, {med}, {mean}"
    unk = v["unknown"]
    known_n = sum(k for i, k in enumerate(f) if i not in unk)
    known_s = sum(x * k for i, (x, k) in enumerate(zip(vals, f)) if i not in unk)
    mean = F(sum(x * k for x, k in zip(vals, f)), sum(f))  # the mean stated in the question
    got = [int(t) for t in re.findall(r"= (\d+)", ans[0])]
    if level == "core":
        vx = vals[unk[0]]
        x = (mean * known_n - known_s) / (vx - mean)
        return got == [x], f"expected x = {x}"
    total = sum(f)
    va, vb = vals[unk[0]], vals[unk[1]]
    T = total - known_n
    S = mean * total - known_s
    y = (S - va * T) / (vb - va)
    x = T - y
    return got == [x, y], f"expected {x}, {y}"


def frequency_table_h(v, ans, level):
    vals, f = v["values"], v["freqs"]
    if level == "foundational":
        n, s_ = sum(f), sum(x * k for x, k in zip(vals, f))
        new = F(s_ + v["w"] * v["extra"], n + v["extra"])  # the stated new mean
        k = (new * n - s_) / (v["w"] - new)
        return nums(ans[0])[0] == F(s_, n) and nums(ans[1])[0] == k, f"expected {F(s_, n)}, {k}"
    unk = v["unknown"]
    got = [int(t) for t in re.findall(r"= (\d+)", ans[0])]
    if level == "core":
        i = unk[0]
        below, above = sum(f[:i]), sum(f[i + 1:])
        x = above - below + 1  # least x with x + below > above
        return got == [x], f"expected {x}"
    i, j = unk
    mean = F(sum(x * k for x, k in zip(vals, f)), sum(f))
    n0 = sum(k for c, k in enumerate(f) if c not in unk)
    s0 = sum(x * k for c, (x, k) in enumerate(zip(vals, f)) if c not in unk)
    p_, q_ = v["p"], v["q"]
    # s0 + vi x + vj (p x + q) = mean (n0 + x + p x + q)
    x = (mean * (n0 + q_) - s0 - vals[j] * q_) / (vals[i] + vals[j] * p_ - mean * (1 + p_))
    return got == [x, p_ * x + q_], f"expected {x}"


# ---------------------------------------------------------------- stats-grouped-mean


def stats_grouped_mean(v, ans, level):
    w, st, fr = v["width"], v["start"], v["freqs"]
    if v.get("tier") == "H":
        return grouped_mean_h(v, ans, level)
    mids = [F(2 * st + (2 * i + 1) * w, 2) for i in range(len(fr))]
    if level == "core":
        # The mean shown in the question, then solve for f linearly.
        mean = sum(m * f for m, f in zip(mids, fr)) / sum(fr)
        i = v["missing"]
        others = sum(m * f for j, (m, f) in enumerate(zip(mids, fr)) if j != i)
        fo = sum(f for j, f in enumerate(fr) if j != i)
        fval = (mean * fo - others) / (mids[i] - mean)
        return nums(ans[0])[0] == fval, f"f = {fval}"
    mean = sum(m * f for m, f in zip(mids, fr)) / sum(fr)
    expect = mean if (mean * 10).denominator == 1 else round_dp(mean, 1)
    k = 1 if level == "foundational" else 0
    ok = nums(ans[k])[0] == expect
    if level == "foundational":
        modal = fr.index(max(fr))
        ok = ok and nums(ans[0])[:2] == [st + modal * w, st + (modal + 1) * w]
    if level == "stretch":
        cut = (v["claimFrom"] - st) // w
        above = sum(fr[cut:])
        pct = F(above * 100, sum(fr))
        shown_pct = pct if (pct * 10).denominator == 1 else round_dp(pct, 1)
        ok = ok and ans[1].startswith("Yes" if pct > v["claimPct"] else "No") and nums(ans[1]) == [above, sum(fr), shown_pct, v["claimPct"]]
    return ok, f"mean {float(mean)}"


def grouped_mean_h(v, ans, level):
    fr = v["freqs"]
    b = v.get("bounds") or [v["start"] + i * v["width"] for i in range(len(fr) + 1)]
    mids = [F(b[i] + b[i + 1], 2) for i in range(len(fr))]
    n = sum(fr)
    mean = sum(m * f for m, f in zip(mids, fr)) / n
    if level == "core":
        i, j = v["missing"], v["missing2"]
        fo = sum(f for k, f in enumerate(fr) if k not in (i, j))
        so = sum(m * f for k, (m, f) in enumerate(zip(mids, fr)) if k not in (i, j))
        # f + g = n - fo; mi f + mj g = mean n - so
        g = (mean * n - so - mids[i] * (n - fo)) / (mids[j] - mids[i])
        f = n - fo - g
        return nums(ans[0]) == [f, g], f"expected {f}, {g}"
    expect = mean if (mean * 10).denominator == 1 else round_dp(mean, 1)
    ok = nums(ans[0])[0] == expect
    if level == "foundational":
        pos = F(n + 1, 2)
        cum, c = 0, 0
        for k, f in enumerate(fr):
            cum += f
            if cum >= pos:
                c = k
                break
        ok = ok and nums(ans[1])[:2] == [b[c], b[c + 1]]
        return ok, f"mean {float(mean)}, median class {c}"
    cut = v["cut"]
    est = sum(F(f * max(0, b[k + 1] - max(b[k], cut)), b[k + 1] - b[k]) for k, f in enumerate(fr))
    return ok and nums(ans[1])[0] == est, f"mean {float(mean)}, above {est}"


# ---------------------------------------------------------------- stats-scatter-graph


def stats_scatter_graph(v, ans, level):
    if v.get("tier") == "H":
        return scatter_graph_h(v, ans, level)
    ctx = [(0, 5), (10, 10), (0, 5), (0, 20)][v["ctx"]]
    x0, ys = ctx
    pts = v["pts"][:-1] if v["outlier"] else v["pts"]
    n = len(pts)
    mx, my = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
    b = sum((p[0] - mx) * (p[1] - my) for p in pts) / sum((p[0] - mx) ** 2 for p in pts)
    L = lambda x: q(v["m"]) * (x - x0) + q(v["c"])
    if level == "foundational":
        o = v["pts"][-1]
        est = nums(ans[2])[0]
        return (ans[0].startswith("Positive") == (b > 0) and ans[1] == f"({o[0]}, {o[1]})" and est == L(v["x0"]) and abs(float(est) - (my + b * (v["x0"] - mx))) <= 2 * ys), f"LSQ {my + b * (v['x0'] - mx):.1f}"
    if level == "core":
        return nums(ans[0])[0] == v["x0"] and nums(ans[1])[0] == v["xFar"] > max(p[0] for p in pts), "reverse"
    return nums(ans[0])[0] == abs(q(v["m"])) and abs(float(nums(ans[0])[0]) - abs(b)) <= abs(float(q(v["m"]))) * 0.5 and ans[1].startswith("No"), f"LSQ slope {b:.2f}"


def signed(text):
    t = text.replace("−", "-").replace(" ", "")
    return [F(x) for x in re.findall(r"-?\d+(?:\.\d+)?", t)]


def scatter_graph_h(v, ans, level):
    x0 = [0, 10, 0, 0][v["ctx"]]
    pts = v["pts"]
    n = len(pts)
    mx, my = F(sum(p[0] for p in pts), n), F(sum(p[1] for p in pts), n)
    b = sum((p[0] - mx) * (p[1] - my) for p in pts) / sum((p[0] - mx) ** 2 for p in pts)
    m, c = q(v["m"]), q(v["c"])
    k = c - m * x0  # the drawn line at x = 0
    close_slope = abs(float(m - b)) <= abs(float(m)) * 0.5
    if level == "foundational":
        return signed(ans[0])[0] == m and close_slope and ("goes up" in ans[1]) == (m > 0), f"slope {float(b):.2f}"
    eq = signed(ans[0].split("(")[0].replace("y=", "").replace("y =", ""))
    ok = eq[:2] == [m, k] and close_slope
    if level == "stretch":
        ok = ok and signed(ans[1])[0] == m * v["xFar"] + k and v["xFar"] > max(p[0] for p in pts)
    return ok, f"expected m {m}, k {k}"


CHECKS = {
    "prob-venn-diagram": prob_venn_diagram,
    "stats-stem-leaf": stats_stem_leaf,
    "stats-pie-chart": stats_pie_chart,
    "stats-capture-recapture": stats_capture_recapture,
    "stats-combined-mean": stats_combined_mean,
    "stats-mean-missing": stats_mean_missing,
    "stats-median-range": stats_median_range,
    "stats-frequency-table": stats_frequency_table,
    "stats-grouped-mean": stats_grouped_mean,
    "stats-scatter-graph": stats_scatter_graph,
}
