# Morning Warm-up Brief (prototype)

**One email per teacher, every school morning, timed to when they actually open their inbox.** For each class on today's timetable: three warm-up questions (a throwback to an earlier topic, one on today's topic, one real-world stretch), full worked answers under an "Answers for you" divider, one resource worth showing the room (e.g. *"for your Year 8 class, I found this video on how tradies use 3-4-5 to check a right angle"*), and a one-tap **Use these / Swap one / Skip today** row.

Every email carries: **"AI draft — teacher to review. Nothing goes to students until you say so."**

## How to view it

Double-click **`out/index.html`**. It's a gallery for the sample date **Wednesday 17/02/2027** (week 3 of Term 1, so the throwbacks have something to throw back to):

- Pick a teacher (early bird, just-before-the-bell, all over the shop).
- **When it lands:** a dot plot of their past first-email-checks per weekday, the inferred "usual" time, the send time, and the 15-minute no-go zone before their first class. Hollow orange rings are mornings ignored as one-offs.
- **The email itself:** Light / Dark / Plain-text, Desktop / Phone.
- **Under the hood:** the same warm-ups rendered with KaTeX (the in-app format), the exact prompt the real system would send Gemini, and the JSON response schema.
- **Three-week lookahead:** would-send times from 01/02 to 19/02/2027, showing development days, weekends, a part-timer's day off, and a ⏱ where the send got pulled earlier for an 08:45 class.

The individual emails are in `out/` too (`t-bennett.html`, `.dark.html`, `.txt`), plus `send-plan.json`. Fonts and KaTeX load from a CDN, so the gallery wants an internet connection; the emails render fine offline (they fall back to system fonts).

## What's real vs mocked

| Piece | Status |
|---|---|
| Send-time inference (median of first checks per weekday, outlier filter, fallback to pooled weekdays then 07:15, lead time, 15-min-before-first-class cap, 05:30 quiet-hours floor, DST-safe via `zoneinfo`) | **Real**, pure functions, unit-tested |
| School calendar: NSW Eastern division 2027 term dates + development days (from education.nsw.gov.au, fetched 31/12/2026), Easter computed, King's Birthday | **Real data, sample use**. Non-government schools set their own terms |
| Warm-up generator | **Template bank** of original questions with worked answers for 6 topics (Stage 4 FDP, linear equations, Pythagoras, right-angled trig, Y11 Advanced functions, Y12 Standard 2 financial maths). Deterministic per class+date |
| LLM generator | **Contract only**: prompt builder, JSON schema, response parser (all tested). `LLMWarmUpProvider` raises `NotImplementedError` |
| Resources | **Slots, not links.** YouTube *search* URLs or "needs-link — teacher to pick". All `verified: false`, shown as "Not checked yet" in the email |
| Email HTML + plain text | **Real templates**, table layout, dark-mode overrides, everything escaped. Buttons go to `#` |
| Teachers, classes, timetable, email history | **Fictional** (Sample High School, @example.com) |
| Sending, scheduling, tracking | **Not built.** No mail code, no cron, no network |

## How it maps onto the canon

