"""A small, original question bank with worked answers.

Every item is a *template*: a function that takes a seeded RNG and returns
(question, worked_answer). Text follows the MAIT house format from
app/services/prompts.py: Markdown, `$…$` for maths only, `\\n\\n` between
working steps, and money written as "N dollars" (a bare `$` collides with the
LaTeX parser). The email renderer turns "N dollars" back into "$N".

All questions are written for this prototype. No textbook or NESA wording.
Outcome codes are "code: TBC" until checked against the syllabus.
"""
from __future__ import annotations

import math
import random
from dataclasses import dataclass, field
from typing import Callable

Template = Callable[[random.Random], tuple[str, str]]


@dataclass
class TopicBank:
    key: str
    label: str                    # corpus-style topic label
    subject_hint: str             # which course this usually sits in
    years: tuple[int, ...]
    outcome_code: str
    core: list[Template]          # on-topic questions (also used for retrieval later)
    stretch: list[Template]       # real-world / extension
    recall: list[Template] = field(default_factory=list)   # lighter retrieval versions


def _fmt(x: float, dp: int = 1) -> str:
    """Round half-up for display, strip trailing zeros sensibly."""
    q = round(x + 1e-12, dp)
    s = f"{q:.{dp}f}"
    return s


def _money(x: float) -> str:
    return f"{x:,.2f} dollars"


# ---------------------------------------------------------------- Stage 4: FDP
FDP_FRACTIONS = [(1, 8), (3, 8), (5, 8), (7, 8), (3, 20), (7, 20), (9, 25), (4, 5), (3, 40)]


def fdp_convert(rng):
    a, b = rng.choice(FDP_FRACTIONS)
    dec = a / b
    pct = dec * 100
    pct_s = f"{pct:g}"
    q = f"Write $\\frac{{{a}}}{{{b}}}$ as a decimal and as a percentage."
    ans = (f"$\\frac{{{a}}}{{{b}}} = {a} \\div {b} = {dec:g}$\n\n"
           f"Multiply by 100 for the percentage: ${dec:g} \\times 100 = {pct_s}\\%$\n\n"
           f"**Answer:** ${dec:g}$ and ${pct_s}\\%$")
    return q, ans


def fdp_percent_of(rng):
    pct = rng.choice([15, 35, 45, 5, 25])
    amount = rng.choice([40, 60, 80, 120, 240])
    ten = amount / 10
    result = amount * pct / 100
    q = f"Find ${pct}\\%$ of {amount} dollars — no calculator."
    parts = []
    if pct % 10 == 5:
        tens = pct // 10
        parts.append(f"$10\\%$ of {amount} dollars is {ten:g} dollars, so $5\\%$ is {ten / 2:g} dollars.")
        if tens:
            parts.append(f"${pct}\\% = {tens} \\times 10\\% + 5\\% = {tens * ten:g} + {ten / 2:g}$")
    ans = "\n\n".join(parts + [f"**Answer:** {result:g} dollars"])
    return q, ans


def fdp_recall(rng):
    a, b = rng.choice([(1, 4), (3, 4), (1, 5), (2, 5), (1, 2)])
    pct = a / b * 100
    q = f"Quick one: $\\frac{{{a}}}{{{b}}}$ as a percentage?"
    return q, f"${a} \\div {b} = {a / b:g}$, and ${a / b:g} \\times 100 = {pct:g}\\%$\n\n**Answer:** ${pct:g}\\%$"


def fdp_double_discount(rng):
    price = rng.choice([40, 60, 80, 120])
    sale = price * 0.75
    final = sale * 0.9
    flat = price * 0.65
    q = (f"A hoodie costs {price} dollars. It's marked $25\\%$ off, and the register takes a further "
         f"$10\\%$ off the sale price. A mate says that's the same as $35\\%$ off. Are they right?")
    ans = (f"After $25\\%$ off: ${price} \\times 0.75 = {sale:g}$ dollars\n\n"
           f"Then $10\\%$ off that: ${sale:g} \\times 0.9 = {final:.2f}$ dollars\n\n"
           f"Straight $35\\%$ off: ${price} \\times 0.65 = {flat:.2f}$ dollars\n\n"
           f"**Answer:** Not quite — the second discount comes off a smaller number, so it's "
           f"${100 - 67.5:g}\\%$ off overall ({final:.2f} dollars), not $35\\%$ ({flat:.2f} dollars).")
    return q, ans


