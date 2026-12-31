import unittest
from datetime import date, datetime, time, timedelta, timezone

from morning_warmup.models import ClassMeeting
from morning_warmup.school_calendar import SchoolCalendar, nsw_eastern_2027
from morning_warmup.send_time import (InferenceConfig, estimate_first_check, first_checks_by_day,
                                      plan_send, robust_centre)

from helpers import local, make_class, make_teacher, weekdays_from

WED = 2
TERM4_START = date(2026, 11, 2)
OPEN_CAL = SchoolCalendar(terms=[(date(2026, 1, 1), date(2028, 12, 31))])


class FirstChecks(unittest.TestCase):
    def test_only_first_open_per_day_counts(self):
        d = date(2026, 11, 4)
        evs = [local(d, 7, 40), local(d, 6, 55), local(d, 9, 0)]
        self.assertEqual(first_checks_by_day(evs), {d: 6 * 60 + 55})

    def test_evening_and_small_hours_ignored(self):
        d = date(2026, 11, 4)
        evs = [local(d, 2, 10), local(d, 21, 30), local(d, 7, 5)]
        self.assertEqual(first_checks_by_day(evs), {d: 7 * 60 + 5})

    def test_naive_timestamps_rejected(self):
        with self.assertRaises(ValueError):
            first_checks_by_day([datetime(2026, 11, 4, 7, 0)])

    def test_utc_converted_to_sydney_wall_time(self):
        # 20:00 UTC on 4 Nov 2026 is 07:00 AEDT on 5 Nov.
        ev = datetime(2026, 11, 4, 20, 0, tzinfo=timezone.utc)
        self.assertEqual(first_checks_by_day([ev]), {date(2026, 11, 5): 420})

    def test_dst_change_doesnt_shift_the_habit(self):
        # Daylight saving ends 04/04/2027. A 07:00 local habit either side should stay 07:00.
        days = weekdays_from(date(2027, 3, 15), 6, WED)   # spans the change
        evs = [local(d, 7, 0) for d in days]
        utc_hours = {e.hour for e in evs}
        self.assertEqual(len(utc_hours), 2, "fixture should straddle the DST change in UTC")
        est = estimate_first_check(evs, WED)
        self.assertEqual(est.as_time, time(7, 0))


class RobustCentre(unittest.TestCase):
    def test_median_ignores_wild_outlier(self):
        vals = [420, 425, 418, 430, 422, 300]   # 05:00 insomnia open
        centre, dropped, kept = robust_centre(vals)
        self.assertEqual(dropped, 1)
        self.assertNotIn(300, kept)
        self.assertAlmostEqual(centre, 422)

    def test_tight_cluster_keeps_everything(self):
        centre, dropped, _ = robust_centre([480, 481, 482, 483])
        self.assertEqual(dropped, 0)
        self.assertAlmostEqual(centre, 481.5)

    def test_empty_raises(self):
        with self.assertRaises(ValueError):
            robust_centre([])


class Estimate(unittest.TestCase):
    def test_weekday_specific_history_wins(self):
        weds = weekdays_from(TERM4_START, 5, WED)
        mons = weekdays_from(TERM4_START, 5, 0)
        evs = [local(d, 8, 40) for d in weds] + [local(d, 6, 0) for d in mons]
        est = estimate_first_check(evs, WED)
        self.assertEqual(est.basis, "weekday-history")
        self.assertEqual(est.as_time, time(8, 40))

    def test_pools_weekdays_when_too_few_samples(self):
        mons = weekdays_from(TERM4_START, 4, 0)
        evs = [local(d, 6, 30) for d in mons] + [local(weekdays_from(TERM4_START, 1, WED)[0], 9, 0)]
        est = estimate_first_check(evs, WED)
        self.assertEqual(est.basis, "all-weekdays")
        self.assertEqual(est.as_time, time(6, 30))   # the lone 09:00 Wednesday is an outlier

    def test_default_when_no_history(self):
        est = estimate_first_check([], WED)
        self.assertEqual(est.basis, "default")
        self.assertEqual(est.as_time, time(7, 15))

    def test_teacher_set_time_wins(self):
        evs = [local(d, 6, 0) for d in weekdays_from(TERM4_START, 5, WED)]
        est = estimate_first_check(evs, WED, preferred=time(7, 30))
        self.assertEqual(est.basis, "teacher-set")
        self.assertEqual(est.as_time, time(7, 30))


