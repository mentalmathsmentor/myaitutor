"""Resource picker over the curated slot catalogue (resources.json).

Rule 7 of the prototype brief: never invent a specific video URL. A slot with a
search query becomes a YouTube *search* link; one without is "needs-link —
teacher to pick". Everything is verified=False until a human checks it.
"""
from __future__ import annotations

import json
from datetime import date
from pathlib import Path
from typing import Iterable, Optional
from urllib.parse import quote_plus

from .models import Resource, TeachingClass

CATALOGUE = Path(__file__).with_name("resources.json")
NEEDS_LINK = "needs-link — teacher to pick"


def youtube_search_url(query: str) -> str:
    return "https://www.youtube.com/results?search_query=" + quote_plus(query)


def load_catalogue(path: Path = CATALOGUE) -> list[Resource]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    out = []
    for s in raw["slots"]:
        q = s.get("search_query")
        out.append(Resource(
            id=s["id"], topic_key=s["topic_key"], kind=s["kind"], title=s["title"], hook=s["hook"],
            pitch=s["pitch"], suggested_use=s["suggested_use"], search_query=q or "",
            url=youtube_search_url(q) if q else None,
            status="search-link" if q else NEEDS_LINK,
            verified=bool(s.get("verified", False)),
            year_levels=tuple(s.get("year_levels", ())),
        ))
    return out


def pick_resource(tc: TeachingClass, day: date, catalogue: list[Resource],
                  recently_used: Iterable[str] = ()) -> Optional[Resource]:
    """Best slot for this class today.

    Preference order: on-topic AND year-appropriate > on-topic. Among those,
    prefer slots not used recently, then videos (Darra's 'I found this video'
    moment), then rotate by date so the same class doesn't see the same card
    every morning.
    """
    recent = set(recently_used)
    on_topic = [r for r in catalogue if r.topic_key == tc.current_topic_key]
    if not on_topic:
        return None
    fit = [r for r in on_topic if not r.year_levels or tc.year_level in r.year_levels] or on_topic
    fresh = [r for r in fit if r.id not in recent] or fit
    videos = sorted((r for r in fresh if r.kind == "video"), key=lambda r: r.id)
    pool = videos or sorted(fresh, key=lambda r: r.id)
    return pool[day.toordinal() % len(pool)]