# ---------------------------------------------------------------- Linear equations
def lin_two_step(rng):
    a = rng.randint(2, 7)
    x = rng.randint(2, 9)
    b = rng.randint(1, 15)
    c = a * x + b
    q = f"Solve $ {a}x + {b} = {c} $"
    ans = (f"Subtract {b} from both sides: ${a}x = {c - b}$\n\n"
           f"Divide both sides by {a}: $x = {x}$\n\n"
           f"Check: ${a}({x}) + {b} = {c}$ ✓\n\n**Answer:** $x = {x}$")
    return q, ans


def lin_brackets(rng):
    a = rng.randint(2, 5)
    b = rng.randint(1, 6)
    x = rng.randint(b + 1, b + 8)
    c = a * (x - b)
    q = f"Solve $ {a}(x - {b}) = {c} $"
    ans = (f"Divide both sides by {a}: $x - {b} = {c // a}$\n\n"
           f"Add {b}: $x = {x}$\n\n"
           f"Check: ${a}({x} - {b}) = {a} \\times {x - b} = {c}$ ✓\n\n**Answer:** $x = {x}$")
    return q, ans


def lin_recall(rng):
    a = rng.randint(3, 9)
    x = rng.randint(2, 12)
    q = f"If ${a}x = {a * x}$, what is $x$?"
    return q, f"Divide both sides by {a}: $x = {a * x} \\div {a} = {x}$\n\n**Answer:** $x = {x}$"


def lin_tradie_bill(rng):
    callout = rng.choice([80, 90, 110, 120])
    rate = rng.choice([100, 110, 120])
    hours = rng.choice([1.5, 2.5, 3, 3.5])
    bill = callout + rate * hours
    q = (f"A plumber charges a {callout} dollar call-out fee plus {rate} dollars per hour. "
         f"Your bill is {bill:g} dollars. Write an equation and work out how long the job took.")
    ans = (f"Let $h$ be the hours worked: ${callout} + {rate}h = {bill:g}$\n\n"
           f"Subtract {callout}: ${rate}h = {bill - callout:g}$\n\n"
           f"Divide by {rate}: $h = {hours:g}$\n\n"
           f"**Answer:** ${hours:g}$ hours. Bonus discussion: why is the call-out fee the $y$-intercept "
           f"if you graph cost against hours?")
    return q, ans


def lin_ramp(rng):
    rise, run = rng.choice([(0.5, 7.0), (0.6, 7.2), (0.4, 8.0), (0.3, 6.0)])
    ratio = run / rise
    passes = ratio >= 14 - 1e-9
    q = (f"A wheelchair ramp rises ${rise:g}$ m over a horizontal run of ${run:g}$ m. "
         f"Find its gradient as a fraction. The builder's rule of thumb is *no steeper than 1 in 14*. Does it pass?")
    ans = (f"$\\text{{gradient}} = \\frac{{\\text{{rise}}}}{{\\text{{run}}}} = \\frac{{{rise:g}}}{{{run:g}}} = \\frac{{1}}{{{ratio:g}}}$\n\n"
           + (f"That's exactly 1 in 14, right on the limit.\n\n" if abs(ratio - 14) < 1e-9 else
              f"Compare: 1 in {ratio:g} is {'gentler' if passes else 'steeper'} than 1 in 14 "
              f"(${rise / run:.3f}$ vs $\\frac{{1}}{{14}} \\approx {1 / 14:.3f}$).\n\n")
           + f"**Answer:** 1 in {ratio:g} — {'passes.' if passes else 'too steep, it fails.'}\n\n"
           f"Teacher note: the 1-in-14 figure is framed as a rule of thumb here; check the current Australian access standard before quoting it as law.")
    return q, ans


# ---------------------------------------------------------------- Pythagoras
TRIPLES = [(3, 4, 5), (6, 8, 10), (5, 12, 13), (8, 15, 17), (9, 12, 15), (7, 24, 25)]


