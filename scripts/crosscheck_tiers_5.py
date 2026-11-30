"""Tier versions (group 5): independent Python solutions for every tier of
geom-semicircle-shapes, geom-surface-area, geom-transformations,
geom-unit-conversion, geom-volume, ratio-best-buy, ratio-density and
ratio-difference. Loaded by scripts/crosscheck.py; these override its entries.

Each check solves the question from the given values only, with exact
fractions where the answer is exact, and compares with the shown answer.
"""
import math
import re
from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction as F


# ---------------------------------------------------------------- helpers (copied from crosscheck.py)


def q(x):
    if isinstance(x, dict) and "$q" in x:
        n, d = x["$q"].split("/")
        return F(int(n), int(d))
    return F(x)


def nums(text):
    t = text.replace(" ", "").replace(" ", "").replace(" ", "").replace(",", " ")
    out = []
    for m in re.finditer(r"(\d+)?\\frac\{(\d+)\}\{(\d+)\}|(\d+(?:\.\d+)?)", t):
        if m.group(2):
            whole = int(m.group(1) or 0)
            out.append(whole + F(int(m.group(2)), int(m.group(3))))
        else:
            out.append(F(m.group(4)))
    return out


def round_dp(x, dp):
    if isinstance(x, F):
        return F((Decimal(x.numerator) / Decimal(x.denominator)).quantize(Decimal(1).scaleb(-dp), rounding=ROUND_HALF_UP))
    return F(Decimal(repr(float(x))).quantize(Decimal(1).scaleb(-dp), rounding=ROUND_HALF_UP))


def round_sf(x, sf):
    mag = math.floor(math.log10(abs(x)))
    return round_dp(x, sf - 1 - mag) if sf - 1 - mag >= 0 else F(round(x / 10 ** (mag - sf + 1)) * 10 ** (mag - sf + 1))


def hm(text):
    h = re.search(r"(\d+) hours?", text)
    m = re.search(r"(\d+) minutes?", text)
    return (int(h.group(1)) if h else 0) * 60 + (int(m.group(1)) if m else 0)


# ---------------------------------------------------------------- ratio-difference


def ratio_difference(v, ans, level):
    tier = v.get("tier", "F")
    money = v["ctx"]["unitIsMoney"]
    scale = F(1, 100) if money else F(1)
    r1, r2 = v["r1"], v["r2"]
    u = F(v["unit"]) * scale
    if tier == "H":
        if level == "foundational":
            D = (r1 - r2) * u
            b = D / (r1 - r2) * r2
            a = b + D
            g = F(v["g"]) * scale
            x, y = a - g, b + g
            k = F(x) / F(y)
            want = f"{k.numerator} : {k.denominator}"
            return nums(ans[0])[0] == b and ans[1] == want, f"expected {b}, {want}"
        if level == "core":
            r3 = v["r3"]
            D = (r1 + r2 - r3) * u
            c = D / (r1 + r2 - r3) * r3
            return nums(ans[0])[0] == c, f"expected {c}"
        # a's fraction of the total falls from r1/(r1+r2) to s1/(s1+s2); that fall is the gift.
        s1, s2 = v["s"]
        g = F(v["g"]) * scale
        T = g / (F(r1, r1 + r2) - F(s1, s1 + s2))
        ok = (T * F(r1, r1 + r2) - g) * s2 == (T * F(r2, r1 + r2) + g) * s1
        return ok and nums(ans[0])[0] == T, f"expected {T}"
    if tier == "KS3":
        D = (r1 - r2) * u
        total = (r1 + r2) * u
        if level == "foundational":
            f1, f2 = v["fr"]
            a = F(v["fTotal"]) * scale * f1 / (f1 + f2)
            return nums(ans[0])[0] == a and nums(ans[1])[0] == D, "ks3 foundational"
        if level == "core":
            return nums(ans[0])[0] == r1 - r2 and nums(ans[1])[0] == total, "ks3 core"
        return nums(ans[0])[0] == D and nums(ans[1])[0] == total, "ks3 stretch"
    D = (r1 - r2) * v["unit"] * scale
    part = D / (r1 - r2)
    if level == "foundational":
        f1, f2 = v["fr"]
        a = F(v["fTotal"]) * scale * f1 / (f1 + f2)
        return nums(ans[0])[0] == a and nums(ans[1])[0] == part * r2, "foundational"
    if level == "stretch":
        g = D / 2
        expect = 2 * g / (r1 - r2) * (r1 + r2)
    else:
        expect = {"total": part * (r1 + r2), "smaller": part * r2, "larger": part * r1}[v["ask"]]
    return nums(ans[0])[0] == expect, f"expected {expect}"