- **Teacher → `tutors`.** New per-teacher settings needed (opt-in, preferred time, lead minutes, timezone, paused-until). Proposed as a small `morning_brief_settings` table keyed by `tutor_id`. *Schema change, needs your ruling.*
- **TeachingClass → `tutor_classes`.** `name`, `year_level`, `subject`, `ability_tier` already exist. Current topic, earlier topics and the timetable fit in `profile_metadata` JSONB, so no DDL there. Topic keys must become **corpus topic strings** (the atomic unit per canon §7), not this prototype's `pythagoras` style keys.
- **WarmUpSet → a plain `ExoskeletonResponse`.** One `question_set` part, tier `all`, three `QuestionSetItem`s whose existing optional `id` is `retrieval` / `current` / `stretch`. A `text` part is allowed to admit gaps (canon §5 grounding rule). The generation contract stays the same. Teacher-facing, so full worked answers and no forced marks.
- **Grounding → the locked retrieval contract (§4), run twice:** today's topic (`[CURRENT]` anchors) and the earlier topic (`[EARLIER]` anchors), each `subject = :subject AND topic = :topic`, cosine, LIMIT 3. No `year_level` filter.
- **Prompt → the existing `warmup` intent template**, read at runtime from `app/services/prompts.py` (so it can't drift) and formatted with all four placeholders, plus a short morning-brief addendum that pins it to exactly 3 items in slot order. `SYSTEM_INSTRUCTION_CORE` is used as-is.
- **"Use these" → save the set as a `documents` row** (`tutor_id`, `class_id`) and open it in the teacher workspace. **"Swap one" → the Tutor V1 "More-like-this" modifier** on one slot. **"Skip today" → mark the day skipped.**
- **Mastery:** the class version uses the class's earlier topics for throwbacks. For 1-on-1 tutoring, the same three-slot shape *is* the §7.1 pre-session "3-question trap/retrieval warmup", and the throwback should come from overdue `topic_mastery` rows (never hard-blocking `mastered`).
- **Privacy:** class-level only. No student names or work ever reach the model; teacher names aren't sent either (only year, subject, topic, chunks).

## Path to production

1. **Opt-in per teacher.** Off by default. Turning it on asks one question: *"What time should this land?"* (default 07:15). Pause-for-a-week and turn-off links in every email.
2. **The timing signal, honestly.** The prototype learns from "email opened" timestamps, but **open-pixel tracking is unreliable and needs consent**:
   - Apple Mail Privacy Protection pre-fetches images, logging fake "opens" at odd hours.
   - Gmail proxies and caches images, so later opens go unseen.
   - Many school and department mail systems block remote images outright.
   - A tracking pixel collects personal information about when someone reads their mail. Under the Privacy Act that needs a clear notice and consent, and plenty of school ICT policies won't allow it.

   **Proposed instead:** the teacher sets their time, and we learn quietly from **link clicks** (Use these / Swap / Skip, plus the resource link). Those are deliberate actions, already needed for the feature, and privacy-light. When clicks cluster well away from the set time, the email suggests: *"Looks like you usually get to these around 06:05. Move it earlier?"* Nothing shifts without a tap. The inference code works unchanged on click timestamps (the input is just a list of timezone-aware datetimes).
3. **Syllabus grounding through the existing generator.** `/api/chat/generate` already handles intent `warmup`, but it requires a `thread_id` and retrieves one topic only. Recommended: pull the route's body into an internal service function (`generate_parts(class, intent, topic, refinements, extra_chunks)`) that both the route and the morning job call, so the brief can pass the earlier-topic chunks too. *This is a refactor of the generator, so it needs your sign-off.* If the model's response fails the parser, fall back to the reviewed template bank rather than mailing junk.
4. **Review gates.** (a) The email is teacher-only and marked as an AI draft. (b) Nothing becomes student-visible until the teacher presses Use these, and even then it lands in their workspace, not in front of a class. (c) Resource cards stay "Not checked yet" until a teacher pins a specific clip, which then joins a school-shared, teacher-verified library. (d) Weekly sample review of generated sets (maths accuracy, stage fit, answer correctness) before widening the pilot.
5. **Sending (Arthur's call on provider).** A transactional mail provider with SPF/DKIM/DMARC, a `List-Unsubscribe` header, one email per teacher per day (idempotent on `tutor_id + date`), and generation finished at least 30 minutes before the planned send.

## Open questions for Darra

1. **Teacher-set time first, learning from clicks second**, or do you still want open-tracking in the pilot (with consent)?
2. Do we need **Week A/B (fortnightly) timetables**? Most NSW high schools run one. The model supports one weekly cycle today.
3. **Where does "current topic" come from?** Teacher picks it per class (simplest), or read from their teaching programme / scope and sequence?
4. **Daily email, or a Sunday-night weekly pack** plus a short daily nudge?
5. Prompts are "authored by Claude; agents don't rewrite pedagogy". OK to ship the **morning addendum** on top of `warmup`, or do you want a dedicated `morning_warmup` template?
6. **IB:** the canon says no IB in the UI until it's in the corpus. Same topic-keyed design extends to MYP/DP once it lands. Want IB Maths AA/AI topic slots drafted now (hidden) so it's ready?
7. Year 7s in their first unit have no high-school "earlier topic". Use a Stage 3 recall question, or the current-topic recall the prototype falls back to?
8. Should **"Open on the board"** (a projector view of the three questions, reusing Tutor V1 cards) be in the email?

## Files

```
morning_warmup/
  models.py            Teacher, TeachingClass, ClassMeeting, WarmUpQuestion, WarmUpSet, Resource, SendDecision, MorningBrief
  send_time.py         first-check inference + "would send at" plan (pure)
  school_calendar.py   term dates, development days, public holidays
  question_bank.py     original templated questions + worked answers
  generator.py         TemplateWarmUpProvider, LLMWarmUpProvider stub
  llm_contract.py      prompt builder, response JSON schema, response parser
  resources.json/.py   resource slot catalogue + picker
  math_text.py         LaTeX subset → email-safe Unicode / plain text
  render_email.py      HTML email + plain-text alternative
  brief.py             assembles a MorningBrief
  sample_data.py       fictional teachers, timetable, six weeks of history
preview.py             builds out/ for a date
gallery.html           gallery source (copied to out/index.html)
tests/                 56 unittest tests
out/                   generated previews (committed so Darra can open them)
```

## Brief for Arthur

**Goal:** turn this into an opt-in daily teacher email inside MAIT, grounded in the corpus, without touching `vector_chunks` or the locked contracts.

Local checks (standard library only, from this folder): `python3 -m unittest discover tests` and `python3 preview.py --date 17/02/2027`.

**Acceptance criteria**

1. Teachers opt in from settings. Default is off. Settings store opt-in, preferred time (default 07:15), lead minutes (default 10), timezone (default `Australia/Sydney`) and paused-until. Schema goes through a reviewed Alembic migration off the single head, after Darra rules on the table.
2. Class timetable, current topic and earlier topics live in `tutor_classes.profile_metadata`. Topics are validated against `SELECT DISTINCT metadata_json->>'topic' … WHERE subject = :subject` (the corpus dropdown), never free text.
3. `send_time.plan_send` is ported unchanged in behaviour, and its existing tests pass against the port. A teacher-set time always wins. Sends never land inside the 15 minutes before that day's first class or before 05:30, and never on weekends, development days, public holidays or school holidays from the school's own calendar.
4. Learned timing uses **click** events (Use these / Swap / Skip / resource link) stored with `timestamptz`. No open-tracking pixel ships without Darra's explicit ruling and a consent notice. The system *suggests* a time change and never shifts the time silently.
5. Generation runs through a shared service used by `/api/chat/generate` (intent `warmup`): two retrievals under the locked contract (current + earlier topic, LIMIT 3 each, no `year_level` filter), the backend's `warmup` template with all placeholders formatted, plus the morning addendum, with Gemini Flash returning `WARMUP_RESPONSE_SCHEMA`.
6. Every model response goes through `parse_exoskeleton_warmup`. On any failure the class gets a reviewed template set and the failure is logged. Missing anchors appear as the model's `text` gap note, never as invented content.
7. The email renders from `render_email.py` (or a faithful port): every dynamic string HTML-escaped, the footer review mark present, answers under "Answers for you", resource links limited to YouTube search URLs or verified library items, and the plain-text alternative always sent alongside.
8. Email action links are signed, expiring, single-purpose tokens bound to `tutor_id + brief_id + class_id`. Each resolves through the centralised ownership dependency, with no IDOR. "Use these" writes a `documents` row and opens the workspace. "Swap one" regenerates one slot. "Skip today" records a skip. No link makes anything student-visible.
9. Exactly one brief per teacher per school day (idempotency key `tutor_id + date`), generated at least 30 minutes before the planned send. A `morning_briefs` log records planned time, actual send, decision basis and outcome.
10. No student data enters prompts. Teacher names aren't sent to the model. Logs never contain email bodies or access codes.
11. Sending uses a transactional provider with SPF/DKIM/DMARC and a `List-Unsubscribe` header. A staging run to @example.com inboxes is checked in Apple Mail (light and dark), Gmail web and app, and Outlook desktop and web before any real teacher is enabled.
12. Pilot gate: Darra and one teacher review a week of generated sets for maths accuracy and stage fit before the pilot widens.
