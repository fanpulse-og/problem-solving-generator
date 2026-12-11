"""
Independent Python solutions for the templates that split thin GCSE topics
into separate question types (probability: tree diagrams, Venn diagrams,
sample spaces, basic and experimental probability, listing and counting).

Each function re-solves the question from its given values with exact
fractions and compares with the answers the app shows. Loaded by
crosscheck.py. Helpers are copied, since python -I puts nothing on sys.path.
"""
import itertools
import math
import re
from fractions import Fraction as F


def q(x):
    if isinstance(x, dict) and "$q" in x:
        n, d = x["$q"].split("/")
        return F(int(n), int(d))
    return F(x)


def nums(text):
    """All numbers in an answer, with \\frac{a}{b} and mixed numbers read as fractions."""
    t = text.replace("\xa0", "").replace(" ", "").replace(" ", "").replace(",", " ").replace("−", "-")
    out = []
    for m in re.finditer(r"(\d+)?\\frac\{(\d+)\}\{(\d+)\}|(\d+(?:\.\d+)?)", t):
        if m.group(2):
            whole = int(m.group(1) or 0)
            out.append(whole + F(int(m.group(2)), int(m.group(3))))
        else:
            out.append(F(m.group(4)))
    return out


def one(text):
    """The single number in an answer."""
    n = nums(text)
    return n[0] if len(n) == 1 else None


def last(text):
    return nums(text)[-1]


def fail(expect):
    return False, f"expected {expect}"


def result(ok, expect):
    return (True, "") if ok else fail(expect)


# ---------------------------------------------------------------- prob-tree-dependent


def prob_tree_dependent(v, ans, level):
    pa, a, b = q(v["pA"]), q(v["a"]), q(v["b"])
    late = pa * a + (1 - pa) * b
    if v["tier"] != "H":
        if level == "foundational":
            n = nums(ans[0])
            ok = n == [1 - pa, 1 - a, 1 - b] and one(ans[1]) == pa * a
            return result(ok, (1 - pa, 1 - a, 1 - b, pa * a))
        if level == "core":
            return result(one(ans[0]) == late, late)
        return result(one(ans[0]) == late * v["n"], late * v["n"])
    if level == "foundational":
        return result(one(ans[0]) == late and one(ans[1]) == pa * a / late, (late, pa * a / late))
    if level == "core":
        given = late  # the overall probability stated in the question
        miss = (given - pa * a) / (1 - pa)
        return result(one(ans[0]) == miss, miss)
    return result(one(ans[0]) == 2 * late * (1 - late), 2 * late * (1 - late))


# ---------------------------------------------------------------- prob-three-events


def prob_three_events(v, ans, level):
    p = [q(x) for x in v["p"]]
    dist = [F(0)] * 4
    for bits in itertools.product([0, 1], repeat=3):
        pr = F(1)
        for b, x in zip(bits, p):
            pr *= x if b else 1 - x
        dist[sum(bits)] += pr
    tier = v["tier"]
    same = (level != "stretch") if tier != "H" else (level != "core")
    if same and tier != "H" and level == "foundational":
        return result([one(a) for a in ans] == [dist[3], dist[0]], (dist[3], dist[0]))
    if same and tier != "H":
        return result(one(ans[0]) == 1 - dist[0], 1 - dist[0])
    if same:
        if level == "stretch":
            given = dist[3]
            root = [F(k, 10) for k in range(1, 10) if F(k, 10) ** 3 == given]
            if len(root) != 1:
                return False, "cube root"
            r = root[0]
            want = 3 * r * r * (1 - r)
        else:
            want = dist[2]
        return result(one(ans[0]) == want, want)
    want = dist[2] + dist[3] if tier == "H" else dist[1]
    return result(one(ans[0]) == want, want)


# ---------------------------------------------------------------- prob-tree-reverse