# ---------------------------------------------------------------- ratio-best-buy


def _shop_a(v):
    per = 4 if v["offerA"] == "buy3get1" else 3
    return sum(v["each"][0] for i in range(1, v["need"] + 1) if i % per != 0)


def ratio_best_buy(v, ans, level):
    tier = v.get("tier", "F")
    if level == "stretch":
        a = _shop_a(v)
        full = v["need"] * v["each"][1]
        if tier == "H":
            # smallest whole x with full × (1 − x/100) < a
            x = next(x for x in range(1, 100) if F(full * (100 - x), 100) < a)
            return ans[0] == f"$x$ = {x}", f"expected x = {x}"
        b = F(full * (100 - v["offB"]), 100)
        shop = "A" if a < b else "B"
        n = nums(ans[-1] if tier == "KS3" else ans[0])
        if tier == "KS3":
            return nums(ans[0])[0] == F(a, 100) and nums(ans[1])[0] == b / 100 and ans[2].startswith(f"Shop {shop},") and n[0] == abs(F(a) - b) / 100, f"expected shop {shop}"
        return ans[0].startswith(f"Shop {shop},") and n[0] == abs(F(a) - b) / 100 and n[1] == F(a, 100) and n[2] == b / 100, f"expected shop {shop}"
    sizes = [F(s_) for s_ in v["sizes"]]
    if tier == "H" and level == "core":
        sizes[1] = sizes[1] * (100 + v["extra"]) / 100
    if tier == "H" and level == "foundational" and v["sizes"][0] * (100 + v["extra"]) != v["sizes"][1] * 100:
        return False, "large pack is not x% more"
    units = [F(p_) / s_ for s_, p_ in zip(sizes, v["prices"])]
    best = units.index(min(units))
    if level == "foundational":
        want = "The small pack" if best == 0 else "The large pack"
        if tier == "KS3" and nums(ans[0])[0] * v["sizes"][0] != v["sizes"][1]:
            return False, "number of small packs"
        return ans[-1] == want, want
    if tier == "KS3":
        per100 = units[0] * 100
        return nums(ans[0])[0] == per100 and nums(ans[1])[0] == v["sizes"][best], "ks3 core"
    if tier == "H":
        # the answer names the size as labelled: g/ml, "+ x% extra free", or kg/litres
        shown = nums(ans[0])[0]
        want = v["sizes"][best] if best < 2 else F(v["sizes"][best], 1000)
        return shown == want and (("extra free" in ans[0]) == (best == 1)), f"expected size {best}"
    return nums(ans[0])[0] == v["sizes"][best], "best size"


# ---------------------------------------------------------------- ratio-density

METALS = {"aluminium": 2.7, "zinc": 7.1, "iron": 7.9, "copper": 9.0, "silver": 10.5, "lead": 11.3, "gold": 19.3}


def _metal(d):
    return min(METALS, key=lambda k: abs(METALS[k] - d))


