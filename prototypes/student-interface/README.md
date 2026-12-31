# MAIT student interface: prototype

A clickable, mobile-first prototype of what a **student** sees in MAIT: a Year 8–12 NSW maths student practising, getting tutored by Mate, and seeing their progress. Everything runs on fictional sample data. There's no backend and no AI calls.

**Sample students (fictional):** **Jordan**, Year 11 Mathematics Advanced, and **Ari**, Year 8 (Stage 4 Mathematics). Switch between them with the avatar (top right).

---

## How to view

- Double-click `index.html`. There's no build step. Fonts and KaTeX load from Google Fonts and jsDelivr when you open it. Offline, the maths falls back to raw LaTeX in code boxes and everything else still works.
- Works on a phone-width window first. On desktop (≥960px) the tab bar turns into a left rail.
- **⚙ dev** (top right) opens the prototype controls: force FRESH / WEARY / LOCKOUT, drag the tiredness score, a 10-second break timer, **Jump to tomorrow** (shows spaced practice bringing topics back), preview the support banner, switch student, reset.
- Headless test (Arthur): `node tests/run.js`. Needs no dependencies. It checks every question's answer checker and misconception detection, the "today" picker, the mastery rules, walks a full practice session for both students, the Mate guardrails and wellness states, and checks the LaTeX strings and that there are no network calls.

### 90-second demo path
1. **Home** → "Today's 10 minutes": 5 cards picked from due topics, each tagged with why it's back (Lock it in / Firm it up / Keep it fresh / Throwback). Tap a tile on the **syllabus map** to see its status, due date, thinking-level ladder and mistakes.
2. **Start**. The hint ladder is 🔒 locked. Type `5(2x+1)^4` (the classic chain-rule slip). Mate replies with a Socratic nudge aimed at that exact mistake, and it lands in the mistake vault. Open rung 1, type `10(2x+1)^4`, rate it.
3. Switch to **Ari** → today's set includes the **tradie card**: Sam the carpenter checking a deck corner with 3-4-5. Answer `5` without units and you get the "5 what? 5 pink elephants?" units nudge. After it resolves, the **On site** slider shows how a 5.1 m diagonal means the corner's off square.
4. **Mate** tab → tap "Just give me the answer to x² − 5x + 6 = 0". Mate asks for a guess first, checks it, and only then shows the checked working in a **Glass Box**.
5. **⚙ dev → WEARY**: the sky desaturates, motion slows, the set trims to 2 cards, Mate's replies get shorter and slower, and a breather banner appears. **LOCKOUT**: a kind 2-minute break screen with a breathing orb, reflection prompts, a "park a question" notepad (parked notes come back in Mate's chat afterwards), and "Reply unavailable — taking a break".
6. **Privacy** tab: typing insights are **off by default**, explained in plain words, with an off switch. Ari's version needs a parent/carer yes first.

---

## What's mocked vs real

| Thing | In this prototype | In production |
|---|---|---|
| Questions + worked solutions | 10 Year 11 Advanced (5 topics) + 8 Year 8 (4 topics), original, hand-written in `data.js` | Generated from retrieved corpus chunks (canon §4/§5), stored per session |
| Answer checking | Local string/number normaliser + per-question accepted forms (`checkAnswer` in `app.js`) | A proper CAS-style checker against `teacher_answer_latex`. Maths truth never comes from the chatty layer |
| Misconception detection | Hand-written pattern per question → Socratic reply | Mistake-Vault-informed generation + misconception chips |
| Mate's replies | Canned, topic-specific, with typing delay | LLM persona layer that wraps a `glass_box` part. Never rewrites it |
| Mastery / spaced retrieval | Canon §7 constants in JS (2 clean = promote, 1 ✗ = demote, intervals 1 / 14 / 42 days) | SQL view + constants over `topic_mastery` / `question_log` |
| Wellness | Legacy constants (WEARY ≥ 60, LOCKOUT 100, decay 2/min) in the browser | Server-side signal, design TBC (see open questions) |
| Typing insights | Counted in page memory only when switched on. Never saved, never sent | Not built. Was removed in Dec 2026 (see below) |
| Persistence | `localStorage` key `mait_student_proto_v1` | Postgres |
| Video/resource | YouTube **search** URL only, labelled "a search, not a pick" | Teacher-picked links |
| Support services | Kids Helpline / Lifeline / ReachOut details in `data.js` | Same tiered surface; numbers verified before launch |

---

## How it maps onto the canon (`MAIT_ARCHITECTURE_CANON.md`)

