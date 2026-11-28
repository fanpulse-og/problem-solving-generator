"""
Independent Python solutions for the Skill drills (src/templates/skills).

Each drill's vars hold four items; every function re-solves each item from its
own numbers and compares with the answer the app shows. Algebra answers are
read with a small TeX-to-Python translator that shares no code with the app's
evaluator. Imported by crosscheck.py, which merges SKILL_CHECKS into CHECKS.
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


def tex_to_py(t):
    """'6x^2 - 12xy + \\frac{y + 9}{2}' -> '6*x**2-12*x*y+((y+9)/(2))'."""
    s = t.replace("$", "").replace("−", "-").replace("\\times", "*").replace("\\div", "/").replace(" ", "").replace("\u00a0", "")
    while "\\frac" in s:
        s = re.sub(r"\\frac\{([^{}]*)\}\{([^{}]*)\}", r"((\1)/(\2))", s)
    s = re.sub(r"\^\{([^{}]*)\}", r"**(\1)", s).replace("^", "**")
    s = re.sub(r"(?<=[0-9a-z)])(?=[a-z(])", "*", s)  # implicit multiplication
    s = re.sub(r"(?<=\))(?=[0-9])", "*", s)
    return s


def ev(t, **v):
    return eval(tex_to_py(t), {"__builtins__": {}}, v)  # our own generated text only


def same(t, f, names=("x", "y")):
    pts = [(1.7, -0.6), (-2.3, 3.1), (4.9, 1.3)]
    return all(abs(ev(t, **dict(zip(names, p))) - f(*p)) < 1e-9 * max(1, abs(f(*p))) for p in pts)


def num(t):
    t = t.replace("\u00a0", "").replace("−", "-").replace("£", "").replace("%", "")
    return F(re.search(r"-?\d+(?:\.\d+)?", t).group(0))


def frac_or_num(t):
    m = re.search(r"(\d+)?\\frac\{(\d+)\}\{(\d+)\}", t)
    if m:
        return int(m.group(1) or 0) + F(int(m.group(2)), int(m.group(3)))
    return num(t)


def all_items(fn):
    def check(v, ans, level):
        bad = [f"{'abcd'[k]}) {why}" for k, (d, a) in enumerate(zip(v["items"], ans)) for ok, why in [fn(d, a)] if not ok]
        return not bad, "; ".join(bad)

    return check


@all_items
def expand(d, a):
    i, k, c, qq, r = d["i"], d["k"], d["a"], d["q"], d["r"]
    f = [lambda x, y: k * (x + c), lambda x, y: -k * (c - x), lambda x, y: x * (x + c), lambda x, y: k * x * (qq * x + r * y)][i]
    return same(a, f) and "(" not in a, "expansion"


@all_items
def expand_double(d, a):
    p, c, qq, b = d["p"], d["a"], d["q"], d["b"]
    return same(a, lambda x, y: (p * x + c) * (qq * x + b)) and "(" not in a, "expansion"


@all_items
def factorise(d, a):
    kind, k, r, s, p, qq = d["kind"], d["k"], d["r"], d["s"], d["p"], d["q"]
    f = {
        "num": lambda x, y: k * (p * x + qq),
        "x": lambda x, y: x * (x + qq),
        "numx": lambda x, y: k * x * (p * x + qq),
        "dots": lambda x, y: x * x - r * r,
        "quad": lambda x, y: (x + r) * (x + s),
        "axquad": lambda x, y: (p * x + r) * (x + s),
    }[kind]
    brackets = re.findall(r"\(([^)]*)\)", a)
    # Fully factorised: the coefficients inside each bracket (x counts as 1x) share no factor.
    full = all(math.gcd(*[int(cx or 1) if x else int(n) for cx, x, n in re.findall(r"(\d*)(x)|(\d+)", b)]) == 1 for b in brackets)
    return same(a, f) and bool(brackets) and full, "factorisation"


@all_items
def simplify(d, a):
    if d["i"] == 2:
        c1, v1, c2, v2 = d["prod"]
        return same(a, lambda x, y: c1 * {"x": x, "y": y}[v1] * c2 * {"x": x, "y": y}[v2]), "product"
    f = lambda x, y: sum(c * {"x": x, "y": y, "x^2": x * x, "": 1}[v] for c, v in d["terms"])
    letters = {v for _, v in d["terms"]}
    return same(a, f) and len(re.findall(r"[+-]", a.strip("$")[1:])) + 1 <= len(letters), "collected"


@all_items
def fractions(d, a):
    x, y = q(d["x"]), q(d["y"])
    want = [x + y, x - y, x * y, x / y][d["i"]]
    m = re.search(r"\\frac\{(\d+)\}\{(\d+)\}", a)
    simplest = not m or (math.gcd(int(m.group(1)), int(m.group(2))) == 1 and int(m.group(1)) < int(m.group(2)))
    return frac_or_num(a) == want and simplest, f"{want}"


@all_items
def percentages(d, a):
    i, p, amt, b = d["i"], d["p"], d["a"], d["b"]
    want = [lambda: F(amt * p, 10000), lambda: F(amt * (100 + p), 10000), lambda: F(amt * (100 - p), 10000), lambda: F(100 * amt, b)][i]()
    return num(a) == want, f"{want}"


@all_items
def rounding(d, a):
    x, n, i = q(d["x"]), d["n"], d["i"]
    dx = Decimal(x.numerator) / Decimal(x.denominator)
    if i >= 2:
        n = n - 1 - math.floor(math.log10(x))
    want = dx.quantize(Decimal(1).scaleb(-n), rounding=ROUND_HALF_UP) if n >= 0 else (dx / Decimal(10) ** -n).quantize(Decimal(1), rounding=ROUND_HALF_UP) * Decimal(10) ** -n
    return num(a) == F(want), f"{want}"


@all_items
def index_laws(d, a):
    i, k, x, y, m = d["i"], d["k"], d["a"], d["b"], d["m"]
    if i == 3:
        return same(a, lambda t, _: k * t**x * m * t**y), "algebra"
    want = [x + y, x - y, x * y][i]
    got = re.fullmatch(r"\$(\d+)\^\{(\d+)\}\$", a)
    return bool(got) and int(got.group(1)) == k and int(got.group(2)) == want, f"{k}^{want}"


@all_items
def standard_form(d, a):
    i = d["i"]
    want = q(d["x"]) if i < 2 else F(d["a"] * d["b"]) * F(10) ** (d["ea"] + d["eb"]) if i == 2 else F(d["a"], d["b"]) * F(10) ** (d["ea"] - d["eb"])
    if i == 1:
        return num(a) == want, f"{want}"
    m = re.fullmatch(r"\$([\d.]+) \\times 10\^\{(-?\d+)\}\$", a)
    return bool(m) and 1 <= F(m.group(1)) < 10 and F(m.group(1)) * F(10) ** int(m.group(2)) == want, f"{float(want)}"


@all_items
def prime_factors(d, a):
    i = d["i"]
    if i < 2:
        parts = re.findall(r"(\d+)(?:\^\{(\d+)\})?", a)
        primes = all(all(int(p) % k for k in range(2, int(p))) for p, _ in parts)
        return primes and math.prod(int(p) ** int(e or 1) for p, e in parts) == d["n"], "factorisation"
    x, y = d["pair"]
    want = math.gcd(x, y) if i == 2 else x * y // math.gcd(x, y)
    return a == str(want), f"{want}"


@all_items
def order_of_operations(d, a):
    n, i = d["n"], d["i"]
    want = [lambda: n[0] + n[1] * n[2], lambda: n[0] * n[1] - n[2] * n[3], lambda: n[0] - F(n[1], n[2]) + n[3], lambda: n[0] ** 2 - n[1] * n[2] if d["kind"] == 0 else F((n[0] - n[1]) ** 2, n[2]) * n[3]][i]()
    return num(a) == want, f"{want}"


@all_items
def fdp(d, a):
    v = q(d["q"])
    got = frac_or_num(a) / (100 if a.endswith("%") else 1)
    form = a.endswith("%") == (d["i"] in (1, 3))
    return got == v and form, f"{v}"


@all_items
def solve_linear(d, a):
    x = frac_or_num(a.replace("x =", ""))
    if "-" in a and x > 0:  # frac_or_num reads the sign of plain numbers but not of \frac
        x = -x
    x = float(x)
    return abs(ev(d["lhs"], x=x) - ev(d["rhs"], x=x)) < 1e-9, f"x={x}"


@all_items
def substitution(d, a):
    return num(a) == F(ev(d["tex"], a=d["a"], b=d["b"])).limit_denominator(1000), "value"


@all_items
def nth_term(d, a):
    dd, c, n, i = d["d"], d["c"], d["n"], d["i"]
    if i < 2:
        return all(abs(ev(a, n=k) - (dd * k + c)) < 1e-9 for k in range(1, 6)), "nth term"
    if i == 2:
        return num(a) == dd * n + c, "term"
    return a == f"the {n}th term", "position"


@all_items
def rearrange(d, a):
    i, p, b = d["i"], d["a"], d["b"]
    x = 3.7
    y = [x + b, p * x - b, (x + b) / p, p * (x - b)][i]
    return abs(ev(a.replace("$", "").split("=", 1)[1], y=y) - x) < 1e-9, "subject"


@all_items
def solve_quadratics(d, a):
    p, r, s = d["p"], d["r"], d["s"]
    want = sorted({F(r, p), F(s)}, reverse=True)
    got = [(-1 if m.group(1) else 1) * (F(int(m.group(2)), int(m.group(3))) if m.group(2) else F(int(m.group(4)))) for m in re.finditer(r"x = (-?)(?:\\frac\{(\d+)\}\{(\d+)\}|(\d+))", a)]
    return got == want, f"{want}"


@all_items
def ratio(d, a):
    i, r, k = d["i"], d["r"], d["k"]
    parts = [F(x.strip()) for x in a.replace("£", "").replace("\u00a0", "").replace(":", ",").split(",")]
    if i == 0:
        return parts == [F(x) for x in r], "simplest"
    if i == 1:
        return parts == [F(k * x, 100 * sum(r)) for x in r], "shares"
    if i == 2:
        return parts == [1, F(r[1], r[0])], "1 : n"
    return parts == [F(k * r[1], r[0])], "missing part"


@all_items
def speed(d, a):
    i, s, t = d["i"], d["s"], d["t"]
    if i == 2:
        mins = sum(int(n) * (60 if u.startswith("hour") else 1) for n, u in re.findall(r"(\d+) (hour|minute)", a))
        return mins == t, f"{t} min"
    want = [F(s), F(s * t, 60), None, F(s * 3600, 1000)][i]
    return num(a) == want, f"{want}"


def rounded(x, dp=1):
    return F(Decimal(repr(x)).quantize(Decimal(1).scaleb(-dp), rounding=ROUND_HALF_UP))


@all_items
def circles(d, a):
    i, r = d["i"], d["r"]
    want = [2 * math.pi * r, math.pi * r * r, math.pi * r * r / 4, math.sqrt(r / math.pi)][i]
    return num(a) == rounded(want), f"{want:.4f}"


@all_items
def pythagoras(d, a):
    i, p, qq = d["i"], d["p"], d["q"]
    want = math.hypot(p, qq) if i % 2 == 0 else math.sqrt(p * p - qq * qq)
    return num(a) == (F(round(want)) if i < 2 else rounded(want)), f"{want:.4f}"


@all_items
def trig_ratios(d, a):
    i, ang, L, L2 = d["i"], math.radians(d["angle"]), d["len"], d["len2"]
    want = [L * math.sin(ang), L * math.cos(ang), L * math.tan(ang), math.degrees(math.atan2(L, L2))][i]
    return num(a) == rounded(want), f"{want:.4f}"


@all_items
def angle_facts(d, a):
    return num(a) == [180, 360, 180, 360][d["i"]] - sum(d["given"]), "angle"


@all_items
def averages(d, a):
    xs = sorted(d["xs"])
    n = len(xs)
    want = [F(sum(xs), n), F(xs[n // 2]) if n % 2 else F(xs[n // 2 - 1] + xs[n // 2], 2), F(max(set(xs), key=xs.count)), F(xs[-1] - xs[0])][d["i"]]
    return num(a) == want, f"{want}"


@all_items
def probability(d, a):
    r, b, g = d["counts"]
    n = r + b + g
    want = [F(r, n), F(r + g, n), F(r + b, n), F(d["draws"] * g, n)][d["i"]]
    return frac_or_num(a) == want, f"{want}"


SKILL_CHECKS = {
    "skill-expand": expand,
    "skill-expand-double": expand_double,
    "skill-factorise": factorise,
    "skill-simplify": simplify,
    "skill-fractions": fractions,
    "skill-percentages": percentages,
    "skill-rounding": rounding,
    "skill-index-laws": index_laws,
    "skill-standard-form": standard_form,
    "skill-prime-factors": prime_factors,
    "skill-order-of-operations": order_of_operations,
    "skill-fdp": fdp,
    "skill-solve-linear": solve_linear,
    "skill-substitution": substitution,
    "skill-nth-term": nth_term,
    "skill-rearrange": rearrange,
    "skill-solve-quadratics": solve_quadratics,
    "skill-ratio": ratio,
    "skill-speed": speed,
    "skill-circles": circles,
    "skill-pythagoras": pythagoras,
    "skill-trig-ratios": trig_ratios,
    "skill-angle-facts": angle_facts,
    "skill-averages": averages,
    "skill-probability": probability,
}