def pyth_hyp(rng):
    a, b, c = rng.choice(TRIPLES)
    q = f"A right-angled triangle has shorter sides ${a}$ cm and ${b}$ cm. Find the hypotenuse."
    ans = (f"$c^2 = a^2 + b^2 = {a}^2 + {b}^2 = {a * a} + {b * b} = {c * c}$\n\n"
           f"$c = \\sqrt{{{c * c}}} = {c}$\n\n**Answer:** ${c}$ cm")
    return q, ans


def pyth_short(rng):
    a, b, c = rng.choice(TRIPLES)
    q = f"The hypotenuse of a right-angled triangle is ${c}$ m and one of the shorter sides is ${a}$ m. Find the other side."
    ans = (f"$b^2 = c^2 - a^2 = {c}^2 - {a}^2 = {c * c} - {a * a} = {b * b}$\n\n"
           f"$b = \\sqrt{{{b * b}}} = {b}$\n\n**Answer:** ${b}$ m. Common slip: adding instead of subtracting when finding a shorter side.")
    return q, ans


def pyth_is_right(rng):
    a, b, c = rng.choice(TRIPLES)
    fake = rng.random() < 0.5
    c2 = c + 1 if fake else c
    q = f"Is a triangle with sides ${a}$, ${b}$ and ${c2}$ right-angled? Show how you know."
    lhs = a * a + b * b
    ans = (f"Test the longest side: $a^2 + b^2 = {a * a} + {b * b} = {lhs}$ and $c^2 = {c2}^2 = {c2 * c2}$\n\n"
           + (f"${lhs} \\neq {c2 * c2}$, so **no**, it is not right-angled." if fake
              else f"${lhs} = {c2 * c2}$, so **yes**, it is right-angled (converse of Pythagoras)."))
    return q, ans


def pyth_recall(rng):
    q = "In a right-angled triangle, which side is the hypotenuse, and what does Pythagoras' theorem say about it?"
    ans = ("The hypotenuse is the longest side, opposite the right angle.\n\n"
           "$c^2 = a^2 + b^2$: the square on the hypotenuse equals the sum of the squares on the other two sides.")
    return q, ans


def pyth_tradie(rng):
    k = rng.choice([0.3, 0.4, 0.6, 0.9])
    a, b, c = 3 * k, 4 * k, 5 * k
    off = rng.choice([-0.02, 0.02, -0.03, 0.03])
    measured = c + off
    q = (f"A tradie squaring up a deck frame marks ${a:g}$ m along one edge and ${b:g}$ m along the other, "
         f"then measures the diagonal between the marks: ${measured:.2f}$ m. "
         f"What *should* it read if the corner is a perfect right angle, and which way is it out?")
    direction = "less than" if off < 0 else "more than"
    fix = "a touch closed (acute) — push the edges apart" if off < 0 else "a touch open (obtuse) — pull them in"
    ans = (f"These are the 3-4-5 numbers scaled by ${k:g}$: ${a:g}^2 + {b:g}^2 = {a * a:.2f} + {b * b:.2f} = {c * c:.2f}$\n\n"
           f"$\\sqrt{{{c * c:.2f}}} = {c:g}$ m, so a square corner reads exactly ${c:g}$ m.\n\n"
           f"**Answer:** It reads ${measured:.2f}$ m, {direction} ${c:g}$ m, so the corner is {fix}.\n\n"
           f"This is the 3-4-5 trick builders, concreters and tilers use with just a tape measure.")
    return q, ans


def pyth_ladder(rng):
    foot, height, ladder = rng.choice([(1.4, 4.8, 5.0), (1.5, 2.0, 2.5), (0.9, 1.2, 1.5)])
    q = (f"A ${ladder:g}$ m ladder leans against a wall with its foot ${foot:g}$ m from the wall. "
         f"How high up the wall does it reach?")
    ans = (f"$h^2 = {ladder:g}^2 - {foot:g}^2 = {ladder ** 2:.2f} - {foot ** 2:.2f} = {height ** 2:.2f}$\n\n"
           f"$h = \\sqrt{{{height ** 2:.2f}}} = {height:g}$\n\n**Answer:** ${height:g}$ m")
    return q, ans


# ---------------------------------------------------------------- Trig ratios
def _d(x):
    return math.radians(x)


