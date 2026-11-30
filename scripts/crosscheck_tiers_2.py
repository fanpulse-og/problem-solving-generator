"""
Independent Python solutions for the Foundation / Higher (and KS3) versions of
group 2's templates (num-percentage-of-percentage, num-profit,
num-standard-form, num-ticket-price, num-time-intervals, alg-equal-cost,
alg-formulae, alg-geometric-sequences, alg-inequalities).

Each function re-solves the question from its given values with exact
fractions and compares with the answers the app shows. Loaded by
crosscheck.py, whose CHECKS these entries override. Helpers are copied from
crosscheck.py, since python -I puts nothing on sys.path.
"""
import math
import re
from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction as F

SPACES = "\u00a0\u2009\u202f "


def q(x):
    if isinstance(x, dict) and "$q" in x:
        n, d = x["$q"].split("/")
        return F(int(n), int(d))
    return F(x)


def strip(text):
    for c in SPACES:
        text = text.replace(c, "")
    return text


def nums(text):
    """All numbers in an answer, with \\frac{a}{b} and mixed numbers read as fractions."""
    t = strip(text).replace(",", " ")
    out = []
    for m in re.finditer(r"(\d+)?\\frac\{(\d+)\}\{(\d+)\}|(\d+(?:\.\d+)?)", t):
        if m.group(2):
            out.append(int(m.group(1) or 0) + F(int(m.group(2)), int(m.group(3))))
        else:
            out.append(F(m.group(4)))
    return out


def signed_nums(text):
    t = strip(text.replace("−", "-"))
    out = []
    for m in re.finditer(r"(-?)\\frac\{(\d+)\}\{(\d+)\}|(-?\d+(?:\.\d+)?)", t):
        if m.group(2):
            out.append((-1 if m.group(1) else 1) * F(int(m.group(2)), int(m.group(3))))
        else:
            out.append(F(m.group(4)))
    return out


def round_dp(x, dp):
    x = F(x)
    return F((Decimal(x.numerator) / Decimal(x.denominator)).quantize(Decimal(1).scaleb(-dp), rounding=ROUND_HALF_UP))


def round_sf(x, sf):
    mag = math.floor(math.log10(abs(x)))
    return round_dp(x, sf - 1 - mag)


def std_value(text):
    m = re.search(r"([\d.]+) \\times 10\^\{(-?\d+)\}", text)
    return F(m.group(1)) * F(10) ** int(m.group(2)), F(m.group(1))


def hm(text):
    h = re.search(r"(\d+) hours?", text)
    m = re.search(r"(\d+) minutes?", text)
    return (int(h.group(1)) if h else 0) * 60 + (int(m.group(1)) if m else 0)


def clock_of(text):
    """'16 45', '9 05 am', '2 20 pm' -> minutes after midnight."""
    m = re.search(r"(\d{1,2}) (\d{2})(?: (am|pm))?", text)
    h, mm, ap = int(m.group(1)), int(m.group(2)), m.group(3)
    if ap:
        h = h % 12 + (12 if ap == "pm" else 0)
    return h * 60 + mm


def clock24(minutes):
    return f"{minutes // 60 % 24:02d} {minutes % 60:02d}"


def pct_shown(x):
    """Exact if it terminates within 1 dp, otherwise rounded to 1 dp."""
    return x if (x * 10).denominator == 1 else round_dp(x, 1)


# ---------------------------------------------------------------- num-percentage-of-percentage


def pop_f(v, ans, level):
    subjects = [["maths", "science"], ["French", "history"], ["geography", "English"], ["music", "computing"]]
    if level == "foundational":
        a, b, c, d = v["scores"]
        best = subjects[v["ctx"]][0 if F(a, b) > F(c, d) else 1]
        return ans[0].lower().startswith(best.lower()) and nums(ans[0]) == [F(100 * a, b), F(100 * c, d)], f"expected {best}"
    T, p_, q_, r_ = v["total"], v["p"], v["q"], v["r"]
    if level == "core":
        given = T * F(p_, 100) * F(q_, 100)
        want = given / (F(p_, 100) * F(q_, 100))
    else:
        g1 = T * F(p_, 100)
        given = g1 * F(q_, 100) + (T - g1) * F(r_, 100)
        want = given / (F(p_, 100) * F(q_, 100) + F(100 - p_, 100) * F(r_, 100))
    return given.denominator == 1 and nums(ans[-1])[-1] == want, f"expected {want}"


