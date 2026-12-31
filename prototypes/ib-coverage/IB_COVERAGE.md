# IB coverage for MAIT — proposal + prototype

**Status:** proposal, 31/12/2026. Nothing here changes the live app. The canon still says IB Diploma is Phase 2+ and must not show in the UI until it's in the corpus (MAIT_ARCHITECTURE_CANON.md §3 and §8). Every crosswalk line in this folder is an **AI draft — teacher to review**.

> MAIT has been developed independently from and is not endorsed by the International Baccalaureate Organization. *International Baccalaureate* and *IB* are registered trademarks owned by the International Baccalaureate Organization.

---

## 1. Executive summary

**What IB adds.** A second, parallel market in the same schools MAIT already targets. In Australia, IB DP students are almost all in the November exam session, at independent schools that often run the HSC alongside it. The maths overlaps heavily: on MAIT's draft crosswalk, **Mathematics Advanced covers 17 of 18 AA SL subtopics** and **Advanced + Extension 1 together cover 20 of 22 AA HL subtopics**. The two AA HL gaps are complex numbers (an Extension 2 topic in NSW) and Maclaurin series (no HSC home). Stage 4 + 5 together hit every unit of MAIT's illustrative MYP breakdown. So most of the tutoring logic, mastery engine and question styles carry over. What changes is labels, assessment shape and grading.

**Market size (all sources in §10, read 31/12/2026):**

| Measure | Number | Source |
|---|---|---|
| IB World Schools worldwide | 6,200+ schools, 9,100+ programmes, 160+ countries, 1.95M+ students | ibo.org Facts and figures (page updated 19/08/2026) |
| IB World Schools in Australia | **198** (PYP 136 · **MYP 41** · **DP 83** · CP 8) | ibo.org "The IB in Australia" |
| DP/CP students from Australia, November 2024 session | **3,044** | IB DP final statistical bulletin, Nov 2024 |
| DP/CP students from Australia, November 2025 session | **3,016** (provisional) | IB DP provisional statistical bulletin, Nov 2025 |
| DP/CP students from Australia, May 2024 session | 280 | IB DP final statistical bulletin, May 2024 |
| Global maths entries, Nov 2025 session | AA HL 3,384 · AA SL 7,871 · AI HL 642 · AI SL 5,398 | Nov 2025 provisional bulletin |
| Global maths entries, May 2024 session | AA HL 22,635 · AA SL 40,279 · AI HL 7,871 · AI SL 41,747 | May 2024 final bulletin |
| NSW schools offering the DP | **No official count found.** A tutoring company's list (updated 11/08/2025) names 23 NSW schools | kisacademics.com (secondary source — verify against IB's school finder) |
| For scale: 2026 HSC cohort | 84,053 students in one or more HSC courses; 64,160 doing a maths course | NESA enrolment snapshot |

Read: Australian IB DP is roughly **3,000–3,300 students a year** (the bulletins count DP and CP students together, and they include course-only candidates). That's about 4% of the size of the HSC cohort. But it skews to high-fee schools, and the same MAIT core can serve both. Australian MYP is a smaller but younger pool (41 schools). Going global, AA/AI SL+HL entries run to roughly 112,000 in May 2024 and 17,000 in November 2025.

**The blocker isn't maths — it's licensing.** IB's IP rules prohibit using IB copyrighted material "as a query or as training data with any generative AI tool" without written permission. They also require a licence for any commercial use, tutoring services included. So MAIT can't ingest IB guides or past papers into `vector_chunks` the way it ingested NESA syllabus text. NESA's own copyright terms also exclude tutoring companies from the schools' licence (§6). Both need a conversation before any corpus ingest.

**Effort (rough, for Arthur to size):** Phase A is a framework adapter plus crosswalk with no UI change, about one sprint. Phase B adds AA SL as MAIT-written content keyed to IB codes, about 2–3 sprints once licensing is clear. The later phases follow from there (§8).

---

## 2. IB maths in brief (MAIT's own words)

### 2.1 Diploma Programme (DP) — Years 11–12

There are two maths subjects, each at SL or HL. SL is a complete subset of HL. SL runs about 150 teaching hours and HL about 240, with about 30 of those hours set aside for the exploration (IA) and the toolkit.

- **Analysis and approaches (AA):** the algebra- and calculus-heavy, proof-flavoured one. It's the natural home for Advanced and Extension students.
- **Applications and interpretation (AI):** modelling, statistics and technology-first. It's the natural home for Standard 2 students, plus some Advanced students.

**Two editions matter right now:**

| | Current guide | Updated guide |
|---|---|---|
| First teaching | August 2019 | **August 2027** (guide launches **February 2027**) |
| First exams | May 2021 | **May 2029** |
| AA topics (SL/HL hours) | 1 Number & algebra 19/39 · 2 Functions 21/32 · 3 Geometry & trig 25/51 · 4 Stats & prob 27/33 · 5 Calculus 28/55 · toolkit + exploration 30/30 | A Number & algebra 19/42 · B Functions 33/46 · C Geometry 16/35 · D Prob & stats 22/28 · E Calculus 30/59 · IA 30/30 |
| AI topics (SL/HL hours) | not re-verified this round | A Functions 31/45 · B Number & algebra 16/27 · C Geometry 18/45 · D Prob & stats 36/52 · E Calculus 19/41 · IA 30/30 |
| IA criteria (/20) | A Presentation 4 · B Mathematical communication 4 · C Personal engagement 3 · D Reflection 3 · E Use of mathematics 6 *(secondary source)* | A Problem specification 4 · B Abstraction 6 · C Computation 4 · D Interpretation 6 (same criteria at SL and HL) |

