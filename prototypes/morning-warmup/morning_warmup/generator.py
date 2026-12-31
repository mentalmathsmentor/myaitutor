"""Warm-up assembly: always three questions per class, in a fixed order.

1. Throwback (retrieval) — from an *earlier* topic the class has done.
2. Today's topic (current) — the unit they're in now.
3. Real-world stretch — current topic, with a real-world hook.

`WarmUpProvider` is the seam. The template provider is deterministic (seeded by
class + date + slot) so previews are stable. `LLMWarmUpProvider` is the shape
the real Gemini-backed provider will take; see llm_contract.py.
"""
from __future__ import annotations

import random
from datetime import date
from typing import Protocol

from .models import SLOT_ORDER, TeachingClass, WarmUpQuestion, WarmUpSet
from .question_bank import BANK, TopicBank

SLOT_MINUTES = {"retrieval": 2, "current": 3, "stretch": 4}


class WarmUpProvider(Protocol):
    def build(self, teaching_class: TeachingClass, day: date) -> WarmUpSet: ...


def _rng(class_id: str, day: date, slot: str) -> random.Random:
    return random.Random(f"{class_id}|{day.isoformat()}|{slot}")


def _pick_retrieval_topic(tc: TeachingClass, day: date) -> TopicBank:
    prior = [k for k in tc.prior_topic_keys if k in BANK and k != tc.current_topic_key]
    if not prior:
        # Nothing earlier on record (e.g. first unit of Year 7): fall back to a
        # recall item on the current topic so the slot is never empty.
        return BANK[tc.current_topic_key]
    # Rotate through prior topics day by day so the throwback keeps moving.
    return BANK[prior[day.toordinal() % len(prior)]]


class TemplateWarmUpProvider:
    """Deterministic generator over the built-in bank. No network."""

    def build(self, tc: TeachingClass, day: date) -> WarmUpSet:
        if tc.current_topic_key not in BANK:
            raise KeyError(f"no bank for topic {tc.current_topic_key!r}")
        current = BANK[tc.current_topic_key]
        retrieval_bank = _pick_retrieval_topic(tc, day)

        plan = {
            "retrieval": (retrieval_bank, retrieval_bank.recall or retrieval_bank.core),
            "current": (current, current.core),
            "stretch": (current, current.stretch or current.core),
        }
        questions = []
        for slot in SLOT_ORDER:
            bank, templates = plan[slot]
            rng = _rng(tc.id, day, slot)
            template = rng.choice(templates)
            q, a = template(rng)
            questions.append(WarmUpQuestion(
                slot=slot, topic_key=bank.key, topic_label=bank.label,
                question_latex=q, teacher_answer_latex=a,
                minutes=SLOT_MINUTES[slot], id=f"{tc.id}-{day.isoformat()}-{slot}",
            ))
        return WarmUpSet(class_id=tc.id, day=day, questions=questions, source="template")


class LLMWarmUpProvider:
    """Placeholder for the Gemini-backed provider.

    Production flow (see llm_contract.py and README "Path to production"):
      1. retrieve 3 chunks via the locked retrieval contract (subject + topic, cosine, LIMIT 3)
      2. format the existing `warmup` intent template with those chunks
      3. call Gemini Flash with WARMUP_RESPONSE_SCHEMA as the response schema
      4. parse with llm_contract.parse_exoskeleton_warmup(...) -> WarmUpSet
    """

    def __init__(self, retriever=None, client=None):
        self.retriever = retriever
        self.client = client

    def build(self, tc: TeachingClass, day: date) -> WarmUpSet:
        raise NotImplementedError(
            "LLMWarmUpProvider is a contract stub. Wire it to /api/chat/generate (intent='warmup') "
            "or call Gemini directly with llm_contract.build_prompt(...) and parse with "
            "llm_contract.parse_exoskeleton_warmup(...)."
        )
