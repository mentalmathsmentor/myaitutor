# IB coverage — proposal + crosswalk prototype

**What it is:** a researched proposal for MAIT to cover the International Baccalaureate (DP maths AA/AI at SL/HL, plus MYP maths) alongside NSW HSC. It includes a framework-agnostic curriculum schema that both NESA and IB fit, sample data in that schema, a draft HSC ↔ IB topic crosswalk, a validator, and an interactive crosswalk explorer.

This is a proposal only. The canon still says IB is Phase 2+ and stays out of the live UI until it's in the corpus. Nothing in the app changes.

> Developed independently from and not endorsed by the International Baccalaureate Organization.

## How to view

- **Explorer:** double-click `index.html`. It works from `file://` because the data is inlined, and it needs internet only for fonts and KaTeX.
  - **Crosswalk tab:** pick a NESA course on the left and an IB course and level on the right.
    - Lines show matches: cyan = strong, dashed violet = partial, dotted = related.
    - Dashed cards are gaps.
    - Click any card for codes, the corpus join key and match notes.
    - Try *Advanced + Extension 1 (combined view)* against *AA HL*.
  - **Coverage matrix tab:** every NESA course against every IB course and level. Tap a cell to jump to that pairing.
  - **What IB changes for MAIT tab:** exploration coach, Paper 1 vs GDC papers, 1–7 grading, the Year 8 Pythagoras hook, licensing.
- **Write-up:** `IB_COVERAGE.md` has the market numbers with sources, course summaries, full crosswalk tables, the schema ↔ canon mapping, risks and the phased plan.

## Mocked vs real

| Real (researched or verified) | Mocked / illustrative |
|---|---|
| IB 2029 topic/subtopic structure, hours, papers, IA criteria (IB subject briefs); 2021 AA hours | MYP units: the MYP has no numbered syllabus, so units are MAIT's illustrative breakdown (`illustrative: true`, `code: TBC`) |
| Market numbers (IB bulletins, ibo.org Australia page) | Crosswalk strengths: MAIT's own judgement, marked **AI draft — teacher to review**, `reviewed_by: null` |
| NESA outcome codes, read from the repo's local syllabus `.docx` files | NESA assessment weights (not modelled) |
| NESA `corpus_topic` join keys, checked against `corpus/syllabus.json` (96/96 match) | MYP year levels 7–10 (school-dependent) |
| IB and NESA copyright terms (quoted in the write-up) | — |

There are no network calls, no APIs, no email, no schedulers and no installs. Topic titles are paraphrased; official codes are used only as identifiers.

## How it maps onto the canon

- `course.corpus_subject` = `vector_chunks.subject`. Must be one of the five canon §3 strings when `in_corpus` is true.
- `node.corpus_topic` = `vector_chunks.metadata_json->>'topic'`. This is the exact string the topic dropdown (`GET /api/topics?subject=`) and `/api/chat/generate` already filter on.
- `in_corpus: false` forces `ui_visible: false`, which enforces canon §8 ("never offer … IB in the UI while absent from the corpus"). Extension 1 and all IB courses are `false`.
- **No change to `vector_chunks`, which is locked.** The recommended future shape is sibling tables `curriculum_nodes` and `crosswalk_links`, with IB chunks kept out of the NESA corpus unless Darra rules otherwise (IB_COVERAGE.md §4.1).
- **Tutor V1 (canon §7) contract unchanged.** It proposes a future `node_ref` on `topic_mastery` so mastery keys survive renames and work across frameworks.

## Open questions for Darra

1. **Licensing first?** IB's IP rules ban using IB copyrighted material as a query or training data for generative AI without written permission, and commercial use needs a licence. Do you want to approach IB about a licence before any IB content work, or build IB purely on MAIT-written content keyed to IB codes?
2. **NESA too.** NESA's schools' licence excludes tutoring companies, and MAIT's corpus embeds syllabus text. Worth an email to NESA's Copyright Officer? Flagged only, not actioned.
3. **First IB course.** Is AA SL the first target? It's the biggest overlap with Advanced, and the largest entry numbers after AI SL. Or MYP, for the Year 8 warm-up angle?
4. **Which edition.** Build to the 2029 guides only (first teaching August 2027), or also support students on the 2021 guide through 2028?
5. **Crosswalk reviewer.** Should the AI lead teacher (or another IB-experienced teacher) review the `strong` links before they drive content reuse?
6. **Dual-pathway pitch.** Some schools run HSC and IB side by side. Is that the go-to-market wedge?

## Brief for Arthur

**Goal:** make the curriculum layer framework-agnostic so IB can be added later without touching the locked corpus. Ship the crosswalk as reviewable data. No IB in any user-facing UI.

**Acceptance criteria**

1. `curriculum-framework.schema.json` is adopted as the contract, versioned, at `0.1.0` or later. The NESA and IB sample files validate. The validator (or an equivalent) runs in CI with `--corpus corpus/syllabus.json` and `--html`, and runs the `--selftest` suite.
2. A loader builds the NESA framework file from `corpus/syllabus.json` plus the outcome codes. Its course and topic lists equal today's `SELECT DISTINCT subject / metadata_json->>'topic'` output exactly: no diff on any of the five subject strings, and non-content topics (Common Grade Scale etc.) stay excluded.
3. New tables `curriculum_nodes` and `crosswalk_links` are created via a single Alembic migration chained off the current head. The migration does not touch `vector_chunks`, and the canon's single-head rule is respected.
4. Nothing reads `ui_visible: false` courses into any student, tutor or teacher UI. A test asserts that IB and Extension 1 are absent from the topic dropdown and subject pickers.
5. Every crosswalk link stores `generated_by`, `reviewed_by` and `reviewed_on`. Unreviewed links show the "AI draft — teacher to review" mark wherever they appear. Only `strong` and reviewed links may drive content reuse.
6. Generated questions carry a `technology` field (`none` / `required` / `allowed`). A Paper 1-style request never returns a calculator-dependent item. A unit test covers this.
7. No IB guide text, past paper or markscheme is stored, embedded or sent to a model anywhere in the stack until a written IB licence is on file. A grep/CI check flags IB PDFs and `ibo.org` asset paths in `corpus/` and prompts.
8. The IB disclaimer appears on any page that mentions IB, and no product, route or domain name contains "IB".
9. `topic_mastery` gains a nullable `node_ref` (`<framework>:<node id>`), backfilled for NESA rows from the loader in criterion 2. Existing topic-string behaviour is unchanged.
10. The explorer (`index.html`) moves into the teacher/admin surface behind a feature flag. It reads `curriculum_nodes` and `crosswalk_links` instead of inline JSON, and has keyboard access and a mobile layout matching the prototype.

**How to check the prototype** (Arthur, from this folder): run `python3 validate.py --corpus ../../corpus/syllabus.json --html index.html`, then `python3 validate.py --selftest`, then `node tests/smoke_dom.js`. After editing any JSON, run `python3 embed_data.py`.

## Files

- `IB_COVERAGE.md` — the write-up
- `curriculum-framework.schema.json` — the schema
- `nesa-maths-sample.json`, `ib-maths-sample.json`, `crosswalk.json` — sample data
- `validate.py` — validator (standard library only)
- `embed_data.py` — inlines the JSON into `index.html`
- `tests/smoke_dom.js` — DOM-shim smoke test
- `index.html` — the explorer