def prob_tree_reverse(v, ans, level):
    H = v["tier"] == "H"
    nA, rA, nB, rB, k = v["nA"], v["rA"], v["nB"], v["rB"], v["k"]

    def solve(f, given):
        return [x for x in range(1, 300) if f(x) == given]

    if not H and level == "foundational":
        given = F(rA * rB, nA * nB)
        xs = solve(lambda x: F(x, nA) * F(rB, nB), given)
        want = [xs[0], F(nA - xs[0], nA) * F(nB - rB, nB)]
        return result(len(xs) == 1 and [one(a) for a in ans] == want, want)
    if not H and level == "core":
        given = q(v["s"]) ** 2
        p = F(math.isqrt(given.numerator), math.isqrt(given.denominator))
        return result(p * p == given and one(ans[0]) == (1 - p) ** 2, (1 - p) ** 2)
    if not H:
        given = F(rA * rB + (nA - rA) * k, nA * (rB + k))
        xs = solve(lambda x: F(rA, nA) * F(rB, rB + x) + F(nA - rA, nA) * F(x, rB + x), given)
        return result(xs == [k] and one(ans[0]) == k, xs)
    if level == "foundational":
        given = F(k * rA * rA, nA * nB)
        xs = solve(lambda x: F(x, nA) * F(k * x, nB), given)
        x = xs[0]
        want = [x, 1 - F(nA - x, nA) * F(nB - k * x, nB)]
        return result(len(xs) == 1 and [one(a) for a in ans] == want, want)
    if level == "core":
        given = F(rA * (rB + 1) + (nA - rA) * rB, nA * (rB + nB + 1))
        xs = solve(lambda x: F(rA, nA) * F(x + 1, x + nB + 1) + F(nA - rA, nA) * F(x, x + nB + 1), given)
        return result(len(xs) == 1 and one(ans[0]) == xs[0], xs)
    r0, kk = rA, rB
    given = F((r0 + kk) * (r0 + kk - 1), (2 * r0 + kk) * (2 * r0 + kk - 1))
    xs = solve(lambda r: F(r + kk, 2 * r + kk) * F(r + kk - 1, 2 * r + kk - 1), given)
    return result(len(xs) == 1 and nums(ans[0])[0] == xs[0], xs)


# ---------------------------------------------------------------- prob-venn-three-sets

V3 = ["a", "b", "c", "ab", "ac", "bc", "abc", "none"]


def prob_venn_three_sets(v, ans, level):
    r = v["r"]
    H = v["tier"] == "H"
    people = []
    for k in V3:
        mem = (False, False, False) if k == "none" else tuple(ch in k for ch in "abc")
        people += [mem] * r[k]
    N = len(people)
    cnt = lambda f: sum(1 for p in people if f(p))
    pairs = [(0, 1), (0, 2), (1, 2)]
    ask = v["ask"]
    reads = (not H and level == "foundational") or (H and level == "core")
    if reads and not H:
        x, y = pairs[ask]
        want = [cnt(lambda p: p[x] and p[y]), F(cnt(lambda p: sum(p) == 1), N)]
        return result([one(a) for a in ans] == want, want)
    if reads:
        i, j, k = ask, (ask + 1) % 3, (ask + 2) % 3
        want = [cnt(lambda p: p[i] and p[j]), F(cnt(lambda p: not p[j] and not p[k]), N), F(cnt(lambda p: p[i] and p[k]), cnt(lambda p: p[i]))]
        return result([one(a) for a in ans] == want, want)
    if H and level == "stretch":
        # Unknown middle: solve region sums for x by trying every value.
        t = [cnt(lambda p, i=i: p[i]) for i in range(3)]
        pr = [cnt(lambda p, x=x, y=y: p[x] and p[y]) for x, y in pairs]
        none = cnt(lambda p: sum(p) == 0)
        xs = [x for x in range(0, 100) if t[0] + t[1] + t[2] - sum(pr) + x + none == N and min(pr) >= x]
        want = F(xs[0], t[ask])
        return result(len(xs) == 1 and one(ans[0]) == want, want)
    if not H and level == "stretch":
        k2 = cnt(lambda p: sum(p) >= 2)
        return result(ans[0].startswith("Yes") == (2 * k2 > N), k2)
    filled = [r[k] for k in V3]
    got = nums(ans[0])
    if got != filled:
        return fail(filled)
    if not H and level == "core":
        want = F(cnt(lambda p: sum(p) == 2), N)
        return result(one(ans[1]) == want, want)
    x, y = pairs[ask]
    want = F(cnt(lambda p: p[x] and p[y]), cnt(lambda p: p[x]))
    return result(one(ans[1]) == want, want)


# ---------------------------------------------------------------- prob-venn-algebra


