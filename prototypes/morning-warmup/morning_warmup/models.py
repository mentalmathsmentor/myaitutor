"""Data model for the Morning Warm-up Brief.

Plain dataclasses so the shapes can be lifted straight into Pydantic models
(`app/models.py`) and SQLAlchemy tables (`app/db/tutor_models.py`) later.
"""
from __future__ import annotations

from dataclasses import dataclass, field, asdict
from datetime import date, datetime, time
from typing import Literal, Optional

WarmUpSlot = Literal["retrieval", "current", "stretch"]
SLOT_ORDER: tuple[WarmUpSlot, ...] = ("retrieval", "current", "stretch")
SLOT_LABELS = {
    "retrieval": "Throwback",
    "current": "Today's topic",
    "stretch": "Real-world stretch",
}


@dataclass(frozen=True)
class ClassMeeting:
    """One timetabled lesson for a class. weekday: 0 = Monday … 4 = Friday."""
    weekday: int
    period: str
    start: time
    end: time


@dataclass
class TeachingClass:
    id: str
    name: str                    # e.g. "8M2"
    year_level: int              # 7–12
    course: str                  # e.g. "Year 8 Mathematics", "Year 12 Mathematics Standard 2"
    subject: str                 # corpus subject string the retrieval filter uses
    current_topic_key: str       # key into the question bank / resource catalogue
    current_topic_label: str     # human label (corpus topic string in production)
    prior_topic_keys: list[str]  # earlier topics, eligible for retrieval warm-ups
    meetings: list[ClassMeeting] = field(default_factory=list)
    ability_tier: str = "core"   # mirrors tutor_classes.ability_tier

    def meetings_on(self, day: date) -> list[ClassMeeting]:
        return sorted((m for m in self.meetings if m.weekday == day.weekday()),
                      key=lambda m: m.start)


@dataclass
class Teacher:
    id: str
    title: str                   # "Ms", "Mr", "Mx", "Dr" …
    first_name: str
    last_name: str
    email: str
    classes: list[TeachingClass] = field(default_factory=list)
    opted_in: bool = True        # production: explicit opt-in, default False
    preferred_send_time: Optional[time] = None   # teacher-set time always wins
    lead_minutes: int = 10

    @property
    def display_name(self) -> str:
        return f"{self.title} {self.last_name}"

    def classes_on(self, day: date) -> list[tuple[TeachingClass, ClassMeeting]]:
        pairs = [(c, m) for c in self.classes for m in c.meetings_on(day)]
        return sorted(pairs, key=lambda p: p[1].start)


@dataclass
class WarmUpQuestion:
    slot: WarmUpSlot
    topic_key: str
    topic_label: str
    question_latex: str
    teacher_answer_latex: str
    minutes: int = 2
    id: str = ""


@dataclass
class WarmUpSet:
    class_id: str
    day: date
    questions: list[WarmUpQuestion]
    source: Literal["template", "llm"] = "template"
    ai_draft: bool = True        # always true until a teacher approves

    def by_slot(self, slot: WarmUpSlot) -> WarmUpQuestion:
        return next(q for q in self.questions if q.slot == slot)


@dataclass
class Resource:
    id: str
    topic_key: str
    kind: str                    # "video", "image", "activity"
    title: str
    hook: str                    # the real-world angle in a few words
    pitch: str                   # one-line, teacher-facing "why this is good"
    suggested_use: str
    search_query: str
    url: Optional[str]           # YouTube *search* URL, or None
    status: str                  # "search-link" | "needs-link — teacher to pick"
    verified: bool = False
    year_levels: tuple[int, ...] = ()


@dataclass
class ClassBrief:
    teaching_class: TeachingClass
    meeting: ClassMeeting
    warmups: WarmUpSet
    resource: Optional[Resource]


@dataclass
class SendDecision:
    teacher_id: str
    day: date
    status: Literal["send", "skip"]
    reason: str
    send_at: Optional[datetime] = None          # aware, Australia/Sydney
    usual_first_check: Optional[time] = None
    basis: str = ""                              # "weekday-history" | "all-weekdays" | "default" | "teacher-set"
    samples: int = 0
    dropped_outliers: int = 0
    confidence: str = "low"
    capped_by_first_class: bool = False
    first_class_start: Optional[time] = None

    def to_json(self) -> dict:
        d = asdict(self)
        d["day"] = self.day.isoformat()
        d["day_display"] = self.day.strftime("%d/%m/%Y")
        d["send_at"] = self.send_at.isoformat() if self.send_at else None
        d["send_at_local"] = self.send_at.strftime("%H:%M") if self.send_at else None
        d["usual_first_check"] = self.usual_first_check.strftime("%H:%M") if self.usual_first_check else None
        d["first_class_start"] = self.first_class_start.strftime("%H:%M") if self.first_class_start else None
        return d


@dataclass
class MorningBrief:
    teacher: Teacher
    day: date
    decision: SendDecision
    classes: list[ClassBrief]

    @property
    def subject_line(self) -> str:
        n = len(self.classes)
        noun = "class" if n == 1 else "classes"
        return f"Your warm-ups for {self.day.strftime('%A')} — {n} {noun}, ready to go"