def num_percentage_of_percentage(v, ans, level):
    tier = v.get("tier", "F")
    T, p_, q_, r_ = v["total"], v["p"], v["q"], v["r"]
    if tier == "KS3":
        g = T * F(p_, 100)
        if level == "foundational":
            return nums(ans[0]) == [g] and nums(ans[1]) == [g * F(q_, 100)], "counts"
        if level == "core":
            share = F(p_ * q_, 100)
            return nums(ans[0]) == [share] and nums(ans[1]) == [T * share / 100], f"expected {share}%"
        want = g * F(q_, 100) + (T - g) * F(r_, 100)
        return nums(ans[0]) == [want], f"expected {want}"
    if tier == "H":
        if level == "foundational":
            t1, t2 = v["total"], v["t2"]
            yes = t1 * F(p_, 100) + t2 * F(r_, 100)
            overall = 100 * yes / (t1 + t2)
            claim = overall if v["claimOk"] else F(p_ + r_, 2)
            right = claim == overall
            return ans[0].startswith("Yes" if right else "No") and nums(ans[0])[-1] == overall, f"expected {overall}%"
        if level == "core":
            grp = F(p_) * (100 + v["x"]) / 100
            share = 100 * grp / (grp + 100 - p_)
            return nums(ans[0])[0] == pct_shown(share), f"expected {float(share):.3f}%"
        s = q(v["s"])
        x = 100 * (s - r_) / (q_ - r_)
        return nums(ans[0])[0] == x, f"expected {x}%"
    return pop_f(v, ans, level)


# ---------------------------------------------------------------- num-profit


def num_profit(v, ans, level):
    tier = v.get("tier", "F")
    got = nums(ans[-1])[0]
    if tier == "KS3":
        if level == "foundational":
            profit = v["n"] * v["priceA"] - v["costP"]
            return nums(ans[0])[0] == F(profit, 100) and got == F(100 * profit, v["costP"]), "profit"
        if level == "core":
            each = F(v["costP"] * (100 + v["pct"]), 100 * v["n"])
            return got == each / 100, f"expected {each}p"
        cost = F(v["sellP2"] * 100, 100 + v["pct"])
        return got == cost / 100, f"expected {cost}p"
    if tier == "H":
        if level == "foundational":
            back = F(v["costP"] * (100 + v["pct"]) + v["cost2"] * (100 - v["pct2"]), 100)
            total = v["costP"] + v["cost2"]
            pc = abs(back - total) * 100 / total
            word = "profit" if back > total else "loss"
            return got == pc and ans[0].endswith(word), f"expected {float(pc)}% {word}"
        if level == "core":
            sale = F(v["priceA"] * (100 - v["pct"]), 100)
            takings = v["soldA"] * v["priceA"] + (v["n"] - v["soldA"]) * sale
            pc = (takings - v["costP"]) * 100 / v["costP"]
            return got == pct_shown(pc), f"expected {float(pc):.3f}%"
        cost = F(v["sellP2"] * 10000, (100 + v["pct"]) * (100 - v["pct2"]))
        return got == (v["sellP2"] - cost) / 100, f"expected {float(v['sellP2'] - cost) / 100:.2f}"
    if level == "foundational":
        return got == F(abs(v["sellP"] - v["costP"]) * 100, v["costP"]), "percentage"
    target = F(v["costP"] * (100 + v["pct"]), 100)
    if level == "core":
        bags = int(q(v["bulkKg"]) * 1000) // v["bagG"]
        pence = math.ceil(target / bags)
    else:
        pence = math.ceil((target - v["soldA"] * v["priceA"]) / (v["n"] - v["soldA"]))
    return got == F(pence, 100), f"expected £{pence / 100:.2f}"


