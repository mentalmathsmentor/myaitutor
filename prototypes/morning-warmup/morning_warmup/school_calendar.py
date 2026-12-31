"""School calendar: which days get a brief at all.

Sample data is the NSW Department of Education 2027 Eastern division term
dates as published on education.nsw.gov.au (fetched 31/12/2026; the page says
dates may change). Production should load the school's own calendar, since
non-government schools set their own terms.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, timedelta


@dataclass
class SchoolCalendar:
    terms: list[tuple[date, date]]                        # inclusive student days
    non_teaching_days: dict[date, str] = field(default_factory=dict)  # dev days, public hols inside terms

    def school_day_status(self, day: date) -> tuple[bool, str]:
        """Return (is_student_day, reason)."""
        if day.weekday() >= 5:
            return False, "weekend"
        if day in self.non_teaching_days:
            return False, self.non_teaching_days[day]
        for start, end in self.terms:
            if start <= day <= end:
                return True, "school day"
        return False, "school holidays"


def _easter_sunday(year: int) -> date:
    """Anonymous Gregorian algorithm (Meeus/Jones/Butcher)."""
    a = year % 19
    b, c = divmod(year, 100)
    d, e = divmod(b, 4)
    f = (b + 8) // 25
    g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30
    i, k = divmod(c, 4)
    l = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * l) // 451
    month, day = divmod(h + l - 7 * m + 114, 31)
    return date(year, month, day + 1)


def _days(start: date, end: date) -> list[date]:
    return [start + timedelta(n) for n in range((end - start).days + 1)]


def nsw_eastern_2027() -> SchoolCalendar:
    easter = _easter_sunday(2027)
    nt: dict[date, str] = {}
    for d in _days(date(2027, 1, 28), date(2027, 2, 2)):
        nt[d] = "school development day"
    for d in (date(2027, 4, 27), date(2027, 4, 28), date(2027, 7, 19), date(2027, 12, 20)):
        nt[d] = "school development day"
    nt[easter - timedelta(2)] = "public holiday (Good Friday)"
    nt[easter + timedelta(1)] = "public holiday (Easter Monday)"
    nt[date(2027, 6, 14)] = "public holiday (King's Birthday)"   # 2nd Monday in June
    nt[date(2027, 10, 4)] = "public holiday (Labour Day)"          # holidays anyway; kept for completeness
    return SchoolCalendar(
        terms=[
            (date(2027, 2, 3), date(2027, 4, 9)),
            (date(2027, 4, 29), date(2027, 7, 2)),
            (date(2027, 7, 20), date(2027, 9, 24)),
            (date(2027, 10, 11), date(2027, 12, 17)),
        ],
        non_teaching_days=nt,
    )
