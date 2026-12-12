"""
Independent Python solutions for the third batch of new question types:
num-index-evaluate, num-rationalise, geom-exact-trig, alg-graph-shapes and
alg-curve-gradient-area.

Each function re-solves the question from the values it shows (read from the
exported vars) with exact fractions, exact surds a + b*sqrt(k), or a scan of
whole-degree angles, and compares with the answers the app prints. Loaded by
crosscheck.py. Helpers are copied, since python -I puts nothing on sys.path.
"""
import math
import re
from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction as F


def signed_nums(text):
    """Every number in an answer, with its sign: -3, 2.5, -\\frac{9}{2}. Thin spaces in 24\\,000 are removed."""
    t = text.replace("$", " ").replace("−", "-").replace("(±0.1)", "").replace("\\,", "").replace(" ", "")
    out = []
    for m in re.finditer(r"(-?)\s*\\frac\{(\d+)\}\{(\d+)\}|(-?\d+(?:\.\d+)?)", t):
        if m.group(2):
            out.append((-1 if m.group(1) else 1) * F(int(m.group(2)), int(m.group(3))))
        else:
            out.append(F(m.group(4)))
    return out


def round_dp(x, dp):
    x = F(x)
    return F((Decimal(x.numerator) / Decimal(x.denominator)).quantize(Decimal(1).scaleb(-dp), rounding=ROUND_HALF_UP))


def square_free(n):
    return n > 1 and all(n % (k * k) for k in range(2, int(math.isqrt(n)) + 1))


def surd(text):
    """Read r + s\\sqrt{k} (any part may be missing) from an answer: returns (r, s, k)."""
    t = re.sub(r"\s|\$|\(|\)|cm²|cm|m\b|\\,", "", text).replace("−", "-")
    m = re.fullmatch(r"(?:(-?\d+(?:\.\d+)?)(?=[+-]))?([+-]?)(\d*)\\sqrt\{(\d+)\}", t)
    if m:
        r = F(m.group(1)) if m.group(1) else F(0)
        s = F(m.group(3)) if m.group(3) else F(1)
        return r, -s if m.group(2) == "-" else s, int(m.group(4))
    return F(t), F(0), 1


# ---------------------------------------------------------------- num-index-evaluate

def power_terms(text):
    """Each power written in an answer, as (base, exponent) fractions: 16^{-\\frac{3}{4}}, \\left(\\frac{3}{4}\\right)^{-1}, 0.04^{\\frac{3}{2}}."""
    out = []
    pat = r"(?:\\left\(\\frac\{(\d+)\}\{(\d+)\}\\right\)|(\d+(?:\.\d+)?))\^\{(-?)(?:\\frac\{(\d+)\}\{(\d+)\}|(\d+))\}"
    for m in re.finditer(pat, text):
        base = F(int(m.group(1)), int(m.group(2))) if m.group(1) else F(m.group(3))
        e = F(int(m.group(5)), int(m.group(6))) if m.group(5) else F(int(m.group(7)))
        out.append((base, -e if m.group(4) else e))
    return out


def exact_power(base, e):
    """base^e exactly, by finding the root: (n/d)^(p/q) with a whole q-th root of n and d."""
    def root(x, q):
        r = round(x ** (1 / q))
        for c in (r - 1, r, r + 1):
            if c >= 0 and c ** q == x:
                return c
        raise ValueError(f"{x} has no whole {q}th root")
    p, q = e.numerator, e.denominator
    r = F(root(base.numerator, q), root(base.denominator, q))
    return r ** p


def item_power(x):
    """The power as the question shows it: base (rn/rd)^q to the power p/q."""
    return F(x["rn"], x["rd"]) ** x["q"], F(x["p"], x["q"])