**What the 2029 update changes for AA:** it's a trim, not a rebuild. Nothing is added. SL loses financial applications and bivariate data. HL also loses proof by counterexample and Euler's method. Paper marks drop: SL Papers 1 and 2 go to 75 (from 80), HL Papers 1 and 2 to 100 (from 110), and HL Paper 3 to 50 (from 55). HL Paper 3 is cut to 1 hour (from 1 hour 15). The exploration stays, now framed as an inquiry cycle.

**2029 subtopics** (the sample data uses these as codes): AA has A1–A5, B1–B5, C1–C3, D1–D3 and E1–E6. HL-only: A4 complex numbers, C3 vectors, E5 differential equations, E6 Maclaurin series. AI has A1–A6, B1–B5, C1–C5, D1–D5 and E1–E5. HL-only: A6 transformations, B5 matrices, C4 vectors, C5 graph theory, E5 differential equations.

**External exams (2029 briefs):**

| Paper | AA tech | AI tech | SL time (weight) | HL time (weight) |
|---|---|---|---|---|
| Paper 1 | **none** | required | 1 h 30 (40%) | 2 h (30%) |
| Paper 2 | required | required | 1 h 30 (40%) | 2 h (30%) |
| Paper 3 (HL only) | required | required | — | 1 h (20%) |
| Exploration (IA) | — | — | 20% | 20% |

Grades are **1–7 per subject**. A full diploma totals 45 points (six subjects plus up to 3 core points). This is criterion- and boundary-based, not a band scheme like the HSC's. Global November 2024 diploma pass rate: 73.1%, mean 29.2 points.

### 2.2 Middle Years Programme (MYP) — roughly Years 7–10

- One maths subject with two pathways: **standard**, a solid grounding, and **extended**, which adds topics and depth. The extended pathway is the on-ramp to AA HL.
- Content sits in four branches: number, algebra, geometry & trigonometry, statistics & probability. The MYP **doesn't publish a numbered dot-point syllabus** the way NESA does. Schools write their own units against a framework. That's why the MYP units in `ib-maths-sample.json` are flagged `illustrative` and carry `code: TBC`.
- Assessment is **criterion-referenced**. Four equally weighted criteria, each scored on achievement levels 1–8 (0 if not met):
  - **A** Knowing and understanding
  - **B** Investigating patterns
  - **C** Communicating
  - **D** Applying mathematics in real-life contexts
- Teachers sum the levels (/32) and convert to a 1–7 grade. A commonly quoted table runs 1–5→1, 6–9→2, 10–14→3, 15–18→4, 19–23→5, 24–27→6, 28–32→7. **That table comes from a secondary source and is unverified against IB's own documents.**
- **MYP 5 eAssessment** is optional and on-screen. It's needed for MYP course results and the certificate. It has three tasks: A+C, B+C, C+D.
- Darra's Year 8 Pythagoras example lands cleanly: NESA `MA4-PYT-C-01` ↔ MYP geometry & trig. The tradie 3-4-5 check is exactly a **Criterion D** real-life task.

---

## 3. HSC ↔ IB crosswalk

Legend: ● strong (same idea, similar depth; reuse with light edits) · ◐ partial (overlap, different depth or framing; adapt) · ○ related (shared context only). "(HL)" / "(Ext)" means the match only holds at that level. These tables are generated from `crosswalk.json`. Explore them interactively in `index.html`.

**Headline coverage** (share of IB units with at least a partial match):

| NESA course(s) | AA SL | AA HL | AI SL | AI HL | MYP Std | MYP Ext |
|---|---|---|---|---|---|---|
| Advanced | **17/18** | 17/22 | 12/21 | 12/26 | — | — |
| Extension 1 | 4/18 | 12/22 | 0/21 | 2/26 | — | — |
| Advanced + Ext 1 | 18/18 | **20/22** | 12/21 | 14/26 | — | — |
| Standard 2 | 0/18 | 0/22 | **14/21** | 15/26 | — | — |
| Standard 1 | 0/18 | 0/22 | 5/21 | 5/26 | — | — |
| Stage 4 | — | — | — | — | 13/17 | 13/20 |
| Stage 5 | — | — | — | — | 14/17 | **17/20** |
| Stage 4 + 5 | — | — | — | — | **17/17** | **20/20** |

**Real gaps (MAIT would need new content):**