# ---------------------------------------------------------------- num-standard-form


def sf_h(v, ans, level):
    A = q(v["a"]) * F(10) ** v["p"]
    B = q(v["b"]) * F(10) ** v["q"]
    vals = [std_value(a) for a in ans if "times" in a]
    if any(not (1 <= m < 10) for _, m in vals):
        return False, "mantissa out of range"
    if level == "foundational":
        return vals[0][0] == A * B and vals[1][0] == A + B, f"expected {A * B}, {A + B}"
    if level == "core":
        want = A / B if v["ctx"] == 2 else A * B
        return vals[0][0] == want, f"expected {float(want):.4g}"
    if v["ctx"] == 0:
        photos = (q(v["a"]) * 10**12) // (q(v["b"]) * 10**6)
        got = [int(x) for x in re.findall(r"\d+", strip(ans[0]))]
        return ans[0].startswith("Yes" if photos > v["claim"] else "No") and got == [photos, v["claim"]], f"photos {photos}"
    grains = q(v["a"]) * 1000 / B
    if v["calc"]:
        return vals[0][0] == round_sf(grains, 3), f"expected {float(grains):.4g}"
    return vals[0][0] == grains, f"expected {grains}"


def num_standard_form(v, ans, level):
    if v.get("tier", "H") != "F":
        return sf_h(v, ans, level)
    A = q(v["a"]) * F(10) ** v["p"]
    B = q(v["b"]) * F(10) ** v["q"]
    if level == "foundational":
        val = lambda t: std_value(t)[0] if "times" in t else F(strip(t))
        items = [val(t) for t in ans[2].split(", ")]
        want = sorted(q(x["m"]) * F(10) ** x["e"] for x in v["list"])
        return F(strip(ans[0])) == A and std_value(ans[1])[0] == B and items == want, "convert / order"
    if level == "core":
        return std_value(ans[0])[0] == A - B, f"expected {A - B}"
    total = A * v["hours"] * 3600
    want = round_sf(total, 3) if v["calc"] else total
    return std_value(ans[0])[0] == want, f"expected {float(total):.5g}"


# ---------------------------------------------------------------- num-ticket-price


def num_ticket_price(v, ans, level):
    tier = v.get("tier", "F")
    if tier == "KS3":
        if level == "foundational":
            child = v["total"] * q(v["childShare"])
            takings = (v["total"] - child) * v["adultP"] + child * v["childP"]
            return nums(ans[0]) == [child] and nums(ans[1])[0] == F(takings, 100), "takings"
        if level == "core":
            part = F(v["total"], v["ra"] + v["rb"])
            takings = part * v["ra"] * v["adultP"] + part * v["rb"] * v["childP"]
            ok = ans[0].startswith("Yes" if takings > v["targetP"] else "No")
            return ok and nums(ans[0])[-1] == takings / 100, f"takings {takings}"
        child = F(v["total"] * v["adultP"] - v["takingsP"], v["adultP"] - v["childP"])
        return nums(ans[0]) == [child], f"expected {child}"
    if tier == "H":
        if level == "foundational":
            T = v["adult"] + v["child"]
            c = F(v["child"] * (v["adultP"] - v["childP"]), 100)
            x = (F(v["takingsP"], 100) + c) / T
            return nums(ans[0]) == [T, c] and nums(ans[1])[0] == x, f"expected {T}x - {c}, x = {x}"
        if level == "core":
            (a1, c1, t1), (a2, c2, t2) = v["groups"]
            det = a1 * c2 - a2 * c1
            a = F(t1 * c2 - t2 * c1, det) / 100
            c = F(a1 * t2 - a2 * t1, det) / 100
            return nums(ans[0]) == [a, c], f"expected {a}, {c}"
        eff = v["adult"] + v["child"] * F(100 - v["cheaper"], 100)
        a = F(v["takingsP"], 100) / eff
        return nums(ans[0])[0] == a, f"expected {a}"
    total, share = v["total"], q(v["childShare"])
    child = total * share
    adult = total - child
    takings = F(v["takingsP"], 100)
    if level == "stretch":
        expect = (takings + child * F(v["adultP"] - v["childP"], 100)) / total
    else:
        expect = (takings - adult * F(v["adultP"], 100)) / child
    ok = nums(ans[-1])[-1] == expect
    if level == "foundational":
        ok = ok and nums(ans[0])[0] == child
    return ok, f"expected £{float(expect):.2f}"


