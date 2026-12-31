"""Fictional sample data. No real people, schools or addresses.

Three teachers at "Sample High School" with deliberately different email
habits, and six weeks of Term 4 2026 "first opened email" history stored the
way a tracking log would store it: UTC timestamps.
"""
from __future__ import annotations

import random
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from .models import ClassMeeting, Teacher, TeachingClass

SYDNEY = ZoneInfo("Australia/Sydney")
SCHOOL_NAME = "Sample High School"

# Sample bell times (Mon–Fri identical for simplicity; see README open questions re Week A/B).
BELLS = {
    "P1": (time(8, 45), time(9, 40)),
    "P2": (time(9, 40), time(10, 35)),
    "P3": (time(10, 55), time(11, 50)),
    "P4": (time(11, 50), time(12, 45)),
    "P5": (time(13, 25), time(14, 20)),
    "P6": (time(14, 20), time(15, 15)),
}
MON, TUE, WED, THU, FRI = range(5)


def _m(weekday: int, period: str) -> ClassMeeting:
    s, e = BELLS[period]
    return ClassMeeting(weekday, period, s, e)


def teachers() -> list[Teacher]:
    bennett = Teacher(
        id="t-bennett", title="Ms", first_name="Aroha", last_name="Bennett",
        email="a.bennett@example.com",
        classes=[
            TeachingClass("c-8m2", "8M2", 8, "Year 8 Mathematics", "Mathematics",
                          "pythagoras", "Pythagoras' theorem",
                          ["fractions_percentages", "linear_equations"],
                          [_m(MON, "P1"), _m(WED, "P1"), _m(THU, "P3"), _m(FRI, "P2")]),
            TeachingClass("c-9m1", "9M1", 9, "Year 9 Mathematics", "Mathematics",
                          "trig_ratios", "Right-angled trigonometry",
                          ["pythagoras", "linear_equations"],
                          [_m(MON, "P3"), _m(TUE, "P1"), _m(WED, "P4"), _m(FRI, "P5")]),
            TeachingClass("c-12ms2", "12MS2", 12, "Year 12 Mathematics Standard 2", "Mathematics Standard 2",
                          "y12_std2_financial", "Financial Mathematics — investments and depreciation",
                          ["fractions_percentages", "linear_equations"],
                          [_m(TUE, "P3"), _m(WED, "P5"), _m(THU, "P1"), _m(FRI, "P1")]),
        ],
    )
    # Part-time: no classes on Thursdays, so no brief that day.
    reyes = Teacher(
        id="t-reyes", title="Mr", first_name="Tomás", last_name="Reyes",
        email="t.reyes@example.com",
        classes=[
            TeachingClass("c-7m3", "7M3", 7, "Year 7 Mathematics", "Mathematics",
                          "fractions_percentages", "Fractions, decimals and percentages",
                          [],   # first unit of high school: no earlier topic on record
                          [_m(MON, "P2"), _m(TUE, "P5"), _m(WED, "P1"), _m(FRI, "P3")]),
            TeachingClass("c-8m5", "8M5", 8, "Year 8 Mathematics", "Mathematics",
                          "linear_equations", "Linear equations",
                          ["fractions_percentages"],
                          [_m(MON, "P1"), _m(TUE, "P2"), _m(WED, "P3"), _m(FRI, "P1")]),
            TeachingClass("c-11mav", "11MAV", 11, "Year 11 Mathematics Advanced", "Mathematics Advanced",
                          "y11_adv_functions", "Functions — notation, domain and range",
                          ["linear_equations", "trig_ratios"],
                          [_m(MON, "P3"), _m(TUE, "P1"), _m(WED, "P5"), _m(FRI, "P4")]),
        ],
    )
    okafor = Teacher(
        id="t-okafor", title="Ms", first_name="Hana", last_name="Okafor",
        email="h.okafor@example.com",
        classes=[
            TeachingClass("c-10m1", "10M1", 10, "Year 10 Mathematics", "Mathematics",
                          "trig_ratios", "Trigonometry — finding sides and angles",
                          ["pythagoras"],
                          [_m(MON, "P1"), _m(WED, "P2"), _m(THU, "P2"), _m(FRI, "P1")]),
            TeachingClass("c-9m3", "9M3", 9, "Year 9 Mathematics", "Mathematics",
                          "pythagoras", "Pythagoras' theorem",
                          ["linear_equations", "fractions_percentages"],
                          [_m(TUE, "P2"), _m(WED, "P3"), _m(FRI, "P5")]),
            TeachingClass("c-12ms2b", "12MS2B", 12, "Year 12 Mathematics Standard 2", "Mathematics Standard 2",
                          "y12_std2_financial", "Financial Mathematics — investments and depreciation",
                          ["fractions_percentages"],
                          [_m(MON, "P4"), _m(WED, "P6"), _m(THU, "P1")]),
            TeachingClass("c-11mav2", "11MAV2", 11, "Year 11 Mathematics Advanced", "Mathematics Advanced",
                          "y11_adv_functions", "Functions — notation, domain and range",
                          ["linear_equations"],
                          [_m(TUE, "P4"), _m(THU, "P5"), _m(FRI, "P3")]),
        ],
    )
    return [bennett, reyes, okafor]


