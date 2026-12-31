# Tutor V1 — 1-1 tutor surface (interactive prototype)

The surface you'd actually run your Mental Maths Mentor sessions on: **roster → zero-typing brief → card deck with one-tap outcomes → messy brain-dump → evidence-checked review → parent report**. It runs the ruled mastery state machine for real (in JS, with tests). Everything else that an LLM would do (deck generation, extraction, command bar) is **simulated on sample data** so you can feel the loop before Arthur wires it up.

Five fictional students, all at "Sample High School": Zara (Year 8, Stage 4), Lachlan (Year 10, Stage 5), Priya and Imogen (Year 11 Advanced), Ethan (Year 12 Standard 2). 91 original questions with full worked solutions (22 / 19 / 30 / 20 per course). The demo clock is pinned to **Thu 07/01/2027**.

## How to view

- **Double-click `index.html`.** No build, no install. An internet connection is needed only for Google Fonts and KaTeX (maths rendering).
- Best on a tablet in landscape or a laptop. Session mode is full screen.
- Suggested 3-minute demo: Roster → **Priya** → *Open brief* → *Start session* → *Begin* → tap through (try **holding** ✗ for misconception chips, **M / D / U**, and typing *"give me a curveball on chain rule"* in the command bar) → *End session* → *Use sample dump* → *Extract* → review, then try *Log observed work* on a blank claim → *Commit* → *Generate parent report*.
- `tests.html` runs the state-machine and engine test suite in the browser (44 assertions). Arthur can run the same suite headless with `node run-tests.mjs`.
- Rulings ⚙ (top right) lets you flip R2 / R3 / R4 to feel each option. *Reset demo data* is in there too.

### Session shortcuts
`1` ✓ nailed · `2` ~ struggled · `3` ✗ bombed · `4` skip · `⇧2`/`⇧3` (or hold / right-click the button) → misconception chips · `Space` reveal answer · `← →` move · `M` more like this · `D` step down · `U` step up · `C` pull a challenge · `/` command bar · `Z` undo · `L` question_log drawer · `?` help.

## Files

| File | What it is |
|---|---|
| `index.html` | Shell + all styles (MAIT tokens) |
| `app.js` | UI: hash routing, rendering, events, localStorage persistence |
| `mastery.js` | **Pure** mastery state machine (canon §7 constants). Works in the browser and under Node |
| `engine.js` | Pure session engine: brief, deck builder, modifiers, command bar, simulated extraction, explicit-assertion commit, parent report, pseudonymisation shape, Tier-2 recall |
| `data.js` | Sample corpus topics, question bank, students, sessions, mastery, question_log, vault, profiles, timeline, sample dumps |
| `tests.js` | Shared suite (32 state-machine + 12 engine tests) |
| `tests.html` / `run-tests.mjs` | Browser / Node runners for the suite |

## Mocked vs real

| Real (works as production should) | Mocked |
|---|---|
| Mastery state machine: transitions, streaks, ≥2-session rule for mastered, demotion + reinforcement, retrieval intervals, ranking, negative-RAG suppression | Deck "generation": picked from the sample bank by rules (production: one batched Gemini call per section at brief time) |
| question_log writes per tap (with modifier, card id, misconception, undo) | Modifiers and command bar: nearest variant / keyword routing in the bank (production: the only mid-session generation call) |
| Explicit-assertion commit: no evidence → no write, enforced in `engine.commit` and tested | Flash-Lite extraction: deterministic keyword rules over the dump (production: dual-pass Flash-Lite with a `response_schema`) |
| Mistake Vault upserts (new vs hit), error classes, evidence refs | Tier-2 "semantic" recall: token overlap (production: pgvector cosine over memory) |
| Bounded Tier-1 profile with a char budget + 2-second idle autosave | Pseudonymisation: shows the shape (slugs in `{student_context}`). Nothing leaves the browser, so nothing is really sent |
| Parent report built only from committed rows, warm and jargon-free | Persistence: localStorage (production: Neon Postgres) |
| Traffic-light map = corpus topics LEFT JOIN topic_mastery | Topic strings are stand-ins for the corpus topic list (see Open questions) |