| Prototype feature | Canon / repo anchor |
|---|---|
| Traffic-light syllabus map | §7.4: corpus topic list LEFT JOIN `topic_mastery`. Colours: grey `unseen`, red `introduced`, amber `shaky`, green `solid`, green ★ `mastered`. Shape and colour both carry status (○ ! ~ ✓ ★), so it doesn't rely on colour alone |
| "Today's 10 minutes" picker | §7 retrieval intervals (shaky → next session; solid → 2–3 wks, using 14 days; mastered → 6 wks). Mastered topics come back as "Throwback" retrieval, never hard-blocked (Negative-RAG rule) |
| Outcome per card | `question_log.outcome` enum: `nailed` (right first go), `struggled` (right after a retry or hints), `bombed` (needed the full solution), `skipped` |
| Mastery changes | §7 state machine. Promotion needs 2 consecutive ✓; solid → mastered needs the two ✓ on **different days**; 1 ✗ drops one level |
| Self-rating ("Easy / Got there / Lost me") | Stored as **confidence only**. It never moves mastery (explicit-assertion rule, §7/§8). Outcomes come from observed work |
| Mistake vault / "Mistakes I've beaten" | `mistake_vault` triplet: topic → `failure_mode` → `error_class`, with the question as evidence. Beaten = a later first-go nail in that topic. Stores a paraphrased failure mode, not the student's raw text (R3 is still open) |
| Glass Box | Matches `ResponsePartType.glass_box` in `app/models.py`. The checked working renders in its own box; Mate's bubble wraps around it (vision doc Addendum B). The "Glass Box: what Mate can see" panel is the transparency half of the idea |
| Guess-First + Socratic ladder | Vision doc §13.1 Guess-First; canon §5: the never-give-the-answer rule applies **only** to student-facing surfaces, and this is one |
| Bloom's ladder | Legacy `BloomsLevel` enum + `services/blooms_engine.py::advance_bloom_level` (nailing a card at or above the current level moves up one rung) |
| FRESH / WEARY / LOCKOUT | Legacy `FatigueStatus` enum + `services/wellness_engine.py` thresholds/decay. WEARY behaviour mirrors legacy `gemini_client.py` (shorter replies) plus vision "orchestrated latency" (slower replies) |
| Legacy student routes | `docs/REPO_STATE.md` §2 lists `/interact` (wellness + tutoring), `/query` (chunked chat), `/context/{student_id}`, `/history/{student_id}`, `/reset/{student_id}`. This UI covers what they did: practice + Ask Mate ≈ `/interact` + `/query`; Progress ≈ `/context`. They sit on the FAISS legacy path (canon §2 says it's dead), so a production student surface should be built on the tutor-exoskeleton pgvector path, not on these |
| `/keystroke-metrics` | **REPO_STATE is out of date here.** `routers/analytics.py` no longer has the keystroke routes, `app/models.py` marks `KeystrokeMetrics` *DEPRECATED (Dec 2026): keystroke tracking removed*, and `pages/PrivacyPolicy.jsx` tells users MAIT doesn't track typing. The Privacy page here is a **proposal** for bringing it back with consent. Off by default, in-memory demo only |

### Section 8 guardrails respected
- **No Extension 1/2, Science or IB anywhere in the UI.** Darra wants IB for the bigger market. That's noted, but it needs corpus + a ruling first (canon §3 and §8). Only corpus subjects appear (Stage 4 Mathematics, Mathematics Advanced).
- Dark mode only, deep-space background, cosmic purple / neon cyan / solar accents (§2).
- Copy is Australian English, warm, peer-level, with no edtech jargon. Dates are DD/MM/YYYY.
- No textbook sources named. All questions are original.
- Mastered topics are never blocked; they come back as Throwback challenges.

### Where this deliberately departs from the canon (needs a ruling)
- **Fonts.** The canon locks Outfit + JetBrains Mono. This uses **Unbounded** (display) + **Atkinson Hyperlegible** (body, built for legibility) + JetBrains Mono, per the brief to try distinctive type. It's an easy swap back.
- **Student-facing scope.** Canon §1 has student access as **Phase 2** (tutor-mediated tethering), and `fatigue_state` was **dropped from V1** (§6). Treat this as Phase 2 design exploration.
- The prototype uses plain CSS plus a few inline style values for dynamic numbers. Production should use Tailwind utilities with no inline styles (§8).

---

## Open questions for Darra

1. **Colour mapping:** is `introduced` = red and `shaky` = amber right? (The canon says red/amber/green "by status" but doesn't pin which status gets which colour.)
2. **Outcome rule:** is "right first go = nailed, right after a retry = struggled, full solution = bombed" the rule you want for student self-practice? In the tutor deck, the tutor taps the outcome.
3. **Typing insights:** do you want them back at all after the Dec 2026 removal? If so, what's the consent age line (prototype says "Year 8 needs a parent/carer"; real line TBC), and does "share with tutor" mean weekly patterns only?
4. **Wellness for students:** is LOCKOUT ever forced, or is it always a strong suggestion? The prototype forces a 2-minute break at 100, keeps a "talk to someone" link visible, and lets a voluntary breather end early.
5. **Free-tier breaks** (vision: more frequent breaks on free): keep that idea or kill it? It risks making wellness feel like a paywall.
6. **Mistake vault wording:** "Mistakes I've beaten" + "Still on my radar". Do those land for Year 12s?
7. **R3:** store the student's wrong answer verbatim as evidence, or paraphrase only? (The prototype keeps raw guesses only inside the session.)
8. **IB / Extension:** when do they become a corpus ruling? The UI is ready to add a course chip once they're in.

---

## Brief for Arthur

**Goal:** turn this into the Phase 2 student surface inside `mait-mvp/frontend` (React 18 + Router v6 + Zustand + Tailwind/Shadcn), backed by the Tutor V1 tables. Reuse the tutor's question bank and mastery state, with no parallel student state.

**Acceptance criteria**
1. Routes `/student`, `/student/practice`, `/student/topic/:topic`, `/student/mate`, `/student/progress`, `/student/privacy` live under React Router v6. Styling is Tailwind utilities only, with no inline styles, inside the locked MAIT identity (or the font swap, if Darra rules for it).
2. The syllabus map reads the corpus topic list for the student's `subject` (`SELECT DISTINCT metadata_json->>'topic' …`) LEFT JOINed to `topic_mastery`, and renders the five statuses with colour **and** icon.
3. "Today's set" is a SQL view + constants (no scheduler, no SM-2) that applies the canon intervals and returns 3–5 items, trimmed to 2 when the wellness signal is WEARY. Mastered topics appear only as retrieval.
4. Guess-First is enforced **server-side**. The hint endpoint returns rung *n* only after a guess or a "stuck" event exists for that question, and returns rungs strictly in order.
5. Answers are checked against `teacher_answer_latex` / structured accepted forms, never by the persona model. The UI shows the checked working in a `glass_box` part, and the persona text can't change it (add a test that tampers with persona text and confirms the box is unchanged).
6. Each finished card writes one `question_log` row (`nailed`/`struggled`/`bombed`/`skipped`), derived from observed work. Self-rating is stored separately as confidence and never changes `topic_mastery`.
7. The mastery transitions match canon §7, including "solid → mastered needs two ✓ on different sessions" and "one ✗ demotes one level". Unit tests cover each transition.
8. A misconception match writes or increments a `mistake_vault` triplet with a `question_log` evidence FK. "Beaten" is set only by a later nailed outcome in that topic.
9. Ask Mate: a homework-shaped request with no prior guess gets a request for a guess, never the answer. After a guess, it's checked; after two failed tries the student can ask for the full checked working.
10. Distress language surfaces the tiered support panel (text option first, attributed, not a blocking popup). Phone numbers and URLs are re-verified against each service's official site before launch.
11. Wellness state is computed server-side from session length and intensity (no keystroke data needed). WEARY shortens and slows replies; LOCKOUT disables input with a countdown and keeps the notepad and the support link available.
12. Typing insights ship **only** after Darra rules on them and the privacy policy is updated. They're off by default, need parental consent below the agreed age, and can be deleted. Raw keystrokes never leave the device; at most, opt-in aggregates go to the tutor.
13. Pseudonymisation (R2) works: no student real name appears in any outbound model request (assert in an integration test).
14. Accessibility: WCAG AA contrast, full keyboard flow through a card, `prefers-reduced-motion` honoured plus an in-app "Calm motion" toggle, and screen-reader labels on map tiles and hint rungs.
15. Port `tests/run.js` scenarios into Vitest (checker, picker, mastery, Mate guardrails) and keep them green.

---

## Files
- `index.html`: shell, all CSS, CDN links (fonts, KaTeX)
- `data.js`: sample students, question bank with worked solutions and misconceptions, Mate's canned replies, support services, Bloom labels
- `app.js`: router, state, checker, mastery and spaced-picker logic, views, wellness, Mate chat, consent demo
- `tests/run.js`: headless smoke test (`node tests/run.js`)
