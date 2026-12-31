"""Build the Morning Warm-up Brief for every sample teacher and write previews.

    python3 preview.py                      # default sample date 17/02/2027
    python3 preview.py --date 03/02/2027    # any date, DD/MM/YYYY or YYYY-MM-DD
    python3 -m preview --lead 15

Writes to ./out/:
    <teacher>.html        the email (light; dark via prefers-color-scheme)
    <teacher>.dark.html   same email with dark mode forced, for previewing
    <teacher>.txt         plain-text alternative
    send-plan.json        "would send at" plan for the date + a three-week lookahead
    data.js               data for the gallery (works from file://, no fetch)
    index.html            the gallery: open this one

Nothing is sent and nothing is scheduled.
"""
from __future__ import annotations

import argparse
import json
import shutil
from dataclasses import replace
from datetime import date, datetime, timedelta
from pathlib import Path

from morning_warmup.brief import build_brief
from morning_warmup.generator import _pick_retrieval_topic
from morning_warmup.llm_contract import build_prompt
from morning_warmup.math_text import paragraphs
from morning_warmup.models import SLOT_LABELS
from morning_warmup.render_email import render_html, render_text
from morning_warmup.resources import load_catalogue
from morning_warmup.sample_data import SCHOOL_NAME, engagement_history, teachers
from morning_warmup.school_calendar import nsw_eastern_2027
from morning_warmup.send_time import InferenceConfig, first_checks_by_day, plan_send, robust_centre

HERE = Path(__file__).resolve().parent
DEFAULT_DATE = date(2027, 2, 17)
RANGE = (date(2027, 2, 1), date(2027, 2, 19))