def num_index_evaluate(v, ans, level):
    items = v["items"]
    if level == "foundational":
        want = [exact_power(*item_power(x)) for x in items]
        got = [signed_nums(a)[0] for a in ans]
        return got == want, f"{want}"
    if level == "core":
        shown = power_terms(ans[0])
        values = [exact_power(b, e) for b, e in shown]
        same = sorted(shown) == sorted(item_power(x) for x in items)
        ordered = all(values[i] < values[i + 1] for i in range(len(values) - 1))
        a = v["P"] ** v["u"]
        target = F(v["P"]) ** v["w"]
        # a^x = target: x = log(target) / log(a), found exactly by trying small fractions.
        xs = [F(n, d) for d in range(1, 13) for n in range(-40, 41) if abs(F(n, d) * math.log(a) - math.log(target)) < 1e-9]
        return same and ordered and signed_nums(ans[1]) == [xs[0]], f"order {values}; x = {xs[0]}"
    t = F(v["k"])  # P^t = k, so (P^m)^(t ± 1) = k^m * P^(±m)
    want = t ** v["m"] * F(v["P"]) ** (v["m"] * v["s"])
    A, B = (exact_power(*item_power(x)) for x in items)
    larger = item_power(items[0]) if A > B else item_power(items[1])
    return signed_nums(ans[0]) == [want] and power_terms(ans[1])[0] == larger and A != B, f"{want}; larger {larger}"


# ---------------------------------------------------------------- num-rationalise