- IB-only:
  - AA HL A4 complex numbers (NSW teaches these in Extension 2, which isn't in the corpus)
  - AA HL E6 Maclaurin series
  - AI HL B5 matrices
  - AI's inferential statistics (D5), only loosely related to Extension 1's sampling distribution
  - AI "technology applications" (B3), whose content the brief doesn't spell out
- NESA-only:
  - Standard's wages, tax and budgeting
  - Time zones
  - Parametric equations (Extension 1)
  - Stage 5 networks (no MYP home; it shows up next in AI HL graph theory)
  - Financial maths in Advanced (AA drops financial applications in 2029)

### 3.1 Years 11–12

**Mathematics Advanced (Years 11–12)**

| NESA focus area (code) | AA match | AI match |
|---|---|---|
| Functions toolkit: algebra, graphs and variation (`MAV-11-01, MAV-11-02`) | ● B1 How functions are represented: notation, domain, inverses, composites, ◐ A5 Proof and algebraic manipulation, ◐ B2 Polynomial functions (quadratics at SL; deeper at HL) | ◐ A5 Piecewise models, ◐ A1 Representing functions and modelling with them |
| Shifting and stretching graphs (`MAV-11-03`) | ● B5 Transforming graphs and functions | ● A6 Transforming graphs and functions (HL) |
| Trig with any angle, plus radians (`MAV-11-04`) | ● C2 Trigonometry and its applications, ◐ C1 Surface area, volume, arcs and sectors | ● C3 Trigonometry and its applications |
| Trig identities and equations (`MAV-11-05`) | ◐ B4 Trig functions and their graphs | — |
| First steps in differentiation (`MAV-11-06`) | ● E1 What a derivative is: limits and gradients | ● E1 What a derivative is |
| Exponentials and logarithms (`MAV-11-07, MAV-11-08`) | ● A2 Exponent and logarithm laws, ◐ B3 Graphs with asymptotes: rational, exponential, log | ◐ B4 Exponentials |
| Sets, probability and data (`MAV-11-09, MAV-11-10`) | ● D2 Probability rules, Venn and tree diagrams, ● D1 Single-variable data and summary statistics | ● D3 Probability |
| Trig graph transformations and modelling (`MAV-12-01, MAV-12-02`) | ● B4 Trig functions and their graphs, ◐ B5 Transforming graphs and functions | ◐ A4 Trig (periodic) models, ◐ A6 Transforming graphs and functions (HL) |
| Arithmetic and geometric sequences and series (`MAV-12-03`) | ● A1 Arithmetic and geometric sequences and series | ● B2 Sequences (incl. growth and interest contexts) |
| Differentiating exp, log and trig functions (`MAV-12-04`) | ● E2 Differentiation techniques | ◐ E2 Differentiation techniques |
| Integration and the area under a curve (`MAV-12-05`) | ● E3 Integration techniques | ◐ E3 Integration techniques |
| Curve sketching, optimisation and rates (`MAV-12-06`) | ● E4 Problem solving with calculus: optimisation, kinematics, area | ● E4 Problem solving with calculus |
| Random variables and the normal distribution (`MAV-12-07`) | ● D3 Probability distributions (binomial, normal) | ● D4 Probability distributions |
| Loans and annuities (`MAV-12-08`) | — | ○ B2 Sequences (incl. growth and interest contexts) |

**Mathematics Extension 1 (Years 11–12)**

| NESA focus area (code) | AA match | AI match |
|---|---|---|
| Inverses, inequalities and parametric equations (`ME1-11-01`) | ◐ B1 How functions are represented: notation, domain, inverses, composites (HL), ○ B3 Graphs with asymptotes: rational, exponential, log (HL) | — |
| Polynomials: remainder/factor theorems, sums and products of roots (`ME1-11-02`) | ● B2 Polynomial functions (quadratics at SL; deeper at HL) (HL) | — |
| 3D trig and compound angles (`ME1-11-03`) | ◐ C2 Trigonometry and its applications, ◐ B4 Trig functions and their graphs (HL) | — |
| Permutations and combinations (`ME1-11-04`) | ● A3 Counting methods and the binomial expansion (HL) | — |
| The binomial theorem (`ME1-11-05`) | ● A3 Counting methods and the binomial expansion | — |
| Proof by induction (`ME1-12-01`) | ● A5 Proof and algebraic manipulation (HL) | — |
| Vectors and projectile motion (`ME1-12-02`) | ◐ C3 Vectors, lines and planes (HL) | ◐ C4 Vectors (HL) |
| Inverse trig functions (`ME1-12-03`) | ◐ B4 Trig functions and their graphs (HL) | — |
| Further calculus: substitution, trig squared integrals (`ME1-12-04`) | ● E3 Integration techniques (HL), ◐ E2 Differentiation techniques | — |
| Related rates, volumes and differential equations (`ME1-12-05`) | ◐ E5 Differential equations (HL), ● E4 Problem solving with calculus: optimisation, kinematics, area (HL) | ◐ E5 Differential equations (HL) |
| Binomial distribution and sampling distribution of the mean (`ME1-12-06`) | ● D3 Probability distributions (binomial, normal) | ○ D5 Inferential statistics (hypothesis tests) |

**Mathematics Standard 2 (Years 11–12)**

| NESA focus area (code) | AA match | AI match |
|---|---|---|
| Using formulas and solving equations (`MST-11-01`) | — | ◐ A1 Representing functions and modelling with them |
| Linear models and direct variation (`MST-11-02`) | — | ● C1 Straight-line (coordinate) geometry, ◐ A1 Representing functions and modelling with them |
| Wages, salaries and tax (`MST-11-03`) | — | — |
| Budgeting and buying (`MST-11-04`) | — | — |
| Measurement error, perimeter, area, volume (`MST-11-05`) | — | ● B1 Approximation, bounds and error, ● C2 Surface area, volume, arcs and sectors |
| Latitude, longitude and time zones (`MST-11-06`) | — | ○ C2 Surface area, volume, arcs and sectors |
| Networks, shortest paths, spanning trees (`MST-11-07`) | — | ● C5 Graph theory (HL) |
| Statistical investigations and summary stats (`MST-11-08`) | — | ● D1 Single-variable data |
| Linear, exponential, quadratic and reciprocal models (`MST-12-S2-01`) | — | ● A2 Polynomial models, ● A3 Models with asymptotes (exponential, reciprocal), ◐ B4 Exponentials |
| Interest, depreciation, loans, credit cards (`MST-12-S2-02`) | — | ◐ B2 Sequences (incl. growth and interest contexts) |
| Annuities (`MST-12-S2-03`) | — | ◐ B3 Using technology applications |
| Right and non-right triangle trig (`MST-12-S2-04`) | — | ● C3 Trigonometry and its applications |
| Ratios, rates and scale (`MST-12-S2-05`) | — | ○ A1 Representing functions and modelling with them |
| Network flow (`MST-12-S2-06`) | — | ◐ C5 Graph theory (HL) |
| Critical path analysis (`MST-12-S2-07`) | — | ○ C5 Graph theory (HL) |
| Bivariate data, correlation, regression (`MST-12-S2-08`) | — | ● D2 Two-variable data, correlation and regression |
| Relative frequency and multistage probability (`MST-12-S2-09`) | — | ● D3 Probability |
| The normal distribution and z-scores (`MST-12-S2-10`) | — | ● D4 Probability distributions |

**Mathematics Standard 1 (Year 12)**

| NESA focus area (code) | AA match | AI match |
|---|---|---|
| Simultaneous equations and practical graphs (`MST-12-S1-01`) | — | ◐ A1 Representing functions and modelling with them |
| Simple and compound interest (`MST-12-S1-02`) | — | ◐ B2 Sequences (incl. growth and interest contexts) |
| Depreciation, loans and credit cards (`MST-12-S1-03`) | — | ○ B3 Using technology applications |
| Pythagoras and right-angled trig (`MST-12-S1-04`) | — | ◐ C3 Trigonometry and its applications |
| Ratios and rates (`MST-12-S1-05`) | — | ○ A1 Representing functions and modelling with them |
| Scatter plots and lines of best fit (`MST-12-S1-06`) | — | ● D2 Two-variable data, correlation and regression |
| Relative frequency and probability (`MST-12-S1-07`) | — | ● D3 Probability |

### 3.2 Stage 4–5 vs MYP

**Stage 4 Mathematics (Years 7–8)**

| NESA focus area (code) | MYP match (illustrative units) |
|---|---|
| Working with integers (`MA4-INT-C-01`) | ● Integers, primes and number sets |
| Fractions, decimals and percentages (`MA4-FRC-C-01`) | ● Fractions, decimals and percentages |
| Ratios, rates and distance–time graphs (`MA4-RAT-C-01`) | ● Ratio, rate and proportion |
| Algebra basics: pronumerals, expanding, factorising (`MA4-ALG-C-01`) | ● Expressions, expanding and factorising |
| Primes, roots and index laws (`MA4-IND-C-01`) | ◐ Powers, roots and scientific notation |
| Solving one- and two-step equations (`MA4-EQU-C-01`) | ● Linear equations and inequalities |
| Plotting straight-line relationships (`MA4-LIN-C-01`) | ● Straight-line graphs and coordinate geometry |
| Perimeter and circles (`MA4-LEN-C-01`) | ● Perimeter, area, surface area and volume |
| Pythagoras' theorem (`MA4-PYT-C-01`) | ● Pythagoras and right-triangle trig |
| Area of 2D shapes and circles (`MA4-ARE-C-01`) | ● Perimeter, area, surface area and volume |
| Volume of prisms and cylinders (`MA4-VOL-C-01`) | ● Perimeter, area, surface area and volume |
| Angle rules and parallel lines (`MA4-ANG-C-01`) | ● Angles, polygons and geometric reasoning |
| Properties of triangles and quadrilaterals (`MA4-GEO-C-01`) | ● Angles, polygons and geometric reasoning |
| Types of data and graphs (`MA4-DAT-C-01`) | ● Collecting and displaying data |
| Mean, median, mode and range (`MA4-DAT-C-02`) | ● Centre and spread, box plots |
| Simple probability (`MA4-PRO-C-01`) | ● Probability, tree and Venn diagrams |

**Stage 5 Mathematics (Years 9–10)**

| NESA focus area (code) | MYP match (illustrative units) |
|---|---|
| Wages, simple interest and spending (`MA5-FIN-C-01`) | ◐ Money maths in real contexts |
| Compound interest and depreciation (`MA5-FIN-C-02`) | ◐ Money maths in real contexts |
| Algebraic fractions and expanding (`MA5-ALG-C-01`) | ● Expressions, expanding and factorising |
| Factorising and binomial products (`MA5-ALG-P-01`) | ● Expressions, expanding and factorising |
| Special products and harder algebraic fractions (`MA5-ALG-P-02`) | ◐ Quadratics and simultaneous equations |
| Index laws with variables (`MA5-IND-C-01`) | ● Powers, roots and scientific notation |
| Negative indices in algebra (`MA5-IND-P-01`) | ● Powers, roots and scientific notation |
| Surds and fractional indices (`MA5-IND-P-02`) | ◐ Powers, roots and scientific notation (Ext) |
| Linear equations up to three steps (`MA5-EQU-C-01`) | ● Linear equations and inequalities |
| Quadratics, cubics and inequalities (`MA5-EQU-P-01`) | ● Quadratics and simultaneous equations |
| Quadratic formula and simultaneous equations (`MA5-EQU-P-02`) | ● Quadratics and simultaneous equations |
| Midpoint, gradient and distance (`MA5-LIN-C-01`) | ● Straight-line graphs and coordinate geometry |
| Gradient–intercept form, parallel and perpendicular lines (`MA5-LIN-C-02`) | ● Straight-line graphs and coordinate geometry |
| Coordinate geometry and transformations (`MA5-LIN-P-01`) | ◐ Straight-line graphs and coordinate geometry, ◐ Transformations, similarity and congruence |
| Linking quadratic and exponential graphs to equations (`MA5-NLI-C-01`) | ◐ Quadratics and simultaneous equations |
| Graphing parabolas and exponentials (`MA5-NLI-C-02`) | ◐ Quadratics and simultaneous equations |
| Parabolas, hyperbolas, circles and their transformations (`MA5-NLI-P-01`) | ● Functions, logarithms and non-linear graphs (Ext) |
| Scientific notation, rounding and error (`MA5-MAG-C-01`) | ◐ Powers, roots and scientific notation |
| Right-angled trig ratios (`MA5-TRG-C-01`) | ● Pythagoras and right-triangle trig |
| Elevation, depression and bearings (`MA5-TRG-C-02`) | ● Pythagoras and right-triangle trig |
| 3D trig, sine and cosine rules (`MA5-TRG-P-01`) | ● Sine and cosine rules, circle geometry, proof (Ext) |
| Unit circle and trig equations (`MA5-TRG-P-02`) | ◐ Sine and cosine rules, circle geometry, proof (Ext) |
| Surface area of prisms and cylinders (`MA5-ARE-C-01`) | ● Perimeter, area, surface area and volume |
| Surface area of pyramids, cones and spheres (`MA5-ARE-P-01`) | ● Perimeter, area, surface area and volume |
| Volume of composite prisms and cylinders (`MA5-VOL-C-01`) | ● Perimeter, area, surface area and volume |
| Volume of pyramids, cones and spheres (`MA5-VOL-P-01`) | ● Perimeter, area, surface area and volume |
| Similar figures and scale (`MA5-GEO-C-01`) | ● Transformations, similarity and congruence |
| Congruence and similarity conditions (`MA5-GEO-P-01`) | ● Transformations, similarity and congruence |
| Geometric proof (`MA5-GEO-P-02`) | ◐ Sine and cosine rules, circle geometry, proof (Ext) |
| Standard deviation, quartiles and box plots (`MA5-DAT-C-01`) | ● Centre and spread, box plots |
| Bivariate data and scatter plots (`MA5-DAT-C-02`) | ● Scatter plots and correlation |
| Running a statistical inquiry (`MA5-DAT-P-01`) | ◐ Collecting and displaying data |
| Multistage experiments and simulation (`MA5-PRO-C-01`) | ● Probability, tree and Venn diagrams |
| Venn diagrams, two-way tables, conditional probability (`MA5-PRO-P-01`) | ● Conditional probability (Ext) |
| Direct and inverse variation (`MA5-RAT-P-01`) | ◐ Ratio, rate and proportion |
| Graphs of rates of change (`MA5-RAT-P-02`) | ○ Functions, logarithms and non-linear graphs (Ext) |
| Polynomials, factor and remainder theorems (`MA5-POL-P-01`) | ◐ Functions, logarithms and non-linear graphs (Ext) |
| Logarithm laws (`MA5-LOG-P-01`) | ● Functions, logarithms and non-linear graphs (Ext) |
| Function notation, domain, range, inequality regions (`MA5-FNC-P-01`) | ● Functions, logarithms and non-linear graphs (Ext) |
| Circle theorems and proof (`MA5-CIR-P-01`) | ● Sine and cosine rules, circle geometry, proof (Ext) |
| Networks, planar graphs and Euler trails (`MA5-NET-P-01`) | — |


---

## 4. Data model: one schema for NESA and IB

`curriculum-framework.schema.json` (JSON Schema 2020-12) describes one file per framework:

```
framework (id, authority, licence, grading_schemes[], source_editions[])
  └─ course (id, corpus_subject, in_corpus, ui_visible, levels_offered, grading_scheme, source_edition, assessment_components[])
       └─ topic   (node: id, title, title_source, corpus_topic, codes[], levels[], hours?)
            └─ subtopic (same node shape)
crosswalk.json: links[] { from: "nesa:<node>", to: "ib:<node>", strength, to_levels?, note }
```

Design choices:

- **Topic and subtopic share one node shape.** That lets a NESA focus area (topic grain) link to an IB subtopic (A1, B2…) without special cases.
- **Codes are identifiers, not content.** Each code is `{scheme, code, verified}`. NESA outcome codes (`MAV-11-03`) and IB 2029 subtopic codes (`B5`) are verified. MYP units are `TBC` with `verified: false`, and the validator refuses a verified `TBC`.
- **`levels`** is generic. It covers SL/HL, Standard/Extended, Core/Path and NESA unit values, and must sit inside the course's `levels_offered`. A crosswalk link can be scoped with `to_levels` (for example, a link only counts at HL).
- **`source_edition`** pins every course to a dated edition (IB 2021 vs 2029, NESA 2022/2024). When IB's 2029 guide lands in February 2027, MAIT adds an edition rather than mutating the old one.
- **Licence lives on the framework.** `reproduction: "paraphrase-only"` means titles are MAIT's own words. The validator caps titles at 90 characters and rejects sentence-style titles, as a guard against pasted syllabus prose.

### 4.1 How it maps onto the canon (no structural change proposed)

| Schema field | Canon / repo equivalent | Rule |
|---|---|---|
| `course.corpus_subject` | `vector_chunks.subject` (canon §3) | Must be one of the five exact strings when `in_corpus` is true; null otherwise |
| `node.corpus_topic` | `vector_chunks.metadata_json->>'topic'` (canon §3/§4) | Exact join key. Checked against `corpus/syllabus.json`: **96/96 corpus topics mapped**, none invented |
| `course.in_corpus` / `ui_visible` | Canon §8: never offer Ext 1/2, Science or IB while absent from the corpus | Validator fails if `ui_visible` is true while `in_corpus` is false |
| `node.codes[]` (scheme `nesa-outcome`) | `vector_chunks.content_code` holds MAIT's dot-point codes (e.g. `ADV-WWF.1.1`), not outcome codes | Outcome codes sit one level up; no clash |
| `node.id` (`mav.wwf`) | Not stored today | Proposed future key for `topic_mastery`, so mastery survives a topic rename and works for IB |
| `assessment_components[].technology` | Not modelled today | Needed so a Paper 1 (no-calculator) drill never gets a GDC question |
| `grading_schemes` | HSC bands assumed in copy | Report layer swaps bands ↔ 1–7; mastery stays framework-neutral |

**When IB content does go in** (Phase B, after the licensing call), two options. Both need Darra's ruling, because `vector_chunks` is locked:

1. **Recommended:** keep `vector_chunks` NESA-pure. Add sibling tables `curriculum_nodes` (this schema, flattened) and `crosswalk_links`. IB chunks go into a sibling `ib_chunks` table, or into `vector_chunks` only with a ruling. This mirrors the canon's own recommendation (R4) for episodic memory.
2. Additive `metadata_json` keys on new rows only: `framework`, `course_id`, `node_id`, `levels`, `source_edition`, `technology`. No column changes, no re-embed of NESA rows. The `subject` string would be new, e.g. `IB Mathematics AA`, and the topic dropdown query keeps working as-is.

Either way, the Tutor V1 contract (canon §7) is unchanged. `tutor_students.course/subject` takes the IB course label. `topic_mastery` keys on the topic string today and should gain `node_ref` (`ib:aa.b5`) before IB is live.

---

## 5. Where MAIT features fit IB specifically

| MAIT feature | IB twist | What to build |
|---|---|---|
| **Exploration (IA) coach** | 20% of the grade at SL and HL, about 30 hours. 2029 criteria: problem specification, abstraction, computation, interpretation (/20). Academic integrity rules bite hard | A coach that asks questions, checks a draft against each criterion and suggests a next step. It **never writes** the exploration. Per-criterion feedback cards. A student timeline (idea → plan → draft → refine). Keep the 2021 A–E rubric for current cohorts (likely through the November 2028 session) |
| **Paper-aware question generation** | AA Paper 1 is tech-free; AA Paper 2/3 and every AI paper need a GDC | `technology` flag on generated items. "Paper 1 mode" bans calculator-dependent items. "Paper 2 mode" leans on GDC-native skills (regression, solving numerically, distributions) |
| **Grades & reporting** | 1–7 per subject; MYP 1–7 from criteria A–D 0–8 | Mastery engine unchanged (topic-level traffic lights). Report layer maps evidence → predicted 1–7. For MYP, the **criterion-referenced marking** view tags each question by criterion (A/B/C/D) so teachers see a criterion profile, not just a score |
| **Morning warm-up for teachers** | The same Year 8 class might be NESA in one school and MYP in another | Dual-label warm-ups: one item, both codes (`MA4-PYT-C-01` ↔ MYP geometry & trig). Every item stays **AI draft — teacher to review** |
| **Traffic-light syllabus map** | IB subtopics are coarser than NESA focus areas | Render the grid from `curriculum_nodes`. IB uses subtopics (A1…E6) as cells, NESA uses focus areas |
| **Mistake Vault / Negative-RAG** | Unchanged | Error triplets are content-level and framework-neutral |
| **Dual-pathway schools** | Some schools run HSC and IB side by side | One tutor login, students tagged by framework. The crosswalk lets a tutor reuse a strong-match deck across both |

---

## 6. Copyright and licensing

**IB** — Rules for use of IB Intellectual Property (read 31/12/2026):
- All rights are reserved. Third parties with no IB relationship need prior written consent to reproduce IB content, commercial or not.
- Buying from the Follett IB Store is allowed "for schools, tutoring services, educational publishing companies", but reproducing a purchased publication beyond strictly personal, non-commercial use needs a written licence.
- IB's licensing page gives a fee-charging tutoring service that uses IB exam papers as an example needing a licence. It says "a charge will usually be made".
- **AI clause (section 2.K):** it is "strictly prohibited to use any IB intellectual property to train or create language models and/or artificial intelligence tools". This includes material "used as a query or as training data with any generative AI tool". The ban covers IB's public and password-protected sites unless IB gives written permission.
- IB trademarks can't go in a business, product or app name. Descriptive use is fine without implying endorsement. IB recommends a disclaimer, which is used in this folder.

**What that means for MAIT:**
1. No IB guide text and no IB past papers or markschemes in the corpus, prompts or RAG context without a written licence.
2. IB codes (A1, B5…) and MAIT's own paraphrased topic labels are the safest footing. This is the approach the sample data takes.
3. Never call a product "IB-something". "MAIT for IB Diploma students" plus the disclaimer is the descriptive pattern. Get legal sign-off before marketing.
4. Students and teachers buy past papers themselves (Follett IB Store). MAIT can coach on a paper the student has, but must not ingest it. This needs a product rule and a legal check.

**NESA** — copyright page (read 31/12/2026):
- Crown copyright, all rights reserved.
- NSW schools and registered home-schoolers get a limited licence for **non-commercial** educational use. That licence explicitly does not extend to private or home tutoring companies, professional learning providers or publishers.
- Commercial use needs NESA's written permission (Copyright Officer).
- The page doesn't mention AI.

> ⚠️ MAIT's existing corpus embeds NESA syllabus dot-point text (`corpus/syllabus.json`). Worth a check-in with NESA's Copyright Officer regardless of IB. Flagged, not actioned.

---

## 7. Risks

| Risk | Likelihood | Mitigation |
|---|---|---|
| IB licence refused or expensive, and the AI clause blocks RAG on IB text | High | Build IB on MAIT-authored content keyed to codes. Ask IB early. Budget for a licence |
| Building on the 2021 guide right before the 2029 switch | Medium | Model both editions (`source_edition`). Target the 2029 structure for new content. Keep 2021 only for students sitting exams before May 2029 |
| Crosswalk "strong" overstated, so wrong-depth questions get served | Medium | Every link is an AI draft. Teacher review fields (`reviewed_by`, `reviewed_on`). Only `strong` links auto-reuse content |
| MYP has no numbered syllabus | Certain | Treat MYP as criteria-first. Let schools import their own unit plans as nodes |
| Small Australian IB volume (~3k DP/year) doesn't pay back | Medium | IB is a global add-on: same build serves NZ/Asia schools that mostly sit November. Pitch to dual-pathway schools as a single tool |
| Trademark misuse in marketing | Low–medium | Disclaimer, descriptive use only, legal review |
| Canon drift (IB leaks into the UI early) | Low | Validator enforces `ui_visible=false` while `in_corpus=false` |

---

## 8. Phased plan

| Phase | Scope | Exit criteria |
|---|---|---|
| **A — Curriculum adapter + crosswalk** | Load `curriculum-framework` files for NESA (all five corpus courses + Ext 1) and IB (AA/AI 2029, MYP). Teacher-review workflow for crosswalk links. **No IB in the student/tutor UI** | Validator in CI. NESA nodes round-trip to the existing topic dropdown with zero diff. Darra (or the AI lead teacher) reviews the Advanced ↔ AA SL links |
| **B — AA SL content** | Licensing conversation first. Then MAIT-authored explanations and question banks per AA SL subtopic, reusing strong-match NESA items where allowed. Paper 1 / Paper 2 technology flag | Licence position documented. 18 AA SL subtopics with content. Canon amendment lets AA SL show in the UI behind a flag |
| **C — AA HL + AI SL** | HL deltas (complex numbers, vectors, DEs, Maclaurin), AI SL stats/modelling, GDC-native items | Gap list from §3 closed. AI SL coverage ≥ 90% |
| **D — Exploration coach** | IA coaching flows for both rubrics (2021 A–E, 2029 A–D) | Integrity review signed off. Coach never outputs exploration prose |
| **E — MYP** | Criteria-first marking, dual-label warm-ups, school-imported unit plans | One pilot school class (fictional in prototypes) |
| **F — 2029 cut-over** | When the guide publishes (Feb 2027): verify subtopic detail, update `ib-dp-maths-2029`, re-run crosswalk review | All `TBC` notes in AI B2/B3/D5 resolved |

---

## 9. Files in this folder

- `curriculum-framework.schema.json` — the contract.
- `nesa-maths-sample.json`:
  - Stage 4 (16 topics), Stage 5 (41), Standard 1 (7), Standard 2 (18), Advanced (14), Extension 1 (11).
  - Codes come from the repo's local NESA syllabus `.docx` files.
  - `corpus_topic` values are checked against `corpus/syllabus.json`.
- `ib-maths-sample.json` — AA and AI (2029 subtopic structure, SL/HL), plus MYP (illustrative units).
- `crosswalk.json` — 137 links plus known gaps.
- `validate.py` — standard-library validator. `--selftest` runs 14 broken-data cases and checks that each one is caught.
- `embed_data.py` — copies the JSON into `index.html`.
- `tests/smoke_dom.js` — headless smoke test of the page script.
- `index.html` — the crosswalk explorer.

---

## 10. Sources (all read 31/12/2026 unless noted)

| Claim | URL |
|---|---|
| AA 2029 update: launch Feb 2027, first teaching Aug 2027, first assessment May 2029, content removed, paper marks, IA criteria | https://ibo.org/university-admission/latest-curriculum-updates/dp-mathematics-analysis-and-approaches-updates/ |
| AI first teaching Aug/Sep 2027, first assessment May 2029 | https://ibo.org/university-admission/latest-curriculum-updates/ |
| AA 2029 subject brief: topics, subtopics, hours, papers, IA criteria, "First assessment 2029" | https://www.ibo.org/globalassets/new-structure/programmes/dp/pdfs/sb_maths_analysis_en.pdf |
| AI 2029 subject brief: topics, subtopics, hours, papers (all tech-required), IA criteria | https://www.ibo.org/globalassets/new-structure/programmes/dp/pdfs/sb_maths_application_en.pdf |
| AA guide, first assessment 2021: topic hours; "All rights reserved" | https://www.ibo.org/globalassets/new-structure/university-admission/pdfs/dp-mathematics-analysis-and-approaches-guide-en.pdf |
| 2019 curriculum review: first teaching 2019, first assessment 2021, SL subset of HL | https://www.ibo.org/contentassets/21ac74be1dd648a081792fc5e7ff67ef/dp-mathematics-curriculum-review-en.pdf |
| 2021-guide IA criteria marks A 4, B 4, C 3, D 3, E 6 (secondary source) | https://www.clastify.com/blog/math-aa-ia-criteria |
| MYP brief: four criteria, eight achievement levels, standard vs extended, eAssessment tasks | https://www.ibo.org/globalassets/new-structure/brochures-and-infographics/pdfs/myp-brief-mathematics-en.pdf |
| MYP /32 → 1–7 conversion table (secondary, unverified) | https://www.revisiondojo.com/blog/myp-extended-mathematics-criteria |
| Australia: 198 IB World Schools; PYP 136, MYP 41, DP 83, CP 8 | https://ibo.org/about-the-ib/the-ib-by-country-and-territory/a/australia/ |
| Global: 6,200+ schools, 9,100+ programmes, 160+ countries, 1.95M+ students | https://ibo.org/about-the-ib/facts-and-figures/ |
| Nov 2024: 21,806 students, 1,427 schools; Australia 3,044; maths entries; pass rate 73.1%, mean 29.2 | https://www.ibo.org/globalassets/new-structure/about-the-ib/pdfs/dp-final-statistical-bulletin-november-2024_en.pdf |
| Nov 2025 (provisional): 23,006 students; Australia 3,016; maths entries | https://ibo.org/globalassets/new-structure/about-the-ib/pdfs/dp-provisional-statistical-bulletin-november-2025_en.pdf |
| May 2024: 192,866 students, 3,323 schools; Australia 280; maths entries | https://ibo.org/globalassets/new-structure/about-the-ib/pdfs/dp-final-statistical-bulletin-may-2024_en.pdf |
| NSW public schools running IB DP must keep offering the HSC (Education Act 1990) | https://education.nsw.gov.au/teaching-and-learning/curriculum/leading-secondary-teaching-and-learning/system-recognised-alternative-pathways |
| List of 23 NSW DP schools (secondary source, updated 11/08/2025) | https://kisacademics.com/blog/which-schools-offer-the-international-baccalaureate-diploma-program-in-sydney/ |
| Schools stating they offer both HSC and IB (own sites) | Redlands https://www.redlands.nsw.edu.au/learning/hsc-and-ib/ · Queenwood https://www.queenwood.nsw.edu.au/?p=1882 · Kambala https://kambala.nsw.edu.au/news/the-higher-school-certificate-or-the-international-baccalaureate-diploma-programme/ · Newington https://www.newington.nsw.edu.au/?p=8293 |
| IB IP rules: reproduction, Follett, AI clause 2.K, trademarks, disclaimer | https://ibo.org/terms-and-conditions/intellectual-property/ |
| IB licensing: tutoring with exam papers needs a licence; Follett/Titlewave | https://ibo.org/become-an-ib-school/ib-publishing/licensing/ |
| NESA copyright: Crown copyright; schools' licence excludes tutoring companies | https://www.nsw.gov.au/education-and-training/nesa/copyright |
| 2026 HSC cohort: 84,053 / 74,542 / 64,160 in maths | https://www.nsw.gov.au/education-and-training/nesa/hsc/facts-and-figures/enrolment-data |
| NESA Advanced 11–12 (2024) implementation dates, focus areas, outcome codes | Repo copy: `Syllabi/MADV - Y11-12 2024 Syllabus/NESA - Y11-12 MADV 2024 Syllabus.docx` (also Ext 1, Standard, K–10 .docx in `Syllabi/`) |

**Couldn't verify:**
- An official count of NSW IB schools. IB's school finder needs interactive filtering, so the count above relies on the secondary list.
- How many Australian students are full DP candidates rather than course candidates. The bulletins give only a combined country total.
- Official MYP grade boundaries.
- The 2021 AI topic hours.
- 2029 AI B3 content, and exactly which tests sit at SL vs HL in D5.
- Whether 2029 trig identities sit under B4 or C2.
- One conflict: IB's updates page says current HL Paper 3 runs 1 h 15. Treat that as right over memory, but confirm in the 2021 guide's assessment section, which wasn't readable through the fetch tool.