class PlanSend(unittest.TestCase):
    day = date(2027, 2, 17)   # Wednesday, Term 1 2027

    def history(self, hh, mm):
        return [local(d, hh, mm) for d in weekdays_from(TERM4_START, 5, WED)]

    def test_sends_lead_minutes_before_habit_rounded_down(self):
        dec = plan_send(make_teacher(), self.day, self.history(7, 2), OPEN_CAL)
        self.assertEqual(dec.status, "send")
        self.assertEqual(dec.send_at.strftime("%H:%M"), "06:50")   # 07:02 - 10 = 06:52 -> 06:50
        self.assertEqual(str(dec.send_at.tzinfo), "Australia/Sydney")
        self.assertFalse(dec.capped_by_first_class)

    def test_lead_is_configurable(self):
        t = make_teacher(lead_minutes=30)
        dec = plan_send(t, self.day, self.history(7, 30), OPEN_CAL)
        self.assertEqual(dec.send_at.strftime("%H:%M"), "07:00")

    def test_never_later_than_15_min_before_first_class(self):
        dec = plan_send(make_teacher(), self.day, self.history(8, 50), OPEN_CAL)   # first class 08:45
        self.assertTrue(dec.capped_by_first_class)
        self.assertEqual(dec.send_at.strftime("%H:%M"), "08:30")

    def test_cap_uses_that_days_first_class(self):
        late = make_class(meetings=[ClassMeeting(WED, "P3", time(10, 55), time(11, 50))])
        dec = plan_send(make_teacher([late]), self.day, self.history(8, 50), OPEN_CAL)
        self.assertFalse(dec.capped_by_first_class)
        self.assertEqual(dec.first_class_start, time(10, 55))
        self.assertEqual(dec.send_at.strftime("%H:%M"), "08:40")

    def test_quiet_hours_floor(self):
        dec = plan_send(make_teacher(), self.day, self.history(4, 45), OPEN_CAL)
        self.assertEqual(dec.send_at.strftime("%H:%M"), "05:30")

    def test_teacher_set_time_is_used_as_is(self):
        t = make_teacher(preferred_send_time=time(7, 0))
        dec = plan_send(t, self.day, self.history(6, 0), OPEN_CAL)
        self.assertEqual((dec.basis, dec.send_at.strftime("%H:%M")), ("teacher-set", "07:00"))

    def test_no_brief_without_opt_in(self):
        dec = plan_send(make_teacher(opted_in=False), self.day, self.history(7, 0), OPEN_CAL)
        self.assertEqual(dec.status, "skip")

    def test_no_brief_when_no_classes_that_day(self):
        only_mon = make_class(meetings=[ClassMeeting(0, "P1", time(8, 45), time(9, 40))])
        dec = plan_send(make_teacher([only_mon]), self.day, self.history(7, 0), OPEN_CAL)
        self.assertEqual((dec.status, dec.reason), ("skip", "no classes on the timetable today"))

    def test_pure_same_inputs_same_output(self):
        h = self.history(7, 12)
        self.assertEqual(plan_send(make_teacher(), self.day, h, OPEN_CAL),
                         plan_send(make_teacher(), self.day, h, OPEN_CAL))


class Calendar(unittest.TestCase):
    cal = nsw_eastern_2027()

    def test_weekend_skipped(self):
        dec = plan_send(make_teacher(), date(2027, 2, 20), [], self.cal)   # Saturday
        self.assertEqual((dec.status, dec.reason), ("skip", "weekend"))

    def test_development_day_skipped(self):
        dec = plan_send(make_teacher(), date(2027, 2, 2), [], self.cal)   # Tue, staff only
        self.assertEqual((dec.status, dec.reason), ("skip", "school development day"))

    def test_first_student_day_sends(self):
        self.assertEqual(plan_send(make_teacher(), date(2027, 2, 3), [], self.cal).status, "send")

    def test_school_holidays_skipped(self):
        dec = plan_send(make_teacher(), date(2027, 4, 14), [], self.cal)
        self.assertEqual((dec.status, dec.reason), ("skip", "school holidays"))

    def test_easter_public_holidays_skipped(self):
        self.assertEqual(self.cal.school_day_status(date(2027, 3, 26))[1], "public holiday (Good Friday)")
        self.assertEqual(self.cal.school_day_status(date(2027, 3, 29))[1], "public holiday (Easter Monday)")

    def test_default_time_when_no_history(self):
        dec = plan_send(make_teacher(), date(2027, 2, 3), [], self.cal)
        self.assertEqual((dec.basis, dec.send_at.strftime("%H:%M")), ("default", "07:05"))


if __name__ == "__main__":
    unittest.main()