def prob_venn_algebra(v, ans, level):
    H = v["tier"] == "H"
    a, both, b, none = v["a"], v["both"], v["b"], v["none"]
    N = a + both + b + none
    if not H and level == "foundational":
        want = [a + both + b, a, F(b + none, N)]
        return result([one(x) for x in ans] == want, want)
    m, c = v["m"], v["c"]
    if not H and level == "core":
        xs = [x for x in range(0, 60) if sum(m[i] * x + c[i] for i in range(3)) + none == N]
        x = xs[0]
        want = [x, F(m[0] * x + c[0] + none, N)]
        return result(len(xs) == 1 and [one(t) for t in ans] == want, want)
    if not H:
        given = F(both, N)
        xs = []
        for x in range(0, 60):
            tot = sum(m[i] * x + c[i] for i in range(3)) + none
            if tot > 0 and F(m[1] * x + c[1], tot) == given:
                xs.append(x)
        x = xs[0]
        want = m[0] * x + c[0] + m[1] * x + c[1]
        return result(len(xs) == 1 and one(ans[0]) == want, want)
    if level == "foundational":
        k = m[2]
        x = F(100 - both - none, 100) / (1 + k)
        want = [x, x + F(none, 100)]
        return result([one(t) for t in ans] == want, want)
    if level == "core":
        pa, pb, pab = F(a + both, N), F(b + both, N), F(both, N)
        indep = pa * pb == pab
        ok = ans[0].startswith("Yes" if indep else "No") and one(ans[1]) == F(a, a + none)
        return result(ok, (indep, F(a, a + none)))
    pa = F(a + both, 100)
    u = F(a + both + b, 100)
    p = (u - pa) / (1 - pa)
    return result(one(ans[0]) == p, p)


# ---------------------------------------------------------------- prob-bag-change


def prob_bag_change(v, ans, level):
    H = v["tier"] == "H"
    r, b, g, k, r2, b2 = v["r"], v["b"], v["g"], v["k"], v["r2"], v["b2"]
    if not H and level == "foundational":
        n = r + b + g
        want = [F(n - b, n), F(r + k, n + k)]
        return result([one(a) for a in ans] == want, want)
    if not H and level == "core":
        n = r + b
        target = F(r + k, n + k)  # the probability given in the question
        xs = [x for x in range(1, 500) if F(r + x, n + x) == target]
        return result(xs == [one(ans[0])], xs)
    if not H:
        pick = lambda pa, pb: "Bag A" if pa > pb else "Bag B"
        w1 = pick(F(r, r + b), F(r2, r2 + b2))
        w2 = pick(F(r - 1, r + b - 1), F(r2 + 1, r2 + b2 + 1))
        return result(ans[0].startswith(w1) and ans[1].startswith(w2), (w1, w2))
    if level == "foundational":
        p, qq, m = r, b, r2
        target = F(p * m + k, (p + qq) * m + k)
        # Solve (p m + k) / ((p + q) m + k) = t for m directly.
        t = target
        mm = (t * k - k) / (p - t * (p + qq))
        return result(mm.denominator == 1 and one(ans[0]) == (p + qq) * mm, (p + qq) * mm)
    if level == "core":
        a = F(r, r + b)
        c = F(r - k, r + b - k)
        # a n - k = c (n - k)  ->  n (a - c) = k - c k
        n = (k - c * k) / (a - c)
        return result(one(ans[0]) == n, n)
    nA, nB = r + b, r2 + b2
    x = F(r * nB - r2 * nA, nA + nB - r - r2)
    ok = F(r - x, nA - x) == F(r2 + x, nB + x)
    return result(ok and one(ans[0]) == x, x)


# ---------------------------------------------------------------- prob-listing-outcomes


def prob_listing_outcomes(v, ans, level):
    H = v["tier"] == "H"
    if not H and level == "foundational":
        outs = [(c, k) for c in "HT" for k in range(v["g"])]
        ok = len(ans[0].split(", ")) == len(outs) and one(ans[1]) == F(1, len(outs))
        return result(ok, len(outs))
    if not H and level == "core":
        ps = v["people"]
        pairs = list(itertools.combinations(ps, 2))
        want = F(sum(1 for p in pairs if ps[v["ask"]] in p), len(pairs))
        return result(len(ans[0].split("; ")) == len(pairs) and one(ans[1]) == want, want)
    if not H:
        two = sum(1 for c in itertools.product("HT", repeat=3) if c.count("H") == 2)
        return result(ans[0].startswith("No") and F(two, 8) != F(1, 4) and "\\frac{3}{8}" in ans[0], two)
    if level == "foundational":
        n, g = len(v["people"]), v["g"]
        pairs = list(itertools.combinations(range(n), 2))
        want = [len(pairs), F(sum(1 for a, b in pairs if b < g), len(pairs))]
        return result([one(a) for a in ans] == want, want)
    if level == "core":
        codes = list(itertools.product(range(v["d"]), repeat=v["g"]))
        diff = F(sum(1 for c in codes if len(set(c)) == len(c)), len(codes))
        want = diff if v["ask"] == 0 else 1 - diff
        return result(one(ans[0]) == want, want)
    t = [F(7, 10), F(4, 5), F(9, 10), F(19, 20), F(99, 100)][v["ask"]]
    d = v["d"]
    n = 1
    while 1 - F(d - 1, d) ** n <= t:
        n += 1
    return result(one(ans[0]) == n, n)


# ---------------------------------------------------------------- num-digit-cards