def num_rationalise(v, ans, level):
    if level == "foundational":
        k = F(v["a"], v["s"] * v["m"])  # a / (s*sqrt(m)) = a*sqrt(m) / (s*m)
        den = v["b"] ** 2 - v["c"]  # A / (b + sg*sqrt(c)) * (b - sg*sqrt(c)) / (b - sg*sqrt(c))
        p, q = F(v["A"] * v["b"], den), F(-v["sg"] * v["A"], den)
        return signed_nums(ans[0]) == [k] and signed_nums(ans[1]) == [p, q], f"k = {k}; p = {p}, q = {q}"
    if level == "core":
        den = v["b"] ** 2 - v["c"]
        wr, ws = F(v["A"] * v["b"], den), F(-v["sg"] * v["A"], den)
        per = (2 * (wr + v["b"]), 2 * (ws + v["sg"]))
        got_w, got_p = surd(ans[0]), surd(ans[1])
        return got_w == (wr, ws, v["c"]) and got_p == (per[0], per[1], v["c"]), f"width {wr} + {ws}r{v['c']}, perimeter {per}"
    p, q = v["p"], v["q"]
    area = F(p * p - q, 2)
    # AC^2 = (p + rq)^2 + (p - rq)^2 = 2p^2 + 2q, simplified to s*sqrt(k).
    n = 2 * p * p + 2 * q
    s = max(d for d in range(1, int(math.isqrt(n)) + 1) if n % (d * d) == 0)
    ac = (F(s), F(0), 1) if s * s == n else (F(0), F(s), n // (s * s))
    sign = 1 if v["atC"] else -1  # tan C = AB/BC, tan A = BC/AB
    tan = (F(p * p + q, p * p - q), F(sign * 2 * p, p * p - q), q)
    got_ac = surd(ans[1])
    if got_ac[1] == 0:
        got_ac = (got_ac[0], F(0), 1)
    ok = signed_nums(ans[0]) == [area] and got_ac == ac and surd(ans[2]) == tan and (ac[2] == 1 or square_free(ac[2]))
    return ok, f"area {area}, AC {ac}, tan {tan}"


# ---------------------------------------------------------------- geom-exact-trig

R3 = math.sqrt(3)
# Exact values as (rational part, coefficient of sqrt k, k).
EXACT = {
    ("sin", 0): (F(0), F(0), 1), ("sin", 30): (F(1, 2), F(0), 1), ("sin", 45): (F(0), F(1, 2), 2),
    ("sin", 60): (F(0), F(1, 2), 3), ("sin", 90): (F(1), F(0), 1),
    ("cos", 0): (F(1), F(0), 1), ("cos", 30): (F(0), F(1, 2), 3), ("cos", 45): (F(0), F(1, 2), 2),
    ("cos", 60): (F(1, 2), F(0), 1), ("cos", 90): (F(0), F(0), 1),
    ("tan", 0): (F(0), F(0), 1), ("tan", 30): (F(0), F(1, 3), 3), ("tan", 45): (F(1), F(0), 1),
    ("tan", 60): (F(0), F(1), 3),
}


def trig(fn, deg):
    r = math.radians(deg)
    return {"sin": math.sin, "cos": math.cos, "tan": math.tan}[fn](r)


def q3_mul(x, y):
    return (x[0] * y[0] + 3 * x[1] * y[1], x[0] * y[1] + x[1] * y[0])


def q3_div(x, y):
    n = y[0] * y[0] - 3 * y[1] * y[1]
    return q3_mul(x, (y[0] / n, -y[1] / n))


def q3(fn, deg):
    """sin, cos or tan of 30, 45 or 60 as (a, b) meaning a + b*sqrt(3); 45 degrees gives sqrt(2)/2 only for sin and cos."""
    r, s, k = EXACT[(fn, deg)]
    assert k in (1, 3), "not in Q(sqrt 3)"
    return (r, s)


def geom_exact_trig(v, ans, level):
    if level == "foundational":
        total = F(0)
        for t in v["terms"]:
            r, s, k = EXACT[(t["fn"], t["ang"])]
            if t["sq"]:
                assert r == 0 or s == 0
                val = r * r + s * s * k
            else:
                assert s == 0, "a surd term not squared"
                val = r
            total += t["c"] * val
        # The equation mult*fn(x) + add = rhs has the acute solution x with fn(x) = fn(ang).
        rhs = v["mult"] * trig(v["fn"], v["ang"]) + v["add"]
        xs = [x for x in range(1, 90) if abs(v["mult"] * trig(v["fn"], x) + v["add"] - rhs) < 1e-9]
        return signed_nums(ans[0]) == [total] and signed_nums(ans[1]) == [F(x) for x in xs], f"{total}; x = {xs}"
    if level == "core":
        fn, p = v["fn"], v["ang"]
        y = trig(fn, p)
        other = signed_nums(ans[0])
        neg = [x for x in range(0, 361) if abs(trig(fn, x) + y) < 1e-9]
        a, b = v["val2"].replace("r3", "1.7320508075688772").replace("r2", "1.4142135623730951").split("/")
        target = float(eval(a)) / float(b)  # noqa: S307 (a fixed table: 1, -1, r2, -r3, ...)
        exact = [x for x in range(0, 361) if abs(trig(v["fn2"], x) - target) < 1e-9]
        ok = (
            len(other) == 1 and other[0] != p and 0 <= other[0] <= 360 and abs(trig(fn, int(other[0])) - y) < 1e-9
            and signed_nums(ans[1]) == [F(x) for x in neg] and signed_nums(ans[2]) == [F(x) for x in exact]
        )
        return ok, f"{neg}; {exact}"
    al, be = v["alpha"], v["beta"]
    # Heights and lengths in Q(sqrt 3); a 45 degree angle has tan 1.
    if v["given"] == "AC":
        cd = q3_mul((F(v["side"]), F(0)), q3("sin", al))
    else:
        cd = (F(v["side"]), F(0))
    tb = (F(1), F(0)) if be == 45 else q3("tan", be)
    ad = q3_div(cd, q3("tan", al))
    db = q3_div(cd, tb)
    ab = (ad[0] + db[0], ad[1] + db[1])
    area = q3_mul(ab, (cd[0] / 2, cd[1] / 2))

    def as_shown(x):
        r, s, k = surd(x)
        if s == 0:
            return (r, F(0))
        assert k == 3, "a surd other than root 3"
        return (r, s)
    return as_shown(ans[0]) == ab and as_shown(ans[1]) == area, f"AB {ab}, area {area}"


# ---------------------------------------------------------------- alg-graph-shapes

GROWTH = {0: False, 1: True, 2: False, 3: True}  # car value, bacteria, mass, fish


def alg_graph_shapes(v, ans, level):
    if v["tier"] == "F":
        if level == "foundational":
            xs = [-2, -1, 0, 1, 2]
            want = [xs[0] ** 3 + v["c"], xs[v["blank"]] ** 3 + v["c"]]
            root = math.copysign(abs(v["t"] - v["c"]) ** (1 / 3), v["t"] - v["c"])
            est = round_dp(F(root), 1)
            return signed_nums(ans[0]) == want and signed_nums(ans[1]) == [est], f"{want}; x = {est}"
        if level == "core":
            xs = [F(1, 2), 1, 2, 3, 4, 6]
            want = [v["k"] / F(xs[0]), v["k"] / F(xs[v["blank"]])]
            d = v["d"]
            root = (-d + math.sqrt(d * d + 4 * v["k"])) / 2  # k/x = x + d
            est = round_dp(F(root), 1)
            return signed_nums(ans[0]) == want and signed_nums(ans[1]) == [est], f"{want}; x = {est}"
        if v["recip"]:
            k = v["px"] * v["py"]
            want = [F(k), F(k, v["qx"])]
        else:
            c = v["py"] - v["px"] ** 3
            want = [F(c), F(v["qx"] ** 3 + c)]
        return [signed_nums(a)[0] for a in ans] == want, f"{want}"
    if level == "foundational":
        b, kr = v["b"], v["kr"]
        tex = {0: f"y = {b}^x", 1: f"y = \\left(\\frac{{1}}{{{b}}}\\right)^x", 2: f"y = \\frac{{{kr}}}{{x}}",
               3: f"y = -\\frac{{{kr}}}{{x}}", 4: "y = x^3 - 4x", 5: "y = 4x - x^3"}
        code = v["eqs"][v["ans"]]
        letter_ok = ans[0] == f"{'ABCD'[v['ans']]}: ${tex[code]}$"
        y = F(b) ** (-v["xr"]) if v["decay"] else F(b) ** v["xr"]
        return letter_ok and signed_nums(ans[1]) == [0, 1] and signed_nums(ans[2]) == [y], f"{tex[code]}; {y}"
    b = F(v["bn"], v["bd"])
    a = v["a"]
    if level == "core":
        y = a * b ** 3
        return signed_nums(ans[0]) == [a] and signed_nums(ans[1]) == [b] and signed_nums(ans[2]) == [y], f"a = {a}, b = {b}, {y}"
    # From (1, ab) and (3, ab^3): b^2 = ab^3 / ab.
    y1, y3 = a * b, a * b ** 3
    bb = F(math.isqrt((y3 / y1).numerator), math.isqrt((y3 / y1).denominator))
    aa = y1 / bb
    grow = GROWTH[v["ctx"]]
    n = next(t for t in range(0, 60) if (aa * bb ** t > v["X"] if grow else aa * bb ** t < v["X"]))
    return signed_nums(ans[0]) == [aa, bb] and signed_nums(ans[1]) == [n] and grow == (bb > 1), f"a = {aa}, b = {bb}, n = {n}"


# ---------------------------------------------------------------- alg-curve-gradient-area

RATE_UNITS = {0: "m/s²", 2: "°C per minute", 3: "cm per minute"}
AREA_UNITS = {0: "m", 1: "litres"}


def alg_curve_gradient_area(v, ans, level):
    def f(t):
        return v["c"] + F(v["s"] * v["a"] * (t - v["h"]) ** 2, v["m"])

    if level == "foundational":
        # For a parabola the chord from t0 - 1 to t0 + 1 is parallel to the tangent at t0.
        g = (f(v["t0"] + 1) - f(v["t0"] - 1)) / 2
        avg = (f(v["t2"]) - f(v["t1"])) / (v["t2"] - v["t1"])
        unit = RATE_UNITS[v["ctx"]]
        ok = signed_nums(ans[0])[:1] == [g] and signed_nums(ans[1])[:1] == [avg] and all(a.endswith(unit) for a in ans)
        return ok, f"{g}, {avg} {unit}"
    w, n = v["w"], v["n"]
    ys = [f(i * w) for i in range(n + 1)]
    est = sum(F(w, 2) * (ys[i] + ys[i + 1]) for i in range(n))
    # The exact area: c*t + s*a*(t - h)^3 / (3m), from 0 to nw.
    def anti(t):
        return v["c"] * t + F(v["s"] * v["a"] * (t - v["h"]) ** 3, 3 * v["m"])
    exact = anti(n * w) - anti(0)
    over = est > exact
    first = signed_nums(ans[0])[:1] == [est] and ans[0].endswith(AREA_UNITS[v["ctx"]])
    if level == "core":
        return first and ans[1].startswith("Overestimate" if over else "Underestimate"), f"{est}, exact {float(exact):.3f}"
    yes = exact > v["D"]
    settled = (est > v["D"]) == yes  # the estimate is on the same side of D as the truth
    said = ans[1].startswith("Yes" if yes else "No") and signed_nums(ans[1]) == [est, v["D"], v["D"]]
    return first and settled and said, f"{est}, exact {float(exact):.3f}, D {v['D']}"


CHECKS = {
    "num-index-evaluate": num_index_evaluate,
    "num-rationalise": num_rationalise,
    "geom-exact-trig": geom_exact_trig,
    "alg-graph-shapes": alg_graph_shapes,
    "alg-curve-gradient-area": alg_curve_gradient_area,
}