def trig_find_side(rng):
    angle = rng.choice([25, 32, 35, 40, 52, 58])
    adj = rng.choice([6, 8, 10, 12])
    opp = adj * math.tan(_d(angle))
    q = (f"In a right-angled triangle, the angle $\\theta = {angle}^\\circ$ and the side adjacent to it is ${adj}$ cm. "
         f"Find the opposite side, correct to 1 decimal place.")
    ans = (f"Opposite and adjacent, so use tan: $\\tan \\theta = \\frac{{O}}{{A}}$\n\n"
           f"$O = {adj} \\tan {angle}^\\circ = {adj} \\times {math.tan(_d(angle)):.4f} \\approx {_fmt(opp)}$\n\n"
           f"**Answer:** ${_fmt(opp)}$ cm (calculator in degree mode!)")
    return q, ans


def trig_find_angle(rng):
    opp, hyp = rng.choice([(5, 9), (4, 7), (6, 11), (3, 8)])
    ang = math.degrees(math.asin(opp / hyp))
    q = f"A right-angled triangle has opposite side ${opp}$ m and hypotenuse ${hyp}$ m. Find $\\theta$ to 1 decimal place."
    ans = (f"Opposite and hypotenuse, so use sin: $\\sin \\theta = \\frac{{{opp}}}{{{hyp}}}$\n\n"
           f"$\\theta = \\sin^{{-1}}\\left(\\frac{{{opp}}}{{{hyp}}}\\right) \\approx {_fmt(ang)}^\\circ$\n\n"
           f"**Answer:** $\\theta \\approx {_fmt(ang)}^\\circ$")
    return q, ans


def trig_recall(rng):
    pair = rng.choice([("opposite", "hypotenuse", "sin"), ("adjacent", "hypotenuse", "cos"), ("opposite", "adjacent", "tan")])
    q = f"Which trig ratio links the **{pair[0]}** and the **{pair[1]}** sides to an angle $\\theta$?"
    frac = {"sin": "\\frac{O}{H}", "cos": "\\frac{A}{H}", "tan": "\\frac{O}{A}"}[pair[2]]
    return q, f"$\\{pair[2]} \\theta = {frac}$ (SOH CAH TOA)\n\n**Answer:** {pair[2]}"


def trig_roof(rng):
    rise, half = rng.choice([(1.5, 4.0), (1.2, 4.5), (2.0, 5.0), (1.8, 3.5)])
    ang = math.degrees(math.atan(rise / half))
    min_pitch = 20
    q = (f"A roof rises ${rise:g}$ m from the gutter to the ridge over a horizontal distance of ${half:g}$ m. "
         f"Find the roof pitch (the angle with the horizontal) to 1 decimal place. "
         f"The tiler says these tiles need at least ${min_pitch}^\\circ$. Are we OK?")
    ok = ang >= min_pitch
    ans = (f"Rise is opposite the angle, run is adjacent, so use tan: $\\tan \\theta = \\frac{{{rise:g}}}{{{half:g}}}$\n\n"
           f"$\\theta = \\tan^{{-1}}\\left(\\frac{{{rise:g}}}{{{half:g}}}\\right) \\approx {_fmt(ang)}^\\circ$\n\n"
           f"**Answer:** ${_fmt(ang)}^\\circ$ — {'steep enough, tiles are fine.' if ok else 'too flat for those tiles; go metal or raise the ridge.'}")
    return q, ans


# ---------------------------------------------------------------- Year 11 Advanced: functions
def fn_evaluate(rng):
    b = rng.choice([2, 3, 4, 5])
    c = rng.choice([1, 2, 6])
    x0 = rng.choice([-1, -2, -3])
    f0 = x0 * x0 - b * x0 + c
    q = f"Given $f(x) = x^2 - {b}x + {c}$, find $f({x0})$ and simplify $f(a + 1)$."
    # f(a+1) = a^2 + 2a + 1 - b a - b + c
    lin = 2 - b
    const = 1 - b + c
    lin_s = "" if lin == 0 else (f" + {lin}a" if lin > 0 else f" - {-lin}a")
    lin_s = lin_s.replace(" 1a", " a")
    const_s = "" if const == 0 else (f" + {const}" if const > 0 else f" - {-const}")
    ans = (f"$f({x0}) = ({x0})^2 - {b}({x0}) + {c} = {x0 * x0} + {-b * x0} + {c} = {f0}$\n\n"
           f"$f(a+1) = (a+1)^2 - {b}(a+1) + {c} = a^2 + 2a + 1 - {b}a - {b} + {c}$\n\n"
           f"$= a^2{lin_s}{const_s}$\n\n"
           f"**Answer:** $f({x0}) = {f0}$, $f(a+1) = a^2{lin_s}{const_s}$")
    return q, ans


