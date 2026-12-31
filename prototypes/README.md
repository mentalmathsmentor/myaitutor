# MAIT prototypes (round one, 31/12/2026)

Standalone prototypes for review. Nothing here touches `mait-mvp/`, the database, or any live route. All people, schools and classes are fictional. No email is sent, nothing is scheduled, and no AI API is called.

Open `index.html` in this folder for a launch page.

| Folder | What it is | Checks |
|---|---|---|
| `tutor-interface/` | Tutor V1 surface built to canon §6–7: roster → brief + deck → session cards with outcome taps → brain-dump → evidence-checked review → parent report. Real mastery state machine. | `node run-tests.mjs` (44 pass) |
| `morning-warmup/` | Teacher morning warm-up email: send-time inference from open habits, NSW 2027 school calendar, 3 warm-ups per class, real-world resource slot, email-safe HTML + plain text. Python stdlib. | `python3 -m unittest discover tests` (56 pass) |
| `teacher-interface/` | Classroom teacher dashboard: today's brief, projector mode, worksheet wizard with separate student/teacher copies, resources with versions, settings. | `node tests/harness.js` |
| `student-interface/` | Student app: Guess-First practice, Socratic hint ladder, Ask Mate with Glass Box, wellness states, progress, privacy. | `node tests/run.js` |
| `ib-coverage/` | IB proposal: market numbers with sources, HSC ↔ IB crosswalk, framework-agnostic curriculum schema, sample data, validator, explorer. | `python3 validate.py` |

`_BRIEF_COMMON.md` is the shared rule set the builders worked to.

## Canon conflicts to rule on (Darra)

- The canon parks the classroom-teacher surface and student access to Phase 2. The teacher and student prototypes are exploration, not a change of sprint.
- IB must not appear in the live UI until it's in the corpus. Here it's shown as "coming soon" only.
- A daily email needs a scheduled job and a teacher settings table. Neither exists yet.
- Builders added display fonts beyond the locked Outfit + JetBrains Mono.
- Licensing: IB's terms bar using IB material as AI query or training data without written permission, and NESA's schools' licence may not cover a tutoring company. See `ib-coverage/IB_COVERAGE.md` §6.
- `docs/REPO_STATE.md` still lists the keystroke routes, which were removed in Dec 2026.

Each folder's README has its own open questions and a numbered brief for Arthur.
