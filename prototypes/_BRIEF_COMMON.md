# Shared rules for every MAIT prototype builder (read before you start)

Repo: /home/claude/myaitutor (MAIT / MyAITutor.au, an AI tutor for NSW HSC students). Branch darra/mait-prototypes is already checked out.
Write ONLY inside your own folder under /home/claude/myaitutor/prototypes/<your-folder>/. Never edit anything else in the repo.

Context to read first (skim, don't rewrite):
- /home/claude/myaitutor/MAIT_ARCHITECTURE_CANON.md (single source of truth; esp. section 7 Tutor V1 contract, section 8 guardrails)
- /home/claude/myaitutor/docs/plans/2026-09-30_myaitutor_classroom_pilot.md
- /home/claude/myaitutor/.claude/skills/frontend-design/SKILL.md (design guidance for any UI)
- /home/claude/myaitutor/mait-mvp/frontend/src/index.css (MAIT brand tokens: deep-space background, cosmic purple, neon cyan, solar, aurora)
- /home/claude/myaitutor/mait-mvp/frontend/src/syllabus_registry.json and stage_subjects.json (topic names you can reuse)

Hard rules:
1. Prototypes only. No network calls to real APIs, no email sending code (no SMTP, no Resend, no mail libraries), no schedulers/cron, no real API keys. Everything runs on sample data.
2. Do NOT install anything: no npm install, no pip install. Python = standard library only. Browser pages may load from CDNs at view time (Tailwind CDN, Google Fonts, KaTeX, React/htm via esm.sh) — that's fine. Each UI must be openable by double-clicking index.html (no build step). Prefer one self-contained index.html (plus optional data.js / app.js).
3. Do NOT run git commands that change state (no add/commit/push/checkout). The lead commits.
4. Do NOT call any mcp__hearthbot__ tools. Do not message anyone. Your final message is your report to the lead.
5. Sample data must be fictional: no real people, students, teachers, schools, or emails. Use made-up names, "Sample High School", and addresses ending in @example.com. This repo is PUBLIC.
6. Never copy NESA or IB syllabus wording verbatim. Paraphrase topics in your own words; outcome codes (e.g. MA5-PYT-C-01 style) are fine as identifiers if you are confident they exist, otherwise mark them "code: TBC".
7. Never invent a specific video/resource URL. For external resources use either a YouTube *search* URL (https://www.youtube.com/results?search_query=...) or mark status "needs-link — teacher to pick". Every AI-generated item for teachers carries a visible "AI draft — teacher to review" mark (Darra's standing rule: teacher has final say).
8. Australian English, warm, direct, peer-level copy, zero edtech jargon. Dates DD/MM/YYYY.
9. Maths should render properly (KaTeX via CDN in HTML).
10. Every folder gets a README.md with: what it is, how to view it, what is mocked vs real, how it maps onto the canon (tables/contracts/routes), open questions for Darra, and a "Brief for Arthur" section (Arthur is Darra's engineer who does all terminal work) with numbered acceptance criteria for productionising it.
11. Quality bar: this is for Darra to review and get excited about. Make it genuinely good, polished and interactive, not a wireframe. Test what you build (e.g. run Python tests with the standard library; sanity-check the HTML/JS for syntax errors with `node --check` on extracted JS if node exists).

Your final report (under 250 words): files created, what works, what's mocked, anything you couldn't do.