def fn_domain(rng):
    k = rng.choice([3, 4, 5, 9])
    q = f"State the natural domain and range of $f(x) = \\sqrt{{{k} - x}}$."
    ans = (f"The expression under the root can't be negative: ${k} - x \\ge 0 \\Rightarrow x \\le {k}$\n\n"
           f"A square root is never negative, and it hits 0 at $x = {k}$.\n\n"
           f"**Answer:** Domain $x \\le {k}$ (i.e. $(-\\infty, {k}]$); range $y \\ge 0$ (i.e. $[0, \\infty)$)")
    return q, ans


def fn_recall(rng):
    q = "Is a circle $x^2 + y^2 = 9$ a function? Explain in one line."
    return q, ("No. The vertical line test fails: e.g. $x = 0$ gives $y = 3$ and $y = -3$, "
               "so one input has two outputs.\n\n**Answer:** Not a function (it's a relation).")


def fn_rideshare(rng):
    flag = rng.choice([2.5, 3.0, 3.5])
    per_km = rng.choice([1.6, 1.8, 2.0])
    surge = rng.choice([1.2, 1.4, 1.5])
    d = rng.choice([8, 10, 12])
    base = flag + per_km * d
    total = surge * base
    q = (f"A rideshare app prices a trip of $d$ km at $f(d) = {flag:g} + {per_km:g}d$ (in AUD). "
         f"In peak hour a surge multiplier applies: $g(x) = {surge:g}x$. "
         f"Find $g(f(d))$, then the peak-hour fare for a trip of ${d}$ km. Does $f(g(d))$ mean the same thing?")
    ans = (f"$g(f(d)) = {surge:g}({flag:g} + {per_km:g}d) = {surge * flag:g} + {surge * per_km:g}d$\n\n"
           f"$g(f({d})) = {surge:g}({flag:g} + {per_km * d:g}) = {surge:g} \\times {base:g} = {total:.2f}$\n\n"
           f"**Answer:** {total:.2f} dollars. And no: $f(g(d))$ would surge the *distance*, not the fare — "
           f"order of composition matters.")
    return q, ans


# ---------------------------------------------------------------- Year 12 Standard 2: financial maths
def fin_compound(rng):
    p = rng.choice([2000, 5000, 8000])
    r = rng.choice([3.6, 4.2, 4.8])
    years = rng.choice([2, 3, 5])
    n = 12 * years
    i = r / 100 / 12
    fv = p * (1 + i) ** n
    q = (f"{p:,} dollars is invested at ${r:g}\\%$ p.a., compounding monthly, for ${years}$ years. "
         f"Find the future value to the nearest cent.")
    ans = (f"Monthly rate $r = \\frac{{{r:g}\\%}}{{12}} = {i:.4f}$, number of periods $n = 12 \\times {years} = {n}$\n\n"
           f"$FV = PV(1 + r)^n = {p}(1 + {i:.4f})^{{{n}}}$\n\n"
           f"**Answer:** {_money(fv)} (interest earned: {_money(fv - p)})")
    return q, ans


def fin_depreciation(rng):
    v0 = rng.choice([24000, 28000, 32000])
    r = rng.choice([12, 15, 18])
    n = rng.choice([3, 4, 5])
    s = v0 * (1 - r / 100) ** n
    q = f"A ute bought for {v0:,} dollars depreciates at ${r}\\%$ p.a. (declining balance). What's it worth after ${n}$ years?"
    ans = (f"$S = V_0(1 - r)^n = {v0}(1 - {r / 100:g})^{{{n}}} = {v0} \\times {1 - r / 100:g}^{{{n}}}$\n\n"
           f"**Answer:** {_money(s)} — note it never hits zero under declining balance, unlike straight-line.")
    return q, ans