def parse_date(s: str) -> date:
    for fmt in ("%d/%m/%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            pass
    raise argparse.ArgumentTypeError(f"can't read date {s!r}; use DD/MM/YYYY")


def history_points(events, day: date, cfg: InferenceConfig, basis: str) -> list[dict]:
    per_day = first_checks_by_day(events, cfg)
    if basis == "weekday-history":
        pool_days = [d for d in per_day if d.weekday() == day.weekday()]
    elif basis == "all-weekdays":
        pool_days = [d for d in per_day if d.weekday() < 5]
    else:
        pool_days = []
    kept = set()
    if len(pool_days) >= 1:
        _, _, kept_vals = robust_centre([per_day[d] for d in pool_days], cfg)
        kept = {d for d in pool_days if per_day[d] in kept_vals}
    pts = []
    for d in sorted(per_day):
        pts.append({
            "date": d.strftime("%d/%m/%Y"), "weekday": d.strftime("%a"),
            "minutes": round(per_day[d], 1),
            "in_pool": d in pool_days, "kept": d in kept,
        })
    return pts


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--date", type=parse_date, default=DEFAULT_DATE)
    ap.add_argument("--lead", type=int, default=10, help="minutes before usual first check (default 10)")
    ap.add_argument("--out", type=Path, default=HERE / "out")
    args = ap.parse_args(argv)

    cfg = InferenceConfig(lead_minutes=args.lead)
    cal = nsw_eastern_2027()
    hist = engagement_history()
    catalogue = load_catalogue()
    out: Path = args.out
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("t-*"):
        old.unlink()

    plan, gallery = [], []
    for t in teachers():
        t = replace(t, lead_minutes=args.lead)
        brief = build_brief(t, args.date, hist[t.id], cal, catalogue=catalogue, cfg=cfg)
        d = brief.decision
        entry = d.to_json() | {"teacher": t.display_name, "email": t.email}
        files = {}
        if d.status == "send":
            (out / f"{t.id}.html").write_text(render_html(brief, school_name=SCHOOL_NAME), encoding="utf-8")
            (out / f"{t.id}.dark.html").write_text(render_html(brief, force_dark=True, school_name=SCHOOL_NAME), encoding="utf-8")
            (out / f"{t.id}.txt").write_text(render_text(brief), encoding="utf-8")
            files = {"html": f"{t.id}.html", "dark": f"{t.id}.dark.html", "txt": f"{t.id}.txt"}
            entry["subject"] = brief.subject_line
            entry["classes"] = [cb.teaching_class.name for cb in brief.classes]
        plan.append(entry)

        warmups, prompt_example = [], None
        for cb in brief.classes:
            tc = cb.teaching_class
            warmups.append({
                "class": tc.name, "course": tc.course, "topic": tc.current_topic_label,
                "period": cb.meeting.period, "start": cb.meeting.start.strftime("%H:%M"),
                "resource": None if not cb.resource else {
                    "title": cb.resource.title, "kind": cb.resource.kind, "url": cb.resource.url,
                    "status": cb.resource.status, "verified": cb.resource.verified, "pitch": cb.resource.pitch},
                "questions": [{"slot": q.slot, "label": SLOT_LABELS[q.slot], "topic": q.topic_label,
                               "q": paragraphs(q.question_latex), "a": paragraphs(q.teacher_answer_latex)}
                              for q in cb.warmups.questions],
            })
            if prompt_example is None:
                retrieval = _pick_retrieval_topic(tc, args.date)
                req = build_prompt(
                    tc, args.date,
                    current_chunks=["<chunk 1 for this topic from vector_chunks>", "<chunk 2>", "<chunk 3>"],
                    earlier_chunks=["<chunk 1 for the earlier topic>", "<chunk 2>", "<chunk 3>"],
                    retrieval_topic_key=retrieval.key,
                    hook=cb.resource.hook if cb.resource else "none on file",
                )
                prompt_example = {"class": tc.name, "user": req["user"], "schema": req["response_schema"],
                                  "system": req["system_instruction"], "model": req["model"]}

        gallery.append({
            "id": t.id, "name": t.display_name, "first_name": t.first_name, "email": t.email,
            "classes": [{"name": c.name, "course": c.course, "topic": c.current_topic_label} for c in t.classes],
            "decision": entry, "files": files,
            "history": history_points(hist[t.id], args.date, cfg, d.basis or "weekday-history"),
            "warmups": warmups, "prompt": prompt_example,
        })

    # Three-week lookahead, including development days and weekends.
    days = [RANGE[0] + timedelta(n) for n in range((RANGE[1] - RANGE[0]).days + 1)]
    lookahead = {"days": [{"iso": x.isoformat(), "label": x.strftime("%a %d/%m")} for x in days], "rows": []}
    for t in teachers():
        t = replace(t, lead_minutes=args.lead)
        cells = []
        for x in days:
            dd = plan_send(t, x, hist[t.id], cal, cfg)
            cells.append({"status": dd.status, "send_at": dd.send_at.strftime("%H:%M") if dd.send_at else None,
                          "reason": dd.reason, "capped": dd.capped_by_first_class, "basis": dd.basis})
        lookahead["rows"].append({"teacher": t.display_name, "id": t.id, "cells": cells})

    send_plan = {
        "_note": "Prototype output. Nothing is sent or scheduled. Times are Australia/Sydney.",
        "date": args.date.isoformat(), "date_display": args.date.strftime("%d/%m/%Y"),
        "timezone": "Australia/Sydney", "school": SCHOOL_NAME,
        "config": {"lead_minutes": cfg.lead_minutes, "default_first_check": cfg.default_first_check.strftime("%H:%M"),
                   "min_gap_before_first_class": cfg.min_gap_before_first_class,
                   "morning_window": [cfg.morning_window[0].strftime("%H:%M"), cfg.morning_window[1].strftime("%H:%M")],
                   "min_samples": cfg.min_samples, "earliest_send": cfg.earliest_send.strftime("%H:%M")},
        "decisions": plan,
        "lookahead": lookahead,
    }
    (out / "send-plan.json").write_text(json.dumps(send_plan, indent=2, ensure_ascii=False), encoding="utf-8")

    data = {"date": args.date.isoformat(), "date_display": args.date.strftime("%d/%m/%Y"),
            "weekday": args.date.strftime("%A"), "school": SCHOOL_NAME,
            "config": send_plan["config"], "teachers": gallery, "lookahead": lookahead}
    (out / "data.js").write_text("window.MW_DATA = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n",
                                 encoding="utf-8")
    shutil.copyfile(HERE / "gallery.html", out / "index.html")

    for e in plan:
        when = e["send_at_local"] or "—"
        print(f"{e['teacher']:<12} {e['status']:<5} {when:>5}  {e['reason']}  [{e['basis'] or '-'}, {e['confidence']}]")
    print(f"\nWrote previews to {out}/ — open {out / 'index.html'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