def ratio_density(v, ans, level):
    tier = v.get("tier", "F")
    l, w, h = v["dims"]
    if tier == "KS3":
        vol = l * w * h
        if level == "foundational":
            return nums(ans[0])[0] == vol and nums(ans[1])[0] == q(v["density"]) * vol, "ks3 mass"
        if level == "core":
            d = F(v["massA"] + v["massB"], vol + v["volB"])
            return nums(ans[0])[0] == vol and nums(ans[1])[0] == round_dp(d, 1), f"expected {float(d):.3f}"
        d = q(v["massKg"]) * 1000 / vol
        m = _metal(float(d))
        return ans[0].lower().startswith(m) and nums(ans[0])[0] == round_sf(float(d), 3), f"expected {m}"
    if tier == "H":
        if level == "foundational":
            height = q(v["massKg"]) * 1000 / q(v["density"]) / (l * w)
            return nums(ans[0])[0] == height, f"expected {height}"
        if level == "core":
            vb = (v["massA"] + v["massB"]) / float(q(v["dC"])) - math.pi * v["r"] ** 2 * v["h"]
            return nums(ans[0])[0] == round_sf(vb, 3), f"expected {vb:.3f}"
        vol = math.pi * ((v["diameter"] / 2) ** 2 - (v["inner"] / 2) ** 2) * v["h"]
        d = float(q(v["massKg"])) * 1000 / vol
        m = _metal(d)
        return ans[0].lower().startswith(m) and nums(ans[0])[0] == round_sf(d, 3), f"expected {m} ({d:.3f})"
    if level == "foundational":
        vol = l * w * h
        mass = q(v["density"]) * vol
        return nums(ans[0])[0] == vol and nums(ans[1])[0] == mass / vol, "cuboid"
    if level == "core":
        d = (v["massA"] + v["massB"]) / (math.pi * v["r"] ** 2 * v["h"] + v["volB"])
        return nums(ans[0])[0] == round_dp(d, 1), f"expected {d:.3f}"
    d = float(q(v["massKg"])) * 1000 / (math.pi * (v["diameter"] / 2) ** 2 * v["h"])
    m = _metal(d)
    return ans[0].lower().startswith(m) and nums(ans[0])[0] == round_sf(d, 3), f"expected {m} ({d:.3f})"


# ---------------------------------------------------------------- geom-unit-conversion


def geom_unit_conversion(v, ans, level):
    tier = v.get("tier", "F")
    L, W = v["rug"]
    rug = F(L, 100) * F(W, 100)
    lawn = F(v["lawn"][0], 100) * F(v["lawn"][1], 100)
    l, w, h = q(v["tank"][0]), v["tank"][1], v["tank"][2]
    litres = l * 100 * w * h / 1000
    if tier == "H":
        if level == "foundational":
            width = rug * 10000 / L  # area in cm^2 over the length
            return nums(ans[0])[0] == q(v["m3"]) * 100 ** 3 and nums(ans[1])[0] == width, "H units"
        if level == "core":
            area = q(v["seedKg"]) * 1000 / v["rate"]  # m^2
            width_cm = area / F(v["lawn"][0], 100) * 100
            return nums(ans[0])[0] == width_cm, f"expected {width_cm}"
        mins = litres / v["flow"]
        depth = mins * v["flow"] * 1000 / (l * 100 * w)
        return nums(ans[0])[0] == depth, f"expected {depth}"
    if level == "foundational":
        first = 1 if tier == "KS3" else 0
        ok = nums(ans[first])[0] == q(v["m2"]) * 10000 and nums(ans[first + 1])[0] == rug
        return ok and (tier != "KS3" or nums(ans[0])[0] == 10000), "units"
    if level == "core":
        boxes = math.ceil(lawn * v["rate"] / v["boxG"])
        ok = nums(ans[-1])[0] * 100 == boxes * v["priceP"]
        return ok and (tier != "KS3" or nums(ans[0])[0] == lawn), f"{boxes} boxes"
    mins = litres / v["flow"]
    ok = hm(ans[-1]) == mins
    return ok and (tier != "KS3" or nums(ans[0])[0] == litres), f"{mins} min"


# ---------------------------------------------------------------- geom-volume


def _min_sec(secs):
    mm, ss = divmod(int(secs), 60)
    return f"{mm} minutes" + (f" {ss} seconds" if ss else "")