def _local_to_utc(d: date, minutes: float) -> datetime:
    local = datetime.combine(d, time(0), tzinfo=SYDNEY) + timedelta(minutes=minutes)
    return local.astimezone(timezone.utc)


def _history_days() -> list[date]:
    start = date(2026, 11, 2)   # Monday, Term 4 2026 (sample history window)
    return [start + timedelta(n) for n in range(40) if (start + timedelta(n)).weekday() < 5]


def engagement_history() -> dict[str, list[datetime]]:
    """UTC timestamps of every 'opened an email' event, per teacher."""
    out: dict[str, list[datetime]] = {}

    # Early bird: like clockwork just after 6, a bit later on Fridays.
    rng = random.Random("bennett")
    ev = []
    for d in _history_days():
        base = 6 * 60 + 5 + (25 if d.weekday() == FRI else 0)
        ev.append(_local_to_utc(d, base + rng.gauss(0, 6)))
        ev.append(_local_to_utc(d, base + 70 + rng.gauss(0, 15)))     # second check at school
        if rng.random() < 0.3:
            ev.append(_local_to_utc(d, 20 * 60 + rng.uniform(0, 90)))  # evening, ignored
    out["t-bennett"] = ev

    # Just-before-first-period: opens on arrival, ~08:25; Wednesdays later (car-pool day).
    rng = random.Random("reyes")
    ev = []
    for d in _history_days():
        base = 8 * 60 + (42 if d.weekday() == WED else 25)
        ev.append(_local_to_utc(d, base + rng.gauss(0, 4)))
        ev.append(_local_to_utc(d, 12 * 60 + 10 + rng.gauss(0, 10)))  # lunch, outside window
    out["t-reyes"] = ev

    # Inconsistent: anywhere 06:30–08:00, skips days, a couple of wild outliers, rarely on Wednesdays.
    rng = random.Random("okafor")
    ev = []
    for i, d in enumerate(_history_days()):
        if d.weekday() == WED and i not in (2,):     # only one Wednesday on record
            continue
        if rng.random() < 0.2:
            continue                                  # didn't open anything that morning
        ev.append(_local_to_utc(d, rng.uniform(6 * 60 + 30, 8 * 60)))
        if rng.random() < 0.5:
            ev.append(_local_to_utc(d, 21 * 60 + rng.uniform(0, 60)))  # late-night, ignored
    days = _history_days()
    outlier_days = {days[5], days[11]}
    ev = [e for e in ev if e.astimezone(SYDNEY).date() not in outlier_days]
    ev.append(_local_to_utc(days[5], 4 * 60 + 52))    # 04:52 insomnia open — outlier
    ev.append(_local_to_utc(days[11], 10 * 60 + 40))  # 10:40 open on a sick day — outlier
    out["t-okafor"] = ev
    return out
