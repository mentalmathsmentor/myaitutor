from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from morning_warmup.models import ClassMeeting, Teacher, TeachingClass

SYD = ZoneInfo("Australia/Sydney")


def local(d: date, hh: int, mm: int) -> datetime:
    """A Sydney wall-clock time, returned as a UTC-aware datetime (like a tracking log)."""
    return datetime.combine(d, time(hh, mm), tzinfo=SYD).astimezone(timezone.utc)


def weekdays_from(start: date, n_weeks: int, weekday: int) -> list[date]:
    first = start + timedelta((weekday - start.weekday()) % 7)
    return [first + timedelta(7 * k) for k in range(n_weeks)]


def make_class(cid="c1", topic="pythagoras", prior=("linear_equations",), meetings=None, name="8X1", year=8):
    meetings = meetings if meetings is not None else [ClassMeeting(d, "P1", time(8, 45), time(9, 40)) for d in range(5)]
    return TeachingClass(cid, name, year, f"Year {year} Mathematics", "Mathematics", topic,
                         "Pythagoras' theorem", list(prior), meetings)


def make_teacher(classes=None, **kw):
    return Teacher("t1", "Mx", "Sam", "Tester", "sam@example.com",
                   classes if classes is not None else [make_class()], **kw)