def geom_volume(v, ans, level):
    tier = v.get("tier", "F")
    l, w, h = v["dims"]
    secs = F(l * w * h, 1000) / v["rate"] * 60 if v["rate"] else F(0)
    if tier == "KS3":
        if level == "foundational":
            return nums(ans[0])[0] == F(l * w * h, 1000) and secs.denominator == 1 and ans[1] == _min_sec(secs), "ks3 fill"
        cyl = math.pi * v["r"] ** 2 * v["h"]
        if level == "core":
            return nums(ans[0])[0] == round_dp(cyl, 1) and nums(ans[1])[0] == round_dp(cyl / (l * w), 1), "ks3 depth"
        n = math.floor(l * w * h / cyl)
        left = l * w * h - n * cyl
        return nums(ans[0])[0] == round_dp(cyl, 1) and nums(ans[1])[0] == n and nums(ans[2])[0] == round_dp(left, 0), f"expected {n}, {left:.2f}"
    if tier == "H" and level == "foundational":
        # height from time × rate: litres → cm³ over the base
        height = secs / 60 * v["rate"] * 1000 / (l * w)
        return nums(ans[0])[0] == height, f"expected {height}"
    if tier == "H" and level == "core":
        r = math.sqrt(l * w * h / (math.pi * v["D"]))
        return nums(ans[0])[0] == round_dp(r, 1) and v["D"] < v["h"], f"expected {r:.3f}"
    if level == "foundational":
        return secs.denominator == 1 and ans[0] == _min_sec(secs), _min_sec(secs)
    if level == "core":
        depth = math.pi * v["r"] ** 2 * v["h"] / (l * w)
        return nums(ans[0])[0] == round_dp(depth, 1) and depth < h, f"expected {depth:.3f}"
    if tier == "H":
        n = (4 * v["r"] ** 3) // (v["R"] ** 2 * v["h"])
        return ans[0] == str(n), f"expected {n}"
    n = math.floor(l * w * h / (math.pi * v["r"] ** 2 * v["h"]))
    return ans[0] == str(n), f"expected {n}"


# ---------------------------------------------------------------- geom-surface-area


def geom_surface_area(v, ans, level):
    tier = v.get("tier", "F")
    got = nums(ans[0])[0]
    r, h = v["r"] / 10, v["h"] / 10
    if tier == "H":
        if level == "foundational":
            # S = 2lw + 2(l + w)h, solved for h
            hh = F(v["S"] - 2 * v["l"] * v["w"], 2 * (v["l"] + v["w"]))
            return got == hh, f"expected {hh}"
        if level == "core":
            R = v["r"]
            hh = F(v["S"] - 2 * R * R, 2 * R)
            vol = R * R * hh  # multiple of pi
            return got == vol and "\\pi" in ans[0], f"expected {vol}pi"
        area = 2 * math.pi * r * h + 0.5 * 4 * math.pi * r * r
        w = math.ceil(area / v["cover"] / v["tin"])
        return got == w, f"expected {w} tins"
    if level == "foundational":
        return got == 2 * (v["l"] * v["w"] + v["l"] * v["h"] + v["w"] * v["h"]), "cuboid"
    if level == "core":
        w = 2 * math.pi * r * r + 2 * math.pi * r * h
        return abs(float(got) - w) <= w * 0.006, f"{w}"
    w = math.ceil((math.pi * r * r + 2 * math.pi * r * h) / v["cover"] / v["tin"])
    return got == w, f"expected {w} tins"


# ---------------------------------------------------------------- geom-semicircle-shapes


def geom_semicircle_shapes(v, ans, level):
    tier = v.get("tier", "F")
    if tier == "H":
        if level == "foundational":
            k = F(v["side"] ** 2, 8)  # semicircle area = k pi
            ab = 2 * math.isqrt(int(2 * k))  # r^2 = 2k
            a, b = ab * ab, 4 * k
            return nums(ans[0])[0] == ab and nums(ans[1])[:2] == [a, b] and "\\pi" in ans[1], f"expected {ab}, {a} + {b}pi"
        if level == "core":
            ab = F(2 * v["side"], 2)  # perimeter 2 pi AB = (2s) pi
            area = float(ab) ** 2 + 2 * math.pi * (float(ab) / 2) ** 2
            return nums(ans[0])[0] == round_sf(area, 3), f"expected {area:.3f}"
        n, A = v["n"], v["A"]
        x = math.sqrt(A / (2 * n - math.pi))
        per = 2 * n * x + 2 * math.pi * x
        return f"({2 * n} - \\pi)" in ans[0] and nums(ans[1])[0] == round_sf(per, 3), f"expected {per:.3f}"
    if level == "stretch":
        L, W = v["L"], v["W"]
        area = L * W - math.pi * (W / 2) ** 2
        per = 2 * L + math.pi * W
        return nums(ans[0])[0] == round_sf(area, 3) and nums(ans[1])[0] == round_sf(per, 3), "plate"
    s_ = v["side"]
    semi = math.pi * (s_ / 2) ** 2 / 2
    if level == "foundational":
        return nums(ans[0])[0] == s_ and nums(ans[1])[0] == round_dp(semi, 1), "found"
    return nums(ans[0])[0] == round_dp(s_ * s_ + 4 * semi, 1), "total"


