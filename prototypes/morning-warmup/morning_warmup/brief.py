"""Assemble a MorningBrief: send decision + warm-ups + one resource per class."""
from __future__ import annotations

from datetime import date, datetime
from typing import Iterable, Optional

from .generator import TemplateWarmUpProvider, WarmUpProvider
from .models import ClassBrief, MorningBrief, Resource, Teacher
from .resources import load_catalogue, pick_resource
from .school_calendar import SchoolCalendar
from .send_time import InferenceConfig, plan_send


def build_brief(teacher: Teacher, day: date, events: Iterable[datetime], calendar: SchoolCalendar,
                provider: Optional[WarmUpProvider] = None, catalogue: Optional[list[Resource]] = None,
                cfg: InferenceConfig = InferenceConfig(),
                recently_used: Iterable[str] = ()) -> MorningBrief:
    """Always returns a brief; check `brief.decision.status` before rendering."""
    provider = provider or TemplateWarmUpProvider()
    catalogue = catalogue if catalogue is not None else load_catalogue()
    decision = plan_send(teacher, day, events, calendar, cfg)
    classes: list[ClassBrief] = []
    if decision.status == "send":
        for tc, meeting in teacher.classes_on(day):
            classes.append(ClassBrief(
                teaching_class=tc, meeting=meeting,
                warmups=provider.build(tc, day),
                resource=pick_resource(tc, day, catalogue, recently_used),
            ))
    return MorningBrief(teacher=teacher, day=day, decision=decision, classes=classes)