def num_digit_cards(v, ans, level):
    H = v["tier"] == "H"
    ds, L, even, over = v["digits"], v["len"], v["even"], v["over"]
    made = sorted({int("".join(map(str, p))) for p in itertools.permutations(ds, L) if p[0] != 0})
    par = lambda n: (n % 2 == 0) == even
    if not H and level == "foundational":
        want = [made, sum(1 for n in made if n > over)]
        got = [[int(x) for x in ans[0].split(", ")], one(ans[1])]
        return result(got == want, want)
    if not H and level == "core":
        want = sum(1 for n in made if par(n))
    elif not H:
        want = sum(1 for n in made if par(n) and n > over)
    elif level == "foundational":
        want = len(made)
    elif level == "core":
        want = sum(1 for n in made if par(n))
    else:
        want2 = [len(made), sum(1 for n in made if par(n))]
        return result([one(a) for a in ans] == want2, want2)
    return result(one(ans[0]) == want, want)


# ---------------------------------------------------------------- num-listing-totals


def num_listing_totals(v, ans, level):
    H = v["tier"] == "H"
    a, b, T = v["a"], v["b"], v["total"]
    if level == "foundational":
        ways = [(x, y) for x in range(1, T // a + 1) for y in range(1, T // b + 1) if a * x + b * y == T]
        if H:
            want = sum(1 for x, y in ways if y > x)
            return result(one(ans[0]) == want, want)
        got = [tuple(int(n) for n in re.findall(r"\d+", piece)) for piece in ans[0].split("; ")]
        return result(sorted(got) == sorted(ways), ways)
    if not H and level == "core":
        cs = v["coins"]
        sums = sorted({x + y for x, y in itertools.combinations(cs, 2)})
        got = []
        for piece in ans[0].split(", "):
            n = nums(piece)[0]
            got.append(int(n * 100) if "£" in piece else int(n))
        return result(got == sums and one(ans[1]) == sum(1 for s in sums if s > T), sums)
    if not H:
        ways = [(x, y) for x in range(1, T // a + 1) for y in range(1, T // b + 1) if a * x + b * y == T]
        got = [tuple(int(n) for n in re.findall(r"\d+", piece)) for piece in ans[0].split("; ")]
        return result(sorted(got) == sorted(ways) and one(ans[1]) == max(x + y for x, y in ways), ways)
    if level == "core":
        P, A = a, b
        want = sum(1 for w in range(1, P) for l in range(w, P) if 2 * (w + l) == P and w * l > A)
        return result(one(ans[0]) == want, want)
    m, n = v["coins"]
    want = len({i * a + j * b for i in range(m + 1) for j in range(n + 1) if i or j})
    return result(one(ans[0]) == want, want)


# ---------------------------------------------------------------- prob-relative-frequency-graph


def prob_relative_frequency_graph(v, ans, level):
    H = v["tier"] == "H"
    s = v["s"]
    rfs = {10 * (i + 1): F(x, 10 * (i + 1)) for i, x in enumerate(s)}  # what the graph shows
    if any((r * 20).denominator != 1 for r in rfs.values()):
        return False, "a point is not on the 0.05 grid"
    times = lambda n: rfs[n] * n
    if not H and level == "foundational":
        want = [rfs[v["n0"]], times(v["n0"])]
        return result([one(a) for a in ans] == want, want)
    if not H and level == "core":
        want = rfs[100] * v["k"]
        return result(nums(ans[0])[0] == rfs[100] and one(ans[1]) == want, want)
    if not H:
        p0 = [F(1, 2), F(1, 4)][v["ctx"]]
        fair = abs(rfs[100] - p0) <= F(1, 20)
        return result(ans[0].startswith("Yes" if fair else "No"), fair)
    N = 10 * len(s)
    if level == "foundational":
        want = (times(N) + v["k"]) / (N + v["n1"])
        return result(one(ans[0]) == want, want)
    if level == "core":
        want = times(v["n1"]) - times(v["n0"])
        return result(one(ans[0]) == want, want)
    want = F(v["k"], 100) * (N + v["n1"]) - times(N)
    return result(one(ans[0]) == want and 0 <= want <= v["n1"], want)


CHECKS = {
    "prob-relative-frequency-graph": prob_relative_frequency_graph,
    "num-listing-totals": num_listing_totals,
    "num-digit-cards": num_digit_cards,
    "prob-listing-outcomes": prob_listing_outcomes,
    "prob-bag-change": prob_bag_change,
    "prob-venn-algebra": prob_venn_algebra,
    "prob-venn-three-sets": prob_venn_three_sets,
    "prob-tree-reverse": prob_tree_reverse,
    "prob-three-events": prob_three_events,
    "prob-tree-dependent": prob_tree_dependent,
}