# ---------------------------------------------------------------- geom-transformations


def signed_nums(text):
    t = text.replace("−", "-").replace("$", "")
    out = []
    for m in re.finditer(r"(-?)\\frac\{(\d+)\}\{(\d+)\}|(-?\d+(?:\.\d+)?)", t):
        if m.group(2):
            out.append((-1 if m.group(1) else 1) * F(int(m.group(2)), int(m.group(3))))
        else:
            out.append(F(m.group(4)))
    return out


def _step_map(kind, p):
    if kind == "translate":
        return lambda x, y: (x + p[0], y + p[1])
    if kind == "reflectX":
        return lambda x, y: (2 * p[0] - x, y)
    if kind == "reflectY":
        return lambda x, y: (x, 2 * p[0] - y)
    if kind == "reflectYX":
        return lambda x, y: (y, x)
    if kind == "reflectYnegX":
        return lambda x, y: (-y, -x)
    if kind == "rotate":
        ang, a, b = p
        turns = {90: 1, 180: 2, 270: 3}[ang]

        def rot(x, y):
            dx, dy = x - a, y - b
            for _ in range(turns):
                dx, dy = -dy, dx
            return (a + dx, b + dy)

        return rot
    k = F(p[0], p[1])
    return lambda x, y: (p[2] + k * (x - p[2]), p[3] + k * (y - p[3]))


def _described(d):
    """Map from an Edexcel-style description, or None."""
    if d.startswith("Translation"):
        a, b = signed_nums(d)
        return lambda x, y: (x + a, y + b)
    if d.startswith("Reflection"):
        if "y = x" in d:
            return lambda x, y: (y, x)
        if "y = -x" in d:
            return lambda x, y: (-y, -x)
        k = signed_nums(d)[0]
        if "$x =" in d:
            return lambda x, y: (2 * k - x, y)
        return lambda x, y: (x, 2 * k - y)
    if d.startswith("Rotation"):
        n = signed_nums(d)
        cx, cy = n[-2], n[-1]
        if not re.match(r"Rotation (90° clockwise|90° anticlockwise|180°) about", d):
            return None
        turns = 2 if "180" in d else 1 if "anticlockwise" in d else 3

        def g(x, y):
            dx, dy = x - cx, y - cy
            for _ in range(turns):
                dx, dy = -dy, dx
            return (cx + dx, cy + dy)

        return g
    if d.startswith("Enlargement"):
        k = signed_nums(d.split("centre")[0])[0]
        cx, cy = signed_nums(d.split("centre")[1])
        return lambda x, y: (cx + k * (x - cx), cy + k * (y - cy))
    return None


def geom_transformations(v, ans, level):
    pts = [tuple(map(F, q_)) for q_ in v["A"]]
    image = pts
    for s_ in v["steps"]:
        f = _step_map(s_["kind"], s_["p"])
        image = [f(*q_) for q_ in image]
    g = _described(ans[0])
    if g is None or sorted(g(*q_) for q_ in pts) != sorted(image):
        return False, f"image {sorted(image)}"
    if v.get("tier") != "H" or level == "stretch":
        return True, ""
    if level == "core":
        back = _described(ans[1])
        return back is not None and sorted(back(*q_) for q_ in image) == sorted(pts), "inverse"
    m = re.fullmatch(r"\$\((.+), (.+)\)\$", ans[1])
    if not m:
        return False, "general point format"
    for a, b in [(2, 5), (-3, 1), (7, -4)]:
        want = g(F(a), F(b))
        got = tuple(eval(e.replace("a", f"({a})").replace("b", f"({b})"), {"__builtins__": {}}) for e in m.groups())
        if got != want:
            return False, f"({a}, {b}) -> {want}"
    return True, ""


CHECKS = {
    "geom-transformations": geom_transformations,
    "geom-semicircle-shapes": geom_semicircle_shapes,
    "geom-surface-area": geom_surface_area,
    "geom-volume": geom_volume,
    "geom-unit-conversion": geom_unit_conversion,
    "ratio-density": ratio_density,
    "ratio-best-buy": ratio_best_buy,
    "ratio-difference": ratio_difference,
}
