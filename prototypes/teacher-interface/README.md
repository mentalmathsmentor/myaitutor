# Teacher interface — prototype

A clickable prototype of the MAIT **classroom teacher** surface: one NSW maths teacher ("Ms Rivera", Sample High School) running five classes (7MAT2, 8MAT1, 9MAT3, 11 Advanced, 12 Standard 2). It's built for a staffroom laptop at 7 am, so it's calm. The aim is to get a teacher through the morning in five minutes. It isn't a chat window and it doesn't show analytics.

It follows `docs/plans/2026-09-30_myaitutor_classroom_pilot.md`:
- The home screen is built around **Continue preparing / Create worksheet / My resources**.
- Student and teacher copies are rendered by separate code paths. A student copy is built **without** answers (they aren't in the page at all, not just hidden). A live check shows "✓ Student copy: 0 answers".
- Every saved version is kept exactly as it was. Revising creates v(n+1).
- Notes and class briefs are class-level only. A heuristic warns when text looks like a name, an email address or a phone number.
- Exam-simulation mode is visible but locked until there's a verified, dated exam blueprint.
- Every generated item carries **"AI draft — teacher to review"**. Once a warm-up is approved it changes to "Reviewed by you".

## How to view

Double-click `index.html`. No build or server is needed. Fonts and KaTeX load from CDNs. Offline, the page still works, but the maths shows as raw TeX.

Keyboard: `1`–`5` switch views. In projector mode: `←`/`→` move between questions, `A` reveals the answer, `G` shows all three, `T` starts a 3-minute timer, `Esc` exits.

## Views (hash routes)

| Route | What it does |
|---|---|
| `#/today` | **Morning brief.** Today's sample timetable P1→P6, with recess, lunch and a free period. Each class has 3 warm-ups (retrieval / lead-in / trap) rendered in KaTeX, with answers behind a reveal. **Swap** works per question (prefers the same kind, can be undone, and resets approval). **Approve** / **Skip** (skip can be undone). Each class also gets a **real-world resource card**: a YouTube *search* URL marked "Not checked yet", plus "Mark checked" and "Another idea". **Projector mode** shows big type with answers hidden, a timer, and an "AI draft" mark if the warm-up isn't approved. **Preview as email** shows what the brief would look like in an inbox. Now/Next chips follow the real clock. |
| `#/classes`, `#/classes/:id` | Class cards with a coverage strip. The detail page shows the current unit, upcoming lessons (each with a "Worksheet" button that prefills the wizard), a clickable **topic coverage** strip (taught / teaching now / coming up / not yet, labelled *Sample data*, and it's the teacher's plan, not student measurement), class-level notes, and saved resources for the class. There are **no per-student analytics.** |
| `#/create` | Five-step wizard: class/year/course → topic + title → count and difficulty mix (steppers + presets) → format + answer policy (separate teacher key locked on; worked solutions or final answers only) → class brief with privacy warnings. The **live request preview** can be copied or downloaded, which is the existing pilot handoff. **Draft sample worksheet** renders a paper preview with a **Student / Teacher copy toggle**, a watermark, Print (prints only the paper), and **Save to My resources** (or **Save as vN** when revising). The draft autosaves. |
| `#/resources`, `#/resources/:id?v=n` | Active/Archived and type filters, plus search. The detail page shows the **revision history** (v1, v2…, each clickable and preserved), a Student/Teacher preview of any version, **Revise → vN+1**, **Duplicate**, **Archive/Restore** (can be undone), and **Use on Today** for warm-ups. |
| `#/settings` | **Send my brief at** (the latest time it will arrive). **Learn from my habits**, explained in plain words, with a strip chart of sample open times and the learnt send time (about 10 minutes before the average open, never later than the set time). School days only. Include a video idea. **Which classes get warm-ups.** **Curriculum:** NSW (NESA) active, IB "Coming soon" (disabled, can't be picked). Reset sample data. |

Files: `index.html` (layout + CSS), `data.js` (all sample data, original questions with worked answers), `app.js` (routing, state, rendering).

## Mocked vs real

| Real (works in the browser) | Mocked |
|---|---|
| Routing, all interactions, localStorage persistence, a two-tab conflict banner (never silently overwrites), copying/downloading the request, printing, KaTeX | **Generation.** Warm-ups and worksheet "drafts" come from a hand-written bank (5 topics × 9 questions + 6 per class for warm-ups). Topics without a bank show the nearest sample and say so. |
| Student copy built without answers + a DOM check | **Email.** Nothing is sent: no SMTP, no scheduler. "Preview as email" is a picture. |
| Habit maths (average open time − 10 min) | Open-time data is 10 fixed sample times. |
| | Timetable, units, coverage, lesson dates (built from today's date), class codes |
| | Resource "videos" are YouTube **search** links only. No specific video is claimed. |

Tests run (no installs): `node --check` on `app.js` and `data.js`, plus `node tests/harness.js` (a Node `vm` harness with a stub DOM, no dependencies). It checks:
- TeX delimiters and braces balance in all 150 maths strings
- student copies contain 0 answers and teacher copies contain all of them, across 234 config combinations, and both carry the AI-draft mark
- the prompt asks for a separate key and no marks
- the privacy heuristic
- every view and every resource version renders, with balanced HTML tags
- the timetable order is right and answers are hidden by default
- the habit send-time maths

There's no headless browser on this host, so nothing has been checked visually. Darra should eyeball it.

## How it maps onto the canon / repo

| Prototype piece | Existing (docs/REPO_STATE.md) | New / needed |
|---|---|---|
| Class list | `GET /api/classes` → `tutor_classes` (name, `year_level`, `subject`, `ability_tier`, `profile_metadata` JSONB) | `GET /api/classes/{id}`. Store unit, timetable slots and coverage, either in `profile_metadata` for now or in a `class_plan` table. |
| Topic lists | `GET /api/topics?subject=` (corpus subject strings: `Stage 4 Mathematics`, `Stage 5 Mathematics`, `Mathematics Standard 2`, `Mathematics Advanced`), `GET /worksheet-topics` | Map the teacher's unit → corpus topic string (`wsTopic` in `data.js` stands in for this). |
| Warm-up generation | `POST /questions/generate`, `POST /questions/regenerate` (= Swap), `POST /api/chat/generate` (grounded, `ExoskeletonResponse` parts) | `GET /api/teacher/brief?date=`, `POST /api/teacher/brief/{class_id}/{approve\|skip\|swap}`. A warm-up = canon §7's "3-question trap/retrieval warmup", applied per class. |
| Morning email | `misc.py` already uses Resend for feedback (`RESEND_API_KEY`) | A daily send job per teacher plus a habit-learning open event. **Needs Darra's ruling:** canon says no scheduler service (that's about mastery), but a daily send needs *some* job. |
| Worksheet wizard + request | `components/worksheet/PromptHandoff.jsx`, `Step1YearLevel.jsx`, `Step2Topics.jsx`; `POST /generate-worksheet` (legacy); `POST /canvas/generate` | Shared worksheet-request contract (pilot step 4); `answer_policy`, `solutions`, `format` fields. |
| Student/teacher export | `POST /canvas/compile` (`pdflatex --no-shell-escape`) | `copy=student\|teacher`. The server builds the student copy by **excluding** answer-typed `document_elements`, never by hiding them. |
| My resources | `GET /canvas/documents`, `GET /canvas/documents/{id}`, `DELETE …`; `documents.tutor_id/class_id` | **Whole-document versions** (v1, v2 snapshots). `document_revisions` are element-level AI proposals, which is a different thing. Also archive (new column), duplicate (new endpoint), and per-version notes. |
| Settings | — | `teacher_settings` (brief time, learn flag, school-days-only, per-class warm-ups, framework). |
| Class notes | — | Aggregate-only notes per class (pilot step 2: "anonymous trial notes"). |

## Open questions for Darra

1. **The canon parks the classroom surface** (§1: Tutor V1 is the sole V1 user; classroom is Phase 2). Is this a Phase 2 design target, or do you want to pull it forward for the pilot?
2. **IB "coming soon".** Canon §8 says never offer IB in the UI while it's absent from the corpus. I've shown it as disabled and impossible to pick, as the brief asked. Are you happy for it to be visible at all, or should it stay hidden until it's ingested?
3. **Fonts.** The canon locks Outfit + JetBrains Mono. I kept both and added **Instrument Serif** for display headings only, to give it a calm, editorial staffroom feel. Keep it or drop it?
4. **Emailed answers.** The mock email shows questions but not answers ("only inside MAIT"). Should answers go in the email for teachers who'll never open the app?
5. **"Learn from my habits"** needs an open signal. An in-app open is clean. An email tracking pixel is creepier and often blocked. Which one?
6. **Which "today".** Should the brief follow a real school timetable import (e.g. from the school's timetabling export) or a manual weekly grid?
7. **Swap with no alternatives left.** Should Swap call generation live (latency at 7 am), or pre-generate 2 spares per slot overnight? Canon §7's "all generation latency lives in the brief" suggests pre-generating spares.

## Brief for Arthur

Goal: productionise the teacher surface behind the pilot's account-safety gate (pilot step 3) without letting student and teacher copies mix.

Acceptance criteria:
1. The React Router routes `/teach/today`, `/teach/classes/:id`, `/teach/create`, `/teach/resources/:id`, `/teach/settings` mirror this prototype. Tailwind utilities only, brand tokens from `index.css` (the prototype's CSS variables map 1:1 to `--background`, `--primary`, `--accent`, `--mait-solar`, `--mait-aurora`). No inline styles.
2. Every `/api/teacher/*`, `/api/classes/*` and `/canvas/*` route resolves the teacher from a verified session via the central access dependency. Teacher A gets 404/403 on Teacher B's classes, briefs, resources and versions (synthetic-account test with an isolated DB).
3. Brief generation is grounded in retrieved chunks (canon §4/§5) and returns exactly 3 questions per class, tagged retrieval / lead-in / trap, with worked answers stored separately. It's pre-generated with ≥2 spares per slot so Swap is instant.
4. Approve / Skip / Swap persist per teacher per class per date, and they're idempotent. Swapping an approved warm-up drops it back to "needs review".
5. Resource suggestions are stored as `{title, why, use, search_query, status}` with `status ∈ {unchecked, checked}`. Nothing stores or shows a specific video URL until the teacher pastes or checks one.
6. The student export is built from question elements only. An automated test asserts **zero** answer elements or answer text in every student PDF/HTML for a fixed config matrix (port `tests/harness.js`'s 234-combo check). The teacher export carries a "TEACHER COPY" banner on every page.
7. Every AI-generated artifact and export shows "AI draft — teacher to review" until the teacher approves it. Approval is recorded with a timestamp.
8. Resources support save → reopen → revise (new immutable version) → duplicate → archive/restore. Older versions render byte-identically after reload. A two-tab edit surfaces a conflict instead of a silent overwrite.
9. The class brief and class notes reject or flag names, emails and phone numbers before save. No student identifiers go to any external API (respects R2).
10. The morning email job sends at `min(set_time, learnt_time)` on school days only. `learnt_time` uses in-app open times only (pending ruling Q5), and the feature has an off switch. This needs a dry-run mode and a separate release review before any real send.
11. The curriculum selector shows only frameworks present in the corpus as selectable (pending ruling Q2).
12. The Lighthouse accessibility score is ≥ 95. Every action is keyboard-reachable. Projector mode works on a 1080p board with answers hidden by default.