# ---------------------------------------------------------------- num-time-intervals

DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def num_time_intervals(v, ans, level):
    tier = v.get("tier", "F")
    if tier == "KS3":
        if level == "foundational":
            return clock_of(ans[0]) == v["start"] and clock_of(ans[1]) == v["start"] + v["duration"], "clock"
        if level == "core":
            bus = min(b for b in v["buses"] if b >= v["start"])
            return nums(ans[0]) == [v["times"][3]] and clock_of(ans[1]) == bus + v["times"][2], "timetable"
        n = (v["end"] - v["start"]) // v["duration"]
        return clock_of(ans[0]) == v["start"] + v["k"] * v["duration"] and nums(ans[1]) == [n], f"expected {n}"
    if tier == "H":
        if level == "foundational":
            return clock_of(ans[0]) == v["start"] + v["duration"] and nums(ans[1]) == [F(v["start2"], 60)], "walk"
        if level == "core":
            local = v["start"] + v["duration"] + v["k"] * 60
            want = f"{clock24(local)} on {DAYS[(v['n'] + local // 1440) % 7]}"
            return ans[0] == want, f"expected {want}"
        a, b = v["seconds"], v["seconds2"]
        L = math.lcm(a, b)
        per = L // a + L // b
        secs = F(v["n"], per) * L
        return secs.denominator == 1 and secs % 60 == 0 and clock_of(ans[0]) == v["start"] + secs / 60, "machines"
    if level == "foundational":
        return hm(ans[0]) == v["duration"] and clock_of(ans[1]) == v["start2"] + v["duration"], "walk"
    if level == "core":
        known = sum(d for _, d in v["programmes"])
        return nums(ans[0])[0] == v["duration"] - known, "programme"
    return nums(ans[0])[0] == v["duration"] * 60 // v["seconds"] and (v["duration"] * 60) % v["seconds"] == 0, "items"


# ---------------------------------------------------------------- alg-equal-cost


def alg_equal_cost(v, ans, level):
    tier = v.get("tier", "F")
    if tier == "H":
        if level == "foundational":
            p = v["plan"]
            least = p["fee"] // (p["perB"] - p["perA"]) + 1
            return nums(ans[0]) == [p["fee"], p["perA"]] and nums(ans[1]) == [least], f"expected {least}"
        if level == "core":
            pays = v["R"] * (1 - q(v["f"]))
            k = 100 * (1 - pays / (v["P"] * F(100 - v["j"], 100)))
        else:
            k = F(100 * (v["R"] - v["P"]), 2 * v["R"] - v["P"])
        return nums(ans[0])[-1] == k, f"expected k = {k}"
    if level == "foundational":
        p = v["plan"]
        same = F(p["fee"], p["perB"] - p["perA"])
        return nums(ans[0])[0] == p["fee"] + p["perA"] * p["ask"] and nums(ans[1])[0] == same, "plans"
    pays = v["R"] * (1 - q(v["f"])) if level == "core" else F(v["deposit"] + v["months"] * v["monthly"])
    k = (1 - pays / v["P"]) * 100
    return nums(ans[0])[-1] == k, f"expected k = {k}"


# ---------------------------------------------------------------- alg-formulae