def fin_recall(rng):
    p = rng.choice([400, 600, 1200])
    r = rng.choice([3, 5, 6])
    t = rng.choice([2, 3, 4])
    i = p * r / 100 * t
    q = f"Simple interest on {p} dollars at ${r}\\%$ p.a. for ${t}$ years?"
    return q, f"$I = Prt = {p} \\times {r / 100:g} \\times {t} = {i:g}$\n\n**Answer:** {i:g} dollars"


def fin_phone_plans(rng):
    usage = rng.choice([28, 35, 42, 55])
    a_cost, a_gb = 39, 50
    b_base, b_gb, b_block, b_block_gb = 25, 20, 8, 10
    over = max(0, usage - b_gb)
    blocks = math.ceil(over / b_block_gb)
    b_cost = b_base + blocks * b_block
    a_total = a_cost if usage <= a_gb else None
    q = (f"**Plan A:** 39 dollars a month, 50 GB included. **Plan B:** 25 dollars a month with 20 GB, then "
         f"8 dollars for each extra 10 GB block (or part of one). Jess uses about ${usage}$ GB a month. "
         f"Which plan is cheaper for Jess, and by how much over 12 months?")
    if a_total is None:
        ans = (f"Plan A only covers 50 GB, so Jess would blow the cap — Plan A isn't enough on its own.\n\n"
               f"Plan B: ${over}$ GB over means ${blocks}$ blocks: $25 + {blocks} \\times 8 = {b_cost}$ dollars a month.\n\n"
               f"**Answer:** Plan B at {b_cost} dollars a month ({b_cost * 12} dollars a year), "
               f"unless Plan A's excess charges are known — great discussion of hidden costs.")
    else:
        diff = (a_cost - b_cost) * 12
        cheaper = "B" if b_cost < a_cost else ("A" if a_cost < b_cost else "neither (they tie)")
        ans = (f"Plan B: ${over}$ GB over the 20 GB means ${blocks}$ block{'s' if blocks != 1 else ''} "
               f"(round up!): $25 + {blocks} \\times 8 = {b_cost}$ dollars a month.\n\n"
               f"Plan A: 39 dollars a month.\n\n"
               f"**Answer:** Plan {cheaper}" + (f", saving {abs(diff)} dollars over 12 months." if diff else "."))
    return q, ans


BANK: dict[str, TopicBank] = {
    "fractions_percentages": TopicBank(
        "fractions_percentages", "Fractions, Decimals and Percentages", "Mathematics", (7, 8),
        "code: TBC", core=[fdp_convert, fdp_percent_of], stretch=[fdp_double_discount], recall=[fdp_recall]),
    "linear_equations": TopicBank(
        "linear_equations", "Linear Relationships", "Mathematics", (7, 8, 9),
        "code: TBC", core=[lin_two_step, lin_brackets], stretch=[lin_tradie_bill, lin_ramp], recall=[lin_recall]),
    "pythagoras": TopicBank(
        "pythagoras", "Trigonometry and Pythagoras — Pythagoras' theorem", "Mathematics", (8, 9),
        "code: TBC", core=[pyth_hyp, pyth_short, pyth_is_right], stretch=[pyth_tradie, pyth_ladder], recall=[pyth_recall, pyth_is_right]),
    "trig_ratios": TopicBank(
        "trig_ratios", "Trigonometry and Pythagoras — right-angled trigonometry", "Mathematics", (9, 10),
        "code: TBC", core=[trig_find_side, trig_find_angle], stretch=[trig_roof], recall=[trig_recall]),
    "y11_adv_functions": TopicBank(
        "y11_adv_functions", "Functions", "Mathematics Advanced", (11,),
        "code: TBC", core=[fn_evaluate, fn_domain], stretch=[fn_rideshare], recall=[fn_recall]),
    "y12_std2_financial": TopicBank(
        "y12_std2_financial", "Financial Mathematics", "Mathematics Standard 2", (12,),
        "code: TBC", core=[fin_compound, fin_depreciation], stretch=[fin_phone_plans], recall=[fin_recall]),
}
