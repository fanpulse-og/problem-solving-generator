"""Group 6 tier versions: independent Python solutions (exact fractions).
Original functions are copied from crosscheck.py (python -I puts nothing on sys.path)."""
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


def money_round(x):
    """Half-up to the nearest penny, as an exact fraction of pounds."""
    return F((Decimal(x.numerator) / Decimal(x.denominator)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def hm(text):
    """'3 hours 35 minutes' / '45 minutes' / '2 hours' -> minutes."""
    h = re.search(r"(\d+) hours?", text)
    m = re.search(r"(\d+) minutes?", text)
    return (int(h.group(1)) if h else 0) * 60 + (int(m.group(1)) if m else 0)


def isqrt_exact(x):
    """Square root of a Fraction that is a perfect square, else None."""
    x = F(x)
    n, d = math.isqrt(x.numerator), math.isqrt(x.denominator)
    return F(n, d) if n * n == x.numerator and d * d == x.denominator else None


def orig_exchange_rates(v, ans, level):
    if level == "foundational":
        rate = q(v["rate"])
        conv = q(v["poundPrice"]) * rate
        paris = q(v["euroPrice"]) < conv
        ok = nums(ans[0])[0] == rate * v["pounds"] and ans[1].startswith("Paris" if paris else "London")
        ok = ok and nums(ans[1])[:2] == [q(v["poundPrice"]), conv]
        return ok, "euros"
    if level == "core":
        spain = q(v["eur"]) * q(v["eurToGbp"]) / v["litres"]
        wales = q(v["gbp"]) / (v["gallons"] * F(9, 2))
        got = nums(ans[0])
        ok = ans[0].startswith("Yes" if spain < wales else "No") and got[0] == round_dp(spain, 3) and got[1] == round_dp(wales, 3)
        return ok, f"spain {float(spain):.4f}, wales {float(wales):.4f}"
    a = F(v["pounds"] * (100 - v["commission"]), 100) * q(v["rate"])
    b = (v["pounds"] - v["fee"]) * q(v["rateB"])
    best = "A" if a > b else "B"
    got = nums(ans[0])
    return ans[0].startswith(f"Bureau {best}") and got == [abs(a - b), a, b], f"A {float(a)}, B {float(b)}"


def orig_interest_compare(v, ans, level):
    if level == "stretch":
        val, n = F(v["start"]), 0
        while val >= v["target"]:
            val *= F(100 - v["dep"], 100)
            n += 1
        return nums(ans[0])[0] == n, f"expected {n} years"
    P, rG, rH = F(v["P"]), q(v["rG"]), q(v["rH"])
    G2 = P * (1 + rG / 100) ** 2
    if level == "foundational":
        si = P * rH / 100 * v["years"]
        return nums(ans[0])[0] == money_round(si) and nums(ans[1])[0] == money_round(G2), "foundational interest"
    diff = (G2 - P) - P * rH / 100 * 2
    return nums(ans[0])[0] == money_round(diff), f"expected {float(diff):.4f}"


def orig_inverse_work(v, ans, level):
    work = q(v["t1"]) * v["n1"]  # worker-time units for the whole job
    if level == "foundational":
        return nums(ans[0])[0] == work / v["n2"], f"expected {work / v['n2']}"
    if level == "core":
        mins = work / v["n2"] * q(v["part"]) * 60
        return hm(ans[0]) == mins, f"expected {mins} minutes"
    n = math.ceil(work / v["limit"])
    return nums(ans[0])[0] == n, f"expected {n}"


def orig_linked(v, ans, level):
    p, qq, r, s = v["p"], v["q"], v["r"], v["s"]
    L = qq * r // math.gcd(qq, r)
    c = [p * L // qq, L, s * L // r]
    g = math.gcd(math.gcd(c[0], c[1]), c[2])
    c = [x // g for x in c]
    if level == "stretch":
        D = abs(c[2] - c[0]) * v["unit"]
        expect = F(D, abs(c[2] - c[0])) * sum(c)
        return last_num(ans[0]) == expect, f"expected {expect}"
    N = sum(c) * v["unit"]
    expect = F(N, sum(c)) * c[0]
    ok = last_num(ans[-1]) == expect
    if level == "foundational":
        ok = ok and ans[0] == " : ".join(map(str, c))
    return ok, f"expected {expect}"


def orig_parts(v, ans, level):
    r = v["r"]
    if level == "foundational":
        first = F(v["total"] * r[0], r[0] + r[1])
        want = first - first * q(v["fr"]) - first * F(v["pc"], 100)
        return nums(ans[0])[0] == want, f"expected {want}"
    if level == "core":
        s_ = sum(r)
        parts_ = [F(v["total"] * x, s_) for x in r]
        left = v["total"] - parts_[1] * q(v["rem"][0]) - parts_[2] * q(v["rem"][1])
        want = parts_[0] / left * 100
        return nums(ans[0])[0] == want, f"expected {float(want)}%"
    a, b = r
    c, d = v["after"]
    k = F(v["k"], 100) if v["ctx"] == 0 else F(v["k"])
    x = k * (c - d) / (a * d - b * c)  # d(ax + k) = c(bx + k)
    return nums(ans[0])[0] == a * x, f"expected {a * x}"


def orig_percentage_change_area(v, ans, level):
    a, b = v["a"], v["b"]
    total = F(100 + a, 100) * F(100 + b, 100)
    if level == "stretch":
        need = total / F(100 + a, 100)
        pct = (need - 1) * 100
        word = "increase" if pct > 0 else "decrease"
        return nums(ans[0])[0] == abs(pct) and word in ans[0], "reverse"
    pct = (total - 1) * 100
    word = "increase" if pct > 0 else "decrease"
    ok = nums(ans[-1])[0] == abs(pct) and word in ans[-1]
    if level == "foundational":
        ok = ok and nums(ans[0])[:2] == [v["L"] * F(100 + a, 100), v["W"] * F(100 + b, 100)]
    return ok, f"expected {float(pct)}%"


def orig_proportion(v, ans, level):
    if level == "stretch":
        k, m = q(v["k"]), v["m"]
        y3 = m * isqrt_exact(v["x3"])
        return nums(ans[0])[0] == k / (y3 * y3), "stretch P"
    kind, k = v["kind"], q(v["k"])
    def f(x):
        x = F(x)
        r = isqrt_exact(x)
        return {"x": x, "x2": x * x, "x3": x ** 3, "sqrt": r, "inv": 1 / x, "inv2": 1 / (x * x), "invsqrt": (1 / r) if r else None}[kind]
    y1 = k * f(v["x1"])
    # Recover k from the given pair (x1, y1) independently.
    k2 = y1 / f(v["x1"])
    k_s = str(k2.numerator) if k2.denominator == 1 else None
    tex = {"x": f"{k_s}x", "x2": f"{k_s}x^2", "x3": f"{k_s}x^3", "sqrt": f"{k_s}\\sqrt{{x}}", "inv": f"\\frac{{{k_s}}}{{x}}", "inv2": f"\\frac{{{k_s}}}{{x^2}}", "invsqrt": f"\\frac{{{k_s}}}{{\\sqrt{{x}}}}"}[kind]
    ok = ans[0] == f"$y = {tex}$"
    if level == "foundational":
        return ok and nums(ans[1])[0] == k2 * f(v["x2"]), "found"
    target = k2 * f(v["x2"])
    xs = [x for x in range(1, 201) if f(x) is not None and k2 * f(x) == target]
    return ok and len(xs) == 1 and nums(ans[1])[0] == xs[0], f"x candidates {xs}"


def orig_recipes(v, ans, level):
    batches = {0: 10, 1: 8, 2: 12}
    names_ = {0: ["butter", "self-raising flour", "sugar", "milk"], 1: ["plain flour", "milk", "eggs", "butter"], 2: ["oats", "butter", "sugar", "golden syrup"]}
    B, A = batches[v["r"]], v["amounts"]
    if level == "foundational":
        want = [F(a * v["target"], B) for a in A]
        return nums(ans[0]) == want, f"expected {want}"
    def enough(n):
        return all(F(a * n, B) <= h for a, h in zip(A, v["have"]))
    if level == "core":
        ok = ans[0].startswith("Yes" if enough(v["target"]) else "No")
        if not enough(v["target"]):
            short = next(i for i, (a, h) in enumerate(zip(A, v["have"])) if F(a * v["target"], B) > h)
            ok = ok and names_[v["r"]][short] in ans[0] and nums(ans[0])[:2] == [F(A[short] * v["target"], B), F(v["have"][short])]
        return ok, "decision"
    n = min(h * B // a for a, h in zip(A, v["have"]))
    return nums(ans[0])[0] == n, f"expected {n}"


def orig_reverse_percentage(v, ans, level):
    orig = F(v["originalP"], 100)
    if level == "stretch":
        m = F(100 - v["pct"], 100)
        end = orig * m * m  # what the question shows
        return last_num(ans[0]) == end / (m * m), "two-year reverse"
    m = F(100 + v["pct"] if v["increase"] else 100 - v["pct"], 100)
    shown_after = orig * m
    ok = last_num(ans[-1]) == shown_after / m
    if level == "foundational":
        ok = ok and nums(ans[0])[0] == F(v["forwardP"], 100) * m
    return ok, "reverse percentage"


# ---------------------------------------------------------------- group 6 tier versions


def nn(text):
    return nums(text.replace(" ", "").replace(" ", ""))


def H(n):
    return F(n, 100)


def tier_of(v):
    return v.get("tier", "F")


def exchange_rates(v, ans, level):
    t, e = tier_of(v), v.get("e", {})
    if t == "F":
        return orig_exchange_rates(v, ans, level)
    if t == "KS3":
        if level == "foundational":
            return nn(ans[0])[0] == e["P"] * H(e["r"]) and nn(ans[1])[0] == e["back"], "ks3 conversions"
        if level == "core":
            left = e["P"] * H(e["r"]) - (e["P"] - e["back"]) * H(e["r"])
            return nn(ans[0])[0] == left / H(e["r"]), "ks3 back"
        costs = {"London": F(e["L"]), "Paris": e["E"] / H(e["a"]), "New York": e["D"] / H(e["b"])}
        best = min(costs, key=costs.get)
        return ans[0].startswith(best + " (") and nn(ans[0]) == [costs["London"], round_dp(costs["Paris"], 2), round_dp(costs["New York"], 2)], f"best {best}"
    if level == "foundational":
        cross = H(e["b"]) / H(e["a"])
        inusd = e["C"] * cross
        city = "Berlin" if inusd < e["D"] else "New York"
        return nn(ans[0])[0] == round_dp(cross, 3) and ans[1].startswith(city) and nn(ans[1])[1] == round_dp(inusd, 2), "cross rate"
    if level == "core":
        cost = F(e["M"] * 8, 5) * F(e["L"], 1000) * H(e["p"]) / H(e["r"])
        return ans[0].startswith("Yes" if cost <= e["B"] else "No") and nn(ans[0])[0] == round_dp(cost, 2), f"fuel {float(cost)}"
    E = F(e["P"] * (100 - e["c"]), 100) * H(e["r"])  # the euros shown
    return nn(ans[0])[0] == E / H(e["r"]) / F(100 - e["c"], 100), "reverse commission"


def interest_compare(v, ans, level):
    if tier_of(v) != "H":
        return orig_interest_compare(v, ans, level)
    e = v["e"]
    if level == "foundational":
        m = 1 + F(e["r"], 1000)
        val = e["P"] * m ** e["n"]
        return nn(ans[0])[0] == money_round(val) and nn(ans[1])[0] == round_dp((m ** e["n"] - 1) * 100, 1), "n years"
    if level == "core":
        A = e["P"] * (1 + F(e["r"], 1000)) ** 2  # shown value
        m = F(math.isqrt((A / e["P"]).numerator), math.isqrt((A / e["P"]).denominator))
        rate = (m - 1) * 100
        return nn(ans[0])[0] == rate and nn(ans[1])[0] == money_round(e["P"] * m ** e["n"]), f"rate {rate}"
    inv, car, n = F(e["A"]), F(e["B"]), 0
    while inv <= car:
        inv *= 1 + F(e["g"], 1000)
        car *= 1 - F(e["d"], 100)
        n += 1
    return nn(ans[0])[0] == n, f"expected {n}"


def inverse_work(v, ans, level):
    t, e = tier_of(v), v.get("e", {})
    if t == "F":
        return orig_inverse_work(v, ans, level)
    key = t + "." + level
    if key == "KS3.foundational":
        return nn(ans[0])[0] == e["n1"] * e["t1"] and nn(ans[1])[0] == F(e["n1"] * e["t1"], e["n2"]), "unitary"
    if key == "KS3.core":
        return nn(ans[0])[0] == F(e["n1"] * e["t1"], e["t2"]), "workers"
    if key == "KS3.stretch":
        return nn(ans[0])[0] == e["d"] + F(e["n1"] * (e["t1"] - e["d"]), e["n1"] + e["k"]), "joining"
    if key == "H.foundational":
        return nn(ans[0])[0] == F(e["n1"] * e["h1"] * e["d1"], e["n2"] * e["h2"]), "two factors"
    if key == "H.core":
        need = -(-e["n1"] * (e["t1"] - e["d"]) // (e["T"] - e["d"]))
        return nn(ans[0])[0] == need - e["n1"], f"extra {need - e['n1']}"
    t_ = 1 / (F(e["c"], e["a"] * e["ta"]) + F(e["d"], e["b"] * e["tb"]))
    return hm(ans[0]) == t_ * 60, f"minutes {t_ * 60}"


def combined(p, qq, r, s):
    L = qq * r // math.gcd(qq, r)
    c = [p * L // qq, L, s * L // r]
    g = math.gcd(math.gcd(c[0], c[1]), c[2])
    return [x // g for x in c]


def linked(v, ans, level):
    t, e = tier_of(v), v.get("e", {})
    if t == "F":
        return orig_linked(v, ans, level)
    if t == "KS3" and level == "stretch":
        rest = (e["r"] + e["s"]) * F(e["s"] - e["r"]) * e["u"] / (e["s"] - e["r"])
        total = rest * e["k"] / (e["k"] - 1)
        return nn(ans[0])[0] == total / e["k"], "fraction and ratio"
    c = combined(v["p"], v["q"], v["r"], v["s"])
    u = v["unit"]
    if t == "KS3":
        if level == "foundational":
            return ans[0] == " : ".join(map(str, c)) and nn(ans[1])[0] == F(c[0] * u, c[0]) * c[2], "from first"
        return nn(ans[0])[0] == F(c[2] * u, c[2]) * sum(c), "from last"
    if level == "foundational":
        g = math.gcd(c[0], c[2])
        return ans[0] == f"{c[0] // g} : {c[2] // g}" and nn(ans[1])[0] == F(c[1] * u, c[1]) * sum(c), "outer ratio"
    m, n, k = e["m"], e["n"], e["k"]
    if level == "core":
        x = F(n * k, m * c[2] - n * c[0])
        return nn(ans[0])[0] == x * sum(c), f"x {x}"
    x = F(k * (m + n), m * c[2] - n * c[0])
    return nn(ans[0])[0] == x * c[1], f"x {x}"


def parts(v, ans, level):
    t, e = tier_of(v), v.get("e", {})
    key = t + "." + level
    r = v["r"]
    if key == "KS3.foundational":
        first = F(v["total"] * r[0], r[0] + r[1])
        return nn(ans[0])[0] == first and nn(ans[1])[0] == first * q(v["fr"]), "share"
    if key == "KS3.core":
        d = abs(r[0] - r[2])
        return nn(ans[0])[0] == F(d * e["u"], d) * sum(r), "difference"
    if key == "KS3.stretch":
        A = F(e["k"]) / (F(e["n"], e["m"]) - F(e["b"], e["a"]))
        return nn(ans[0])[0] == A, f"A {A}"
    if key == "F.stretch":
        restfrac = 1 - q(v["fr"]) - F(v["pc"], 100)
        rest = e["u"] * r[0] * restfrac  # shown
        return nn(ans[0])[0] == rest / restfrac / r[0] * (r[0] + r[1]), "reverse"
    if key == "H.foundational":
        s_ = r[0] + r[1]
        A, B = F(v["total"] * r[0], s_), F(v["total"] * r[1], s_)
        return nn(ans[0])[0] == (A * q(v["fr"]) + B * F(v["pc"], 100)) / v["total"] * 100, "percentage"
    if key == "H.core":
        p_, q_ = F(100 + e["p"], 100), F(100 - e["q"], 100)
        after = r[0] * e["u"] * p_ + r[1] * e["u"] * q_  # shown
        return nn(ans[0])[0] == r[0] * after / (r[0] * p_ + r[1] * q_), "algebra"
    return orig_parts(v, ans, level)


def percentage_change_area(v, ans, level):
    if tier_of(v) != "F":
        return orig_percentage_change_area(v, ans, level)
    e = v["e"]
    def desc_ok(text, pct):
        return nn(text)[0] == abs(pct) and ("increase" if pct > 0 else "decrease") in text
    if level == "foundational":
        m = F(100 + e["a"], 100)
        return nn(ans[0])[0] == e["s"] * m and desc_ok(ans[1], (m * m - 1) * 100), "square"
    if level == "core":
        diff = e["n"] * e["p"] * (F(100 + e["a"], 100) * F(100 + e["b"], 100) - 1)
        return desc_ok(ans[0], diff), f"diff {diff}"
    L2 = e["L"] * F(100 + e["a"], 100)
    W2 = F(e["L"] * e["W"]) / L2
    return desc_ok(ans[0], (W2 / e["W"] - 1) * 100), "same area"


def proportion(v, ans, level):
    return orig_proportion(v, ans, level)


RECIPE_BATCH = {0: 10, 1: 8, 2: 12}
BUTTER = {0: 0, 1: 3, 2: 1}


def recipes(v, ans, level):
    if tier_of(v) != "H":
        return orig_recipes(v, ans, level)
    e, A, B = v["e"], v["amounts"], RECIPE_BATCH[v["r"]]
    if level == "foundational":
        i, j = e["i"], e["j"]
        g = math.gcd(A[i], A[j])
        return ans[0] == f"{A[i] // g} : {A[j] // g}" and nn(ans[1])[0] == F(e["X"] * A[j], A[i]), "ratio and scale"
    if level == "core":
        need = F(e["T1"] * e["b1"], B) + F(e["T2"] * e["b2"], RECIPE_BATCH[e["r2"]])
        return nn(ans[0])[0] == math.ceil(need / 250), f"butter {need}"
    i, j, k = e["i"], e["j"], e["k"]
    D = F(e["n"] * (A[i] - A[j]), B)  # shown difference
    items = D * B / (A[i] - A[j])
    return nn(ans[0])[0] == items and nn(ans[1])[0] == items * F(A[k], B), "from difference"


def reverse_percentage(v, ans, level):
    if tier_of(v) != "H":
        return orig_reverse_percentage(v, ans, level)
    e = v["e"]
    if level == "foundational":
        X = F(e["O"]) * F(100 + e["p"], 100) * F(100 - e["q"], 100)  # shown, pence
        return nn(ans[0])[0] == X / (F(100 + e["p"], 100) * F(100 - e["q"], 100)) / 100, "two changes"
    if level == "core":
        S = F(e["C"]) * F(100 + e["p"], 100)  # shown
        C = S / F(100 + e["p"], 100)
        pct = (S * F(100 - e["q"], 100) / C - 1) * 100
        return nn(ans[0])[0] == C / 100 and nn(ans[1])[0] == abs(pct) and ("profit" if pct > 0 else "loss") in ans[1], f"pct {pct}"
    m = F(100 + e["r"], 100)
    X = (e["I"] * m - e["W"]) * m  # shown
    return nn(ans[0])[0] == (X / m + e["W"]) / m / 100, "withdrawal"


CHECKS = {
    "ratio-exchange-rates": exchange_rates,
    "ratio-interest-compare": interest_compare,
    "ratio-inverse-work": inverse_work,
    "ratio-linked": linked,
    "ratio-parts": parts,
    "ratio-percentage-change-area": percentage_change_area,
    "ratio-proportion": proportion,
    "ratio-recipes": recipes,
    "ratio-reverse-percentage": reverse_percentage,
}
