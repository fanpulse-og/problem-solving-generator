"""
Independent Python solutions for the templates that split thin GCSE
statistics topics into separate question types (histograms, grouped data,
sampling, scatter graphs).

Each function re-solves the question from its given values with exact
fractions and compares with the answers the app shows. Loaded by
crosscheck.py. Helpers are copied, since python -I puts nothing on sys.path.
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
    """All numbers in an answer (KaTeX $…$ removed first), fractions as fractions."""
    t = re.sub(r"\$[a-z]\$", "", text).replace("\xa0", "").replace(" ", "").replace(" ", "").replace(",", " ").replace("−", "-")
    out = []
    for m in re.finditer(r"(\d+)?\\frac\{(\d+)\}\{(\d+)\}|(\d+(?:\.\d+)?)", t):
        if m.group(2):
            whole = int(m.group(1) or 0)
            out.append(whole + F(int(m.group(2)), int(m.group(3))))
        else:
            out.append(F(m.group(4)))
    return out


def one(text):
    n = nums(text)
    return n[0] if len(n) == 1 else None


def round_dp(x, dp):
    x = F(x)
    return F((Decimal(x.numerator) / Decimal(x.denominator)).quantize(Decimal(1).scaleb(-dp), rounding=ROUND_HALF_UP))


def result(ok, expect):
    return (True, "") if ok else (False, f"expected {expect}")


def pairs_after_colon(text):
    """'20 < $l$ ≤ 50: 0.5; 60 < $l$ ≤ 100: 1.3' -> {(20, 50): 0.5, (60, 100): 1.3}"""
    return {(int(lo), int(hi)): F(x) for lo, hi, x in re.findall(r"(\d+) < \$[a-z]\$ ≤ (\d+): ([\d.]+)", text)}


# ---------------------------------------------------------------- histograms


def hist(v):
    """Classes, frequency densities and frequencies from the bar heights in squares."""
    b, k, s = v["bounds"], v["k"], q(v["s"])
    cls = [(b[i], b[i + 1]) for i in range(len(k))]
    dens = [s * x for x in k]
    fr = [d * (hi - lo) for d, (lo, hi) in zip(dens, cls)]
    return cls, dens, fr


def stats_histogram_draw(v, ans, level):
    cls, dens, fr = hist(v)
    if level == "foundational":
        want = {c: d for c, d, sh in zip(cls, dens, v["shown"]) if not sh}
        return result(pairs_after_colon(ans[0]) == want, want)
    if level == "core":
        wf = {c: f for c, f, g in zip(cls, fr, v["given"]) if not g}
        wd = {c: d for c, d, sh in zip(cls, dens, v["shown"]) if not sh}
        return result(pairs_after_colon(ans[0]) == wf and pairs_after_colon(ans[1]) == wd, (wf, wd))
    i = v["given"].index(True)
    # Scale from the known class: frequency per (square × unit of width).
    per = fr[i] / (v["k"][i] * (cls[i][1] - cls[i][0]))
    want = {c: per * kk * (c[1] - c[0]) for c, kk, g in zip(cls, v["k"], v["given"]) if not g}
    return result(pairs_after_colon(ans[0]) == want, want)


# ---------------------------------------------------------------- stats-histogram-estimates


def stats_histogram_estimates(v, ans, level):
    cls, dens, fr = hist(v)
    n = sum(fr)

    def cum(x):
        """Estimated number of values up to x (values spread evenly in each class)."""
        return sum(d * (min(hi, x) - lo) for (lo, hi), d in zip(cls, dens) if min(hi, x) > lo)

    def inverse(target):
        # Bisection on the increasing function cum, then snap to exact.
        lo, hi = F(cls[0][0]), F(cls[-1][1])
        for _ in range(60):
            mid = (lo + hi) / 2
            if cum(mid) < target:
                lo = mid
            else:
                hi = mid
        x = round_dp(hi, 1)
        return x if cum(x) == target else None

    if level == "foundational":
        want = cum(v["hi"]) - cum(v["lo"])
        return result(one(ans[0]) == want and want.denominator == 1, want)
    if level == "core":
        want = inverse(n / 2)
        return result(want is not None and nums(ans[0])[0] == want, want)
    a, b = inverse(n / 4), inverse(3 * n / 4)
    return result(a is not None and b is not None and nums(ans[0])[0] == b - a, (a, b))


# ---------------------------------------------------------------- stats-grouped-limits

GL_F = [(0, 10), (10, 5), (0, 15), (0, 20)]  # (start, width)
GL_H = [(0, 5), (1, 10), (1, 5), (0, 4)]


def stats_grouped_limits(v, ans, level):
    f = v["f"]
    n = sum(f)
    if v["tier"] != "H":
        start, w = GL_F[v["ctx"]]
        bounds = [(start + i * w, start + (i + 1) * w) for i in range(len(f))]
        # Sort the values class by class; the median position(s).
        order = [i for i, c in enumerate(f) for _ in range(c)]
        mids = {order[(n - 1) // 2], order[n // 2]}
        if len(mids) != 1:
            return False, "median not in one class"
        m = mids.pop()
        if level == "foundational":
            lo, hi = map(int, re.findall(r"\d+", ans[0])[:2])
            return result((lo, hi) == bounds[m] and one(ans[1]) == bounds[-1][1] - bounds[0][0], bounds[m])
        if level == "core":
            above = sum(c for (lo, _), c in zip(bounds, f) if lo >= bounds[v["x"]][0])
            want = F(above * 100, n)
            return result(one(ans[0]) == want, want)
        return result(ans[0].startswith("Yes" if m == v["x"] else "No"), m)
    start, w = GL_H[v["ctx"]]
    lows = [start + i * w for i in range(len(f))]
    highs = [x + w - 1 for x in lows]
    least = sum(a * b for a, b in zip(f, lows))
    most = sum(a * b for a, b in zip(f, highs))
    if level == "foundational":
        return result(one(ans[0]) == least and one(ans[1]) == F(most, n), (least, F(most, n)))
    if level == "core":
        # Solve for x from the least possible total, as if f[x] were unknown.
        i = v["x"]
        rest = least - f[i] * lows[i]
        x = F(least - rest, lows[i])
        return result(one(ans[0]) == x and one(ans[1]) == most, (x, most))
    return result(ans[0].startswith("Yes" if F(most, n) > v["x"] else "No"), F(most, n))


# ---------------------------------------------------------------- stats-sampling


def stats_sampling(v, ans, level):
    pop, n, c, ask = v["pop"], v["n"], v["counts"], v["ask"]
    if v["tier"] != "H":
        if level == "foundational":
            want = F(c[0], n) * pop
            return result(one(ans[0]) == want, want)
        if level == "core":
            a, b = ask
            w = [F(c[a], n) * pop, F(c[a] - c[b], n) * pop]
            return result([one(x) for x in ans] == w, w)
        # Sample proportion against the fraction in the claim.
        yes = F(c[0], n) > F(1, ask[0])
        return result(ans[0].startswith("Yes" if yes else "No"), yes)
    a, b = ask
    if level == "foundational":
        w = [F(c[a], pop) * n, F(c[b], pop) * n]
        return result([one(x) for x in ans] == w, w)
    if level == "core":
        in_a = F(c[a], pop) * n  # shown in the question
        size = in_a * pop / c[a]
        w = [size, F(c[b], pop) * size]
        return result([one(x) for x in ans] == w, w)
    size = F(v["k"]) * pop / (c[a] - c[b])
    return result(one(ans[0]) == size, size)


# ---------------------------------------------------------------- stats-scatter-reading


def stats_scatter_reading(v, ans, level):
    pts = [tuple(p) for p in v["pts"]]
    n = len(pts)
    a, b = v["a"], v["b"]
    if v["tier"] != "H":
        if level == "foundational":
            w = [sum(1 for x, _ in pts if x > a), sum(1 for x, y in pts if x > a and y > b)]
            return result([one(t) for t in ans] == w, w)
        if level == "core":
            frac_ = F(sum(1 for x, y in pts if y > x), n)
            top = max(pts)
            got = re.search(r"\\frac\{(\d+)\}\{(\d+)\}", ans[0])
            g = F(int(got.group(1)), int(got.group(2))) if got else one(ans[0])
            return result(g == frac_ and one(ans[1]) == top[1], (frac_, top[1]))
        ok = all(y > b for x, y in pts if x > a)
        return result(ans[0].startswith("Yes" if ok else "No"), ok)
    if level == "foundational":
        w = [F(sum(x for x, _ in pts), n), F(sum(y for _, y in pts), n)]
        return result(nums(ans[0]) == w, w)
    if level == "core":
        w = F(100 * sum(1 for x, y in pts if y - x > 10), n)
        return result(one(ans[0]) == w, w)
    w = F(a, 10) * (n + 1) - sum(x for x, _ in pts)
    return result(one(ans[0]) == w, w)


CHECKS = {
    "stats-scatter-reading": stats_scatter_reading,
    "stats-sampling": stats_sampling,
    "stats-grouped-limits": stats_grouped_limits,
    "stats-histogram-estimates": stats_histogram_estimates,
    "stats-histogram-draw": stats_histogram_draw,
}
