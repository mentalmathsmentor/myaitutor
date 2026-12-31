"""The contract the real model call will honour.

Design choice: the response is a plain `ExoskeletonResponse` (app/models.py),
so nothing new is needed in the generation contract. The three slots ride on
the existing optional `QuestionSetItem.id` field: "retrieval", "current",
"stretch". A `text` part is allowed for the canon's "admit gaps" rule.

The user turn = the existing `warmup` intent template (formatted with ALL its
placeholders, per canon §5) + a short morning-brief addendum. The template is
read from the backend source at runtime so this prototype can't drift from it.
"""
from __future__ import annotations

import ast
import json
from datetime import date
from pathlib import Path
from typing import Any, Optional

from .models import SLOT_ORDER, TeachingClass, WarmUpQuestion, WarmUpSet
from .question_bank import BANK

PROMPTS_PY = Path(__file__).resolve().parents[3] / "mait-mvp" / "backend" / "app" / "services" / "prompts.py"

# Used only if the backend file isn't present (e.g. this folder copied elsewhere).
_FALLBACK_WARMUP_TEMPLATE = (
    "Class: Year {year_level} | {subject} | {ability_tier}\n"
    "Syllabus anchors:\n{rag_chunks}\n\n"
    "Generate quick lesson-opening tasks grounded in the anchors above, with worked answers "
    "in 'teacher_answer_latex'."
)

MORNING_ADDENDUM = """
MORNING BRIEF FORMAT (overrides the item count above):
- Exactly ONE 'question_set' part, tier 'all', with EXACTLY 3 items, in this order:
  1. id "retrieval": a quick recall question on the EARLIER topic "{retrieval_topic}" (anchors marked [EARLIER]).
  2. id "current": one question on today's topic "{current_topic}" (anchors marked [CURRENT]).
  3. id "stretch": one real-world application of "{current_topic}". Real-world hook to lean on if the anchors allow it: {hook}.
- Each item: 'question_latex' (Markdown, $…$ for maths only, money as 'N dollars') and
  'teacher_answer_latex' with complete working, steps separated by blank lines.
- Each item must take a student 2–4 minutes. No marks.
- If the anchors do not support one of the slots, still return the other items and add a 'text' part saying which slot you could not ground and why. Never invent syllabus content.
"""

WARMUP_RESPONSE_SCHEMA: dict[str, Any] = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "title": "MorningWarmUpExoskeletonResponse",
    "type": "object",
    "required": ["parts"],
    "additionalProperties": False,
    "properties": {
        "parts": {
            "type": "array",
            "minItems": 1,
            "maxItems": 2,
            "items": {
                "type": "object",
                "required": ["type", "tier"],
                "additionalProperties": False,
                "properties": {
                    "type": {"type": "string", "enum": ["question_set", "text"]},
                    "tier": {"type": "string", "enum": ["all"]},
                    "content": {"type": "string"},
                    "questions": {
                        "type": "array",
                        "minItems": 1,
                        "maxItems": 3,
                        "items": {
                            "type": "object",
                            "required": ["id", "question_latex", "teacher_answer_latex"],
                            "additionalProperties": False,
                            "properties": {
                                "id": {"type": "string", "enum": list(SLOT_ORDER)},
                                "question_latex": {"type": "string", "minLength": 5},
                                "teacher_answer_latex": {"type": "string", "minLength": 5},
                            },
                        },
                    },
                },
            },
        }
    },
}


def load_warmup_template() -> str:
    """Read INTENT_TEMPLATES['warmup'] from the backend without importing it."""
    try:
        tree = ast.parse(PROMPTS_PY.read_text(encoding="utf-8"))
    except (OSError, SyntaxError):
        return _FALLBACK_WARMUP_TEMPLATE
    for node in ast.walk(tree):
        if isinstance(node, ast.Assign) and any(getattr(t, "id", None) == "INTENT_TEMPLATES" for t in node.targets):
            try:
                templates = ast.literal_eval(node.value)
                return templates["warmup"]
            except (ValueError, KeyError):
                break
    return _FALLBACK_WARMUP_TEMPLATE


def format_chunks(current_chunks: list[str], earlier_chunks: list[str]) -> str:
    lines = [f"[CURRENT] {c}" for c in current_chunks] + [f"[EARLIER] {c}" for c in earlier_chunks]
    return "\n".join(lines) if lines else "(no anchors retrieved)"


def build_prompt(tc: TeachingClass, day: date, current_chunks: list[str], earlier_chunks: list[str],
                 retrieval_topic_key: str, hook: str) -> dict[str, Any]:
    """The request the brief service would send to Gemini Flash.

    `system_instruction` is the backend's SYSTEM_INSTRUCTION_CORE, referenced by
    name so it's never duplicated here.
    """
    template = load_warmup_template()
    user = template.format(
        rag_chunks=format_chunks(current_chunks, earlier_chunks),
        year_level=tc.year_level, subject=tc.subject, ability_tier=tc.ability_tier,
    ) + MORNING_ADDENDUM.format(
        retrieval_topic=BANK[retrieval_topic_key].label if retrieval_topic_key in BANK else retrieval_topic_key,
        current_topic=tc.current_topic_label, hook=hook,
    )
    return {
        "model": "gemini-flash (canon §8: hardcode Gemini Flash in V1)",
        "system_instruction": "<app.services.prompts.SYSTEM_INSTRUCTION_CORE>",
        "user": user,
        "response_mime_type": "application/json",
        "response_schema": WARMUP_RESPONSE_SCHEMA,
        "meta": {"class_id": tc.id, "date": day.isoformat(), "intent": "warmup", "surface": "morning_brief"},
    }


def parse_exoskeleton_warmup(payload: str | dict, tc: TeachingClass, day: date) -> tuple[WarmUpSet, Optional[str]]:
    """Validate a model response and turn it into a WarmUpSet.

    Returns (warmups, gap_note). Raises ValueError on anything malformed, so
    the caller can fall back to the template provider instead of mailing junk.
    """
    data = json.loads(payload) if isinstance(payload, str) else payload
    if not isinstance(data, dict) or not isinstance(data.get("parts"), list):
        raise ValueError("response must be an object with a 'parts' list")
    gap_note = None
    items: dict[str, dict] = {}
    for part in data["parts"]:
        ptype = part.get("type")
        if ptype == "text":
            gap_note = part.get("content") or None
        elif ptype == "question_set":
            for q in part.get("questions") or []:
                sid = q.get("id")
                if sid not in SLOT_ORDER:
                    raise ValueError(f"unknown slot id {sid!r}")
                if sid in items:
                    raise ValueError(f"duplicate slot {sid!r}")
                if not (q.get("question_latex") or "").strip() or not (q.get("teacher_answer_latex") or "").strip():
                    raise ValueError(f"slot {sid!r} is missing a question or worked answer")
                items[sid] = q
        else:
            raise ValueError(f"unexpected part type {ptype!r}")
    missing = [s for s in SLOT_ORDER if s not in items]
    if missing:
        raise ValueError(f"missing slots: {', '.join(missing)}" + (f" (model said: {gap_note})" if gap_note else ""))
    questions = [
        WarmUpQuestion(slot=s, topic_key=tc.current_topic_key, topic_label=tc.current_topic_label,
                       question_latex=items[s]["question_latex"],
                       teacher_answer_latex=items[s]["teacher_answer_latex"],
                       id=f"{tc.id}-{day.isoformat()}-{s}")
        for s in SLOT_ORDER
    ]
    return WarmUpSet(class_id=tc.id, day=day, questions=questions, source="llm"), gap_note