def alg_formulae(v, ans, level):
    tier = v.get("tier", "F")
    g = {k: q(x) for k, x in v["vals"].items()}
    if tier == "H":
        if level == "foundational":
            most = (v["budget"] - v["fixed"]) // v["rate"]
            return nums(ans[0]) == [F(v["fixed"], 100), F(v["rate"], 100)] and nums(ans[1]) == [most], f"expected {most}"
        if level == "core":
            # x = (b - cy)/(y - a): read the numbers and test the rearrangement at several y.
            a, b, c = g["a"], g["b"], g["c"]
            m = re.search(r"\\frac\{(-?\d+) ([+-]) (\d*)y\}\{y - (\d+)\}", ans[0])
            B, C, A = F(m.group(1)), (1 if m.group(2) == "-" else -1) * F(m.group(3) or 1), F(m.group(4))
            for y in [F(-7), F(3, 2), F(11), F(23)]:
                x = (B - C * y) / (y - A)
                if x + c == 0 or (a * x + b) / (x + c) != y:
                    return False, f"fails at y = {y}"
            return True, ""
        u, a, s = g["u"], g["a"], g["s"]
        root = (-u + math.sqrt(u * u + 2 * a * s)) / a
        got = signed_nums(ans[0])[-1]
        if v["calc"]:
            return got == round_sf(root, 3), f"expected {root:.4g}"
        return u * got + a * got * got / 2 == s, f"expected {root}"
    if level == "foundational":
        rate, fixed = F(v["rate"], 100), F(v["fixed"], 100)
        h1, h2 = v["h"]
        cost2 = fixed + rate * h2
        return nums(ans[0])[-1] == fixed + rate * h1 and nums(ans[1])[0] == (cost2 - fixed) / rate, "hire"
    got = signed_nums(ans[0])[-1]
    if level == "core":
        want = [(g["v"] - g["u"]) / g["a"] if "t" in g else None, (g["F"] - 32) * 5 / 9 if "F" in g else None, 2 * g["A"] / (g["a"] + g["b"]) if "A" in g else None][v["ctx"]]
        return got == want, f"expected {want}"
    sq = g["v"] ** 2 - 2 * g["a"] * g["s"] if v["ctx"] == 0 else 2 * g["E"] / g["m"]
    if v["calc"]:
        return got == round_sf(math.sqrt(sq), 3), f"expected {math.sqrt(sq):.4g}"
    return got * got == sq, f"expected {math.sqrt(sq)}"


# ---------------------------------------------------------------- alg-geometric-sequences


def lead(text):
    t = strip(text.replace("−", "-"))
    return F(re.search(r"-?\d+(?:\.\d+)?", t).group(0))


def alg_geometric_sequences(v, ans, level):
    tier = v.get("tier", "F")
    if tier == "H" and level == "foundational":
        a, k, m = v["a"], v["k"], v["m"]
        mm = re.fullmatch(r"\$(\d*)\\sqrt\{(\d+)\}\$", ans[0])
        coef = int(mm.group(1) or 1)
        sixth_sq = a * a * k**5  # (a (sqrt k)^5)^2
        n = int(re.search(r"(\d+)th", ans[1]).group(1))
        return coef * coef * int(mm.group(2)) == sixth_sq and int(mm.group(2)) == k and n == 2 * m + 1, "surd sequence"
    if tier == "H" and level == "core":
        c, d = v["c"], v["d"]
        x = F(c * d, d - c)
        r = x / (x - c)
        return signed_nums(ans[0])[-1] == x and lead(ans[1]) == (x + d) * r * r, f"expected x = {x}"
    val = lambda t: nums(t)[0] if "frac" in t else lead(t)
    if level == "core":
        seq = [v["a"], v["b"]]
        while len(seq) < 6:
            seq.append(seq[-1] + seq[-2])
        bb = F(seq[5] - 3 * seq[2], 2)
        aa = seq[2] - bb
        return ans[1] == f"$a = {aa}$, $b = {bb}$", f"expected a = {aa}, b = {bb}"
    r = F(v["rn"], v["rd"])
    second, fourth = v["a"] * r, v["a"] * r**3
    if level == "foundational":
        word, k = re.fullmatch(r"(Multiply|Divide) by (.+)", ans[0]).groups()
        factor = val(k) if word == "Multiply" else 1 / val(k)
        return factor == second / v["a"] and val(ans[1]) == v["a"] * r**5, "rule or 6th term"
    r2 = fourth / second
    root = F(math.isqrt(r2.numerator), math.isqrt(r2.denominator))
    first, fifth = re.fullmatch(r"1st term (.+), 5th term (.+)", ans[0]).groups()
    return root * root == r2 and val(first) == second / root and val(fifth) == fourth * root, f"expected {second / root}, {fourth * root}"