No network calls, no email code, no schedulers, no API keys. "Copy as Markdown" is the only export. Sending stays manual.

## How it maps onto the canon

| Screen | Canon contract | Tables / fields touched | Proposed route (not in canon yet) |
|---|---|---|---|
| **Roster** (`#/`) | §1 Tutor V1 sole user | `tutor_students` (name, course, year_level, profile.oneliner), `sessions` (next planned) | `GET /api/tutor/students` |
| **Pre-session brief** (`#/s/:id/brief`) | §7.1: mastery snapshot, due retrievals ranked by overdue, active friction, last-session delta, pre-generated deck (3 trap/retrieval warm-up + main set + challenge reserve). Zero typing; all latency here | `topic_mastery`, `mistake_vault`, `sessions` (last committed: summary + transitions), `question_log` (last session's taps), deck ref on `sessions` | `GET /api/tutor/sessions/{id}/brief`, `POST /api/tutor/sessions/{id}/deck` |
| **In-session** (`#/s/:id/session`) | §7.2: full-screen KaTeX card, answer behind a tap, ✓ ~ ✗ skip → `question_log`; long-press → misconception chip from the student's vault; More-like-this / Step-down / Step-up; one slim command bar; **no thread UI** (chat_threads not used, ruled) | `question_log` (session FK, student FK, topic, question payload ref, `outcome` enum, misconception tag, timestamp) | `POST /api/tutor/sessions/{id}/question-log`, `DELETE /api/tutor/question-log/{id}`, `POST …/modify`, `POST …/command` |
| **Post-session** (`#/s/:id/post`) | §7.3: one messy brain-dump box → extraction → proposed deltas (mastery transitions, vault entries, summary update) → tutor reviews/edits before commit. Explicit-assertion rule as UI | `sessions.dump`, `topic_mastery` (status, last_seen, last_succeeded, streak), `mistake_vault` (topic → failure_mode → error_class, evidence FK → question_log), `tutor_students.profile` (running summary), Tier-2 memory | `POST /api/tutor/sessions/{id}/dump` → proposals, `POST /api/tutor/sessions/{id}/commit` |
| **Parent report** (`#/s/:id/report`) | §7.3 "Parent report generated from committed state on demand"; §7 Markdown = export format only | reads committed rows only | `GET /api/tutor/sessions/{id}/parent-report` |
| **Syllabus map** (`#/s/:id/map`) | §7.4 corpus topic grid LEFT JOIN topic_mastery: grey unseen, red/amber/green by status. Dot-point drill-down deferred (Phase 2) | `vector_chunks` topic list (via the §4 DISTINCT query), `topic_mastery` | `GET /api/tutor/students/{id}/syllabus-map` |
| **Memory** (`#/s/:id/memory`) | §7 memory architecture: Tier 1 rolling profile (bounded, tutor-editable, injected as `{student_context}`); Tier 2 episodic timeline (structured, semantically retrievable) | `tutor_students.profile` JSONB; Tier-2 store per R4 | `GET/PATCH /api/tutor/students/{id}/profile`, `GET /api/tutor/students/{id}/memories?q=` |

**State machine, exactly as ruled** (`mastery.js`): statuses `unseen → introduced → shaky → solid → mastered`; promote on 2 consecutive ✓ at the current level; promotion into mastered needs the streak to span ≥2 sessions; one ✗ drops one level and schedules next-session reinforcement; retrieval: shaky → next session, solid → 2–3 weeks, mastered → 6 weeks; mastered is suppressed from new teaching but joins the retrieval pool once overdue (never hard-blocked). Constants plus a pure function, no SM-2, no ease factors, no scheduler, so it maps 1:1 onto the ruled "SQL view + constants".

**Explicit-assertion rule, three places.** (1) Mastery transitions are never read from the dump. They're computed by the state machine from that session's taps, and each one lists its question_log evidence. (2) A dump claim with no taps behind it ("pretty sure she's got sine rule sorted") is shown as **blank (NULL)** and can't be committed. The tutor can log *observed work* (a `question_log` row with `source = observed`), which turns it into real evidence. (3) `engine.commit` refuses any mastery or vault write without evidence from this session. Tests cover all three.

## Interpretations I had to make (please rule or confirm)

The canon fixes the constants but not these edge cases. Each is a one-line change in `mastery.js`.

1. **I1** The first logged attempt on an unseen topic moves it to `introduced`, and that same tap counts at `introduced` (so a first-ever ✓ starts the streak at 1).
2. **I2** `struggled` resets the ✓ streak but never changes level.
3. **I3** `skipped` isn't evidence: no change at all, not even last_seen.
4. **I4** The demotion floor is `introduced`. A ✗ there keeps the level but still schedules reinforcement.
5. **I5** A ✓ on a mastered topic counts as a retrieval check and resets the 6-week clock.
6. **I6** Reinforcement clears on any logged outcome on that topic in a *later* session.
7. **I7** "2–3 weeks" means due at 14 days and flagged overdue after 21.
8. Promotions below mastered can stack within one session (introduced → solid in a single great session). Only mastered needs ≥2 sessions. That's my reading of "should span ≥2 sessions".
9. Tutor override: in review you can set a different status than the computed one, but only on a topic that has evidence. It's stored with `asserted_by = 'tutor'`, and the streak resets.

## Open rulings this touches (proposed defaults)

- **R2 — Pseudonymisation → propose ON in V1.** Real names (student, first name, parent) become stable slugs (`⟦stu_xxxx⟧`) before any external call and get rehydrated for display. The Memory tab shows exactly what `{student_context}` would look like on the wire. It's cheap now and painful to retrofit, and it's minors' data. In post-session review, *What would leave the app* shows the pseudonymised dump, which is the text the extraction call would send. The local simulation itself reads the raw text, because nothing leaves the browser.
- **R3 — Vault verbatim → propose PARAPHRASE-ONLY.** Store the failure-mode label from a curated vocabulary (`FAILURE_MODES` in `data.js`, each with an error class). Discard the student's quoted words. Custom tags typed mid-session are prompted as "paraphrase, not verbatim". Flip the setting to see the verbatim path: the quote gets stored on the entry.
- **R4 — Episodic store → propose a SIBLING `memory_chunks` table** (same pgvector + `gemini-embedding-2` @ 768, scoped by `student_id`, `type`-tagged). That keeps the locked `vector_chunks` corpus pure and the §4 retrieval contract unchanged. The setting is display-only here.

Also adjacent: **R5** (photo of student work) would slot in as another evidence source next to "observed work". **R6** (senior marking criteria) would be a toggle on Stage 6 deck generation. Neither is built.

## Open questions for Darra

1. **Corpus topic strings.** The topic lists in `data.js` are my paraphrased stand-ins at roughly subtopic grain. Production should feed the map and planned-topic dropdown from `SELECT DISTINCT metadata_json->>'topic'`. Are Year 12 Advanced topics in scope for the map now? I only listed Year 11 for the two Advanced students.
2. **Device.** The canon says an M5 MacBook across the desk (pointer + keyboard). Your brief says a tablet beside the student. Both work here: 78px outcome buttons and hold-to-tag for touch, number keys for keyboard. Which is primary for dogfood?
3. **Fonts.** Identity locks Outfit + JetBrains Mono. I added Bricolage Grotesque for display and Newsreader for question prose (it sits nicely next to KaTeX's serif). Keep it, or strictly Outfit + JetBrains?
4. **Reserve vs modifiers.** Step-up currently pulls from the challenge reserve when nothing fresher exists, and removes that card from the reserve. Is that right, or should the reserve stay untouched?
5. **Parent report sending.** V1 = copy-paste into your own email. Do you want a "mark as sent" on the session so the next brief knows the parent's been updated?
6. **Struggled with a misconception.** Tagging on ~ writes a vault hit but doesn't demote. Should a ~ with a *conceptual* tag count as a soft ✗ for scheduling?

## Brief for Arthur (productionising)

Target: the React 18 / Vite / Zustand / React Router v6 / Tailwind + shadcn front end and the FastAPI + Neon backend, per canon §2. Reuse `CadenceRenderer`'s `MathMarkdown` delimiter conversion. The bank here uses `\( \)` / `\[ \]`, which that renderer already converts. Keep `mastery.js`'s logic as the single spec. Port it to Python constants + a SQL view and keep this test suite as the conformance tests.

**Acceptance criteria**

1. **Schema.** Alembic migration chained off the single current head adds `sessions`, `tutor_students` (nullable `class_id`, `profile` JSONB, no `fatigue_state`), `topic_mastery` (unique `(student_id, subject, topic)`, `status` enum, `last_seen`, `last_succeeded`, `streak`, `streak_session_ids`, `reinforce_next_session`, `reinforce_from_session`, timestamps), `question_log` (`outcome` enum `nailed|struggled|bombed|skipped`, nullable `misconception` JSONB, `modifier`, `source` enum `tap|observed`, session FK, student FK, topic, question payload ref) and `mistake_vault` (topic, failure_mode, error_class, `evidence_question_log_ids`, hits, first/last seen). No change to `vector_chunks`. No JSONB column named `metadata`.
2. **State machine parity.** A Python module with the exact constants in `mastery.js` `RULES`, plus a retrieval SQL view (`due_on`, `overdue_days`, `reinforce`). Every case in `tests.js` (state-machine block) is ported to pytest and passes. Darra rules on I1–I9 before merge.
3. **Brief route.** `GET /api/tutor/sessions/{id}/brief` returns snapshot counts over the corpus topic list (LEFT JOIN), due retrievals ranked by `overdue_days` desc, active vault entries ordered by hits, the last committed session's transitions + tap counts, and Tier 1. p95 < 300 ms on the Neon DEV branch.
4. **Deck pre-generation.** Generating at brief time produces 3 warm-up (≥1 trap from the vault when one exists, the rest ranked retrievals excluding the planned topic), a main set on the planned topic, and ≥2 challenge-reserve cards. Mastered planned topics are flagged as check-only, never refused. Questions are grounded via the §4 retrieval contract, with full worked answers (`teacher_answer_latex`) and no forced marks. The deck is stored by reference on the session. Zero generation calls happen on session start.
5. **One tap = one row.** Each outcome tap writes exactly one `question_log` row in < 100 ms perceived (optimistic UI). Re-tapping a card replaces its row. Undo deletes the last row. Keyboard 1–4 / Space / M D U C / Z / L and hold-to-tag (≥450 ms) work on touch and pointer.
6. **Mid-session generation.** Only modifiers and the command bar call the model. The command bar's free text maps to `refinements` (never to the topic filter), and the result is a card inserted after the current one. There's no conversational thread anywhere in the tutor build.
7. **Extraction.** `POST …/dump` runs dual-pass Flash-Lite with a `response_schema` matching `engine.extract`'s proposal shape. Mastery transitions are computed server-side from `question_log`, never taken from model output. Model claims without a joined tap come back with `to = null`.
8. **Commit guard.** `POST …/commit` rejects (422) any mastery or vault write whose evidence IDs don't belong to that session and student. Tests: an unverified claim never writes, and observed work makes it writable.
9. **Ownership.** Every route validates `tutor_id` through the centralised access dependency (IDOR). Tutor A gets 404 for Tutor B's students, sessions, logs and vault rows.
10. **Pseudonymisation (if R2 = on).** A middleware swaps names for slugs on every outbound model payload and rehydrates on the way back. A test asserts that no real student or parent name appears in any captured outbound request.
11. **Tier 1 / Tier 2.** The profile summary is capped at 600 chars (configurable), editable with a 2-second idle autosave, and injected as `{student_context}` (every intent template `.format()`s it). Tier-2 memories are stored per R4 with the corpus embedding model at 768 dims and are searchable by `student_id`.
12. **Parent report.** Built only from committed rows. No internal labels (mastery / retrieval / vault) appear in the text, it carries a visible "AI draft — tutor to review", and it exports as Markdown. No email sending in V1.
13. **Map.** It renders every corpus topic for the student's subject: grey unseen, red introduced, amber shaky, green solid, teal mastered, with due and vault flags. Tapping a tile shows its record and taps.
14. **Copy and locale.** Australian English, dates DD/MM/YYYY, warm and jargon-free on anything a parent sees.
