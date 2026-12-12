"""
Independent Python check for stats-time-series. Re-solves each question from
the values the graph shows and compares with the answers the app prints.
Loaded by crosscheck.py.
"""
from decimal import Decimal
from fractions import Fraction as F

PERIODS = ["week", "day", "week"]


def pct_text(x):
    s = format(Decimal(x.numerator) / Decimal(x.denominator), "f")
    if "." in s:
        s = s.rstrip("0").rstrip(".")
    return s + "%"


def stats_time_series(v, ans, level):
    vals = v["vals"]
    n = len(vals)
    higher = v["tier"] == "H"
    p = PERIODS[v["ctx"]]
    if level == "foundational":
        a = vals[v["k"] - 1]
        second = pct_text(F((vals[v["j"] - 1] - a) * 100, a)) if higher else str(max(vals) - min(vals))
        w = [str(a), second]
        return ans == w, w
    if level == "core":
        if higher:
            r = [F(vals[i + 1] - vals[i], vals[i]) for i in range(n - 1)]
        else:
            r = [vals[i + 1] - vals[i] for i in range(n - 1)]
        i = r.index(max(r))
        mean = F(sum(vals), n)
        ok = ans[0] == f"{p} {i + 1} and {p} {i + 2}" and F(ans[1]) == mean
        return ok, (i + 1, i + 2, mean)
    if higher:
        w = (F(sum(vals[:4]), 4) + F(v["diff100"], 100)) * 4 - sum(vals[4:7])
    else:
        w = F(v["mean10"], 10) * n - sum(vals[:-1])
    return F(ans[0]) == w and w == vals[-1], w


CHECKS = {"stats-time-series": stats_time_series}
