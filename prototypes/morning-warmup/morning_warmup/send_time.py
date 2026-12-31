"""Send-time inference — pure functions, no clocks, no scheduler.

Idea: find the time each teacher *usually* first checks email on a given
weekday, then land the brief a few minutes before it — but never so late that
it arrives inside the 15 minutes before their first class.

Robustness rules (all overridable via InferenceConfig):
- Only the first engagement event of each local day counts ("first check").
- Events outside the morning window (default 04:00–11:00) are ignored: a 10 pm
  marking session isn't a morning habit.
- Outliers are dropped with a median-absolute-deviation filter (floor 20 min),
  so one 05:02 insomnia open doesn't drag the average.
- Need >= min_samples days for that weekday; otherwise pool all weekdays;
  otherwise fall back to the default (07:15).
- A teacher-set preferred time always wins over inference.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from statistics import median
from typing import Iterable, Optional
from zoneinfo import ZoneInfo

from .models import SendDecision, Teacher
from .school_calendar import SchoolCalendar

SYDNEY = ZoneInfo("Australia/Sydney")


@dataclass(frozen=True)
class InferenceConfig:
    default_first_check: time = time(7, 15)
    lead_minutes: int = 10
    min_gap_before_first_class: int = 15
    morning_window: tuple[time, time] = (time(4, 0), time(11, 0))
    min_samples: int = 3
    mad_k: float = 2.5          # drop points further than k * scaled MAD from the median
    mad_floor_minutes: float = 20.0
    earliest_send: time = time(5, 30)   # quiet hours: never before this…
    round_to_minutes: int = 5           # …and round down to a tidy time


@dataclass(frozen=True)
class FirstCheckEstimate:
    minutes: Optional[float]     # minutes after local midnight, None if no data
    samples: int
    dropped_outliers: int
    spread_minutes: float        # IQR-ish spread of the kept samples
    basis: str                   # "weekday-history" | "all-weekdays" | "default" | "teacher-set"

    @property
    def as_time(self) -> Optional[time]:
        return None if self.minutes is None else _mins_to_time(self.minutes)


def _mins(t: time) -> float:
    return t.hour * 60 + t.minute + t.second / 60


def _mins_to_time(m: float) -> time:
    m = int(round(m))
    m = max(0, min(m, 23 * 60 + 59))
    return time(m // 60, m % 60)


def first_checks_by_day(events: Iterable[datetime], cfg: InferenceConfig = InferenceConfig(),
                        tz: ZoneInfo = SYDNEY) -> dict[date, float]:
    """Earliest in-window engagement per local calendar day, in minutes after midnight."""
    lo, hi = _mins(cfg.morning_window[0]), _mins(cfg.morning_window[1])
    out: dict[date, float] = {}
    for ev in events:
        if ev.tzinfo is None:
            raise ValueError("engagement timestamps must be timezone-aware")
        local = ev.astimezone(tz)
        m = _mins(local.time())
        if not (lo <= m <= hi):
            continue
        d = local.date()
        if d not in out or m < out[d]:
            out[d] = m
    return out


def robust_centre(values: list[float], cfg: InferenceConfig = InferenceConfig()) -> tuple[float, int, list[float]]:
    """Median after a MAD outlier filter. Returns (centre, dropped_count, kept)."""
    if not values:
        raise ValueError("no values")
    med = median(values)
    mad = median(abs(v - med) for v in values) * 1.4826
    threshold = max(cfg.mad_k * mad, cfg.mad_floor_minutes)
    kept = [v for v in values if abs(v - med) <= threshold]
    if not kept:                  # pathological spread: keep everything
        kept = list(values)
    return median(kept), len(values) - len(kept), kept


def _spread(kept: list[float]) -> float:
    if len(kept) < 2:
        return 0.0
    s = sorted(kept)
    q1 = s[int(0.25 * (len(s) - 1))]
    q3 = s[int(round(0.75 * (len(s) - 1)))]
    return float(q3 - q1)


def estimate_first_check(events: Iterable[datetime], weekday: int,
                         cfg: InferenceConfig = InferenceConfig(),
                         preferred: Optional[time] = None) -> FirstCheckEstimate:
    if preferred is not None:
        return FirstCheckEstimate(_mins(preferred), 0, 0, 0.0, "teacher-set")
    per_day = first_checks_by_day(events, cfg)
    same_weekday = [m for d, m in per_day.items() if d.weekday() == weekday]
    weekdays = [m for d, m in per_day.items() if d.weekday() < 5]
    for pool, basis in ((same_weekday, "weekday-history"), (weekdays, "all-weekdays")):
        if len(pool) >= cfg.min_samples:
            centre, dropped, kept = robust_centre(pool, cfg)
            return FirstCheckEstimate(centre, len(kept), dropped, _spread(kept), basis)
    return FirstCheckEstimate(_mins(cfg.default_first_check), 0, 0, 0.0, "default")


def confidence_label(est: FirstCheckEstimate) -> str:
    if est.basis == "teacher-set":
        return "set by teacher"
    if est.basis == "default":
        return "low"
    if est.basis == "weekday-history" and est.samples >= 4 and est.spread_minutes <= 20:
        return "high"
    if est.samples >= 3 and est.spread_minutes <= 45:
        return "medium"
    return "low"


def plan_send(teacher: Teacher, day: date, events: Iterable[datetime], calendar: SchoolCalendar,
              cfg: InferenceConfig = InferenceConfig()) -> SendDecision:
    """Decide whether and when this teacher's brief would go out on `day`."""
    if not teacher.opted_in:
        return SendDecision(teacher.id, day, "skip", "teacher hasn't opted in")
    is_school, why = calendar.school_day_status(day)
    if not is_school:
        return SendDecision(teacher.id, day, "skip", why)
    todays = teacher.classes_on(day)
    if not todays:
        return SendDecision(teacher.id, day, "skip", "no classes on the timetable today")

    lead = teacher.lead_minutes if teacher.lead_minutes is not None else cfg.lead_minutes
    est = estimate_first_check(list(events), day.weekday(), cfg, teacher.preferred_send_time)
    first_class = todays[0][1].start

    target = est.minutes - (0 if est.basis == "teacher-set" else lead)
    cap = _mins(first_class) - cfg.min_gap_before_first_class
    capped = target > cap
    send_m = min(target, cap)
    floor = _mins(cfg.earliest_send)
    if send_m < floor and floor <= cap:
        send_m = floor
    step = cfg.round_to_minutes
    if step > 1:
        send_m = (int(send_m) // step) * step

    send_at = datetime.combine(day, _mins_to_time(send_m), tzinfo=SYDNEY)
    return SendDecision(
        teacher_id=teacher.id, day=day, status="send",
        reason=("capped: lands 15+ min before first class" if capped else "lands just before usual first check"),
        send_at=send_at, usual_first_check=est.as_time, basis=est.basis,
        samples=est.samples, dropped_outliers=est.dropped_outliers, confidence=confidence_label(est),
        capped_by_first_class=capped, first_class_start=first_class,
    )