# ---------------------------------------------------------------- alg-inequalities

OPS = {"<": lambda a, b: a < b, "<=": lambda a, b: a <= b, ">": lambda a, b: a > b, ">=": lambda a, b: a >= b}
TEX = {"<": "<", "<=": "\\leqslant", ">": ">", ">=": "\\geqslant"}
FLIP = {"<": ">", "<=": ">=", ">": "<", ">=": "<="}


def alg_inequalities(v, ans, level):
    tier = v.get("tier", "F")
    if tier == "H" and level == "foundational":
        A, R = v["a"] - v["m"] * v["c"], v["m"] * v["d"] - v["b"]
        op = v["op"] if A > 0 else FLIP[v["op"]]
        k = F(R, A)
        shown = signed_nums(ans[0])[-1]
        ok = ans[0].startswith(f"$x {TEX[op]}") and shown == k
        # Extreme integer by search on the ORIGINAL inequality.
        sat = [n for n in range(-400, 401) if OPS[v["op"]](F(v["a"] * n + v["b"], v["m"]), v["c"] * n + v["d"])]
        n = min(sat) if op in (">", ">=") else max(sat)
        return ok and signed_nums(ans[1])[-1] == n, f"expected x {op} {k}, n = {n}"
    got = [int(t) for t in ans[0].replace("−", "-").split(",")] if level != "foundational" else None
    xs = range(-200, 201)
    if tier == "H" and level == "core":
        want = [n for n in xs if OPS[v["ops"][0]](v["lo"], F(v["r"] - v["q"] * n, v["m"])) and OPS[v["ops"][1]](F(v["r"] - v["q"] * n, v["m"]), v["hi"])]
        return got == want, f"expected {want}"
    if level == "foundational":
        k = F(v["d"] - v["b"], v["a"] - v["c"])
        n = {">": math.floor(k) + 1, ">=": math.ceil(k), "<": math.ceil(k) - 1, "<=": math.floor(k)}[v["op"]]
        return ans[0] == f"$x {TEX[v['op']]} {k}$" and ans[1] == f"$n = {n}$", f"expected x {v['op']} {k}, n = {n}"
    if level == "core":
        want = [n for n in xs if OPS[v["ops"][0]](v["lo"], v["q"] * n + v["r"]) and OPS[v["ops"][1]](v["q"] * n + v["r"], v["hi"])]
    elif tier != "H":
        want = [x for x in xs if OPS[v["op"]](v["a"] * x + v["b"], v["c"] * x + v["d"]) and OPS[v["op2"]](v["r1"] * x + v["r2"], v["lo"])]
    else:
        want = [x for x in xs if OPS[v["op"]]((x - v["r1"]) * (x - v["r2"]), 0) and OPS[v["op2"]](v["a"] * x + v["b"], v["d"])]
    return got == want, f"expected {want}"


CHECKS = {
    "num-percentage-of-percentage": num_percentage_of_percentage,
    "num-profit": num_profit,
    "num-standard-form": num_standard_form,
    "num-ticket-price": num_ticket_price,
    "num-time-intervals": num_time_intervals,
    "alg-equal-cost": alg_equal_cost,
    "alg-formulae": alg_formulae,
    "alg-geometric-sequences": alg_geometric_sequences,
    "alg-inequalities": alg_inequalities,
}
