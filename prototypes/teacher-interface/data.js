/* MAIT Teacher Interface prototype — SAMPLE DATA ONLY.
 * Everything here is fictional: "Ms Rivera", "Sample High School", every class code,
 * every question. No real people, students, schools or resources.
 * Maths uses \( … \) inline delimiters (rendered by KaTeX auto-render).
 * Questions and worked answers are original, written for this prototype.
 */
(function () {
  const R = String.raw;

  const teacher = {
    name: "Ms Rivera",
    firstName: "Alex",
    email: "a.rivera@example.com",
    school: "Sample High School",
    faculty: "Mathematics",
  };

  /* Bell times for the sample timetable (24h, local). */
  const periods = [
    { id: "P1", label: "Period 1", start: "08:45", end: "09:35" },
    { id: "P2", label: "Period 2", start: "09:35", end: "10:25" },
    { id: "REC", label: "Recess", start: "10:25", end: "10:50", break: true },
    { id: "P3", label: "Period 3", start: "10:50", end: "11:40" },
    { id: "P4", label: "Period 4", start: "11:40", end: "12:30" },
    { id: "LUN", label: "Lunch", start: "12:30", end: "13:10", break: true },
    { id: "P5", label: "Period 5", start: "13:10", end: "14:00" },
    { id: "P6", label: "Period 6", start: "14:00", end: "14:50" },
  ];

  /* Today's sample timetable: period -> class id (null = free). */
  const todayTimetable = { P1: "8MAT1", P2: "11ADV", P3: null, P4: "7MAT2", P5: "12STD2", P6: "9MAT3" };

  const classes = [
    {
      id: "7MAT2", wsTopic: "Fractions, Decimals and Percentages", code: "7MAT2", year: 7, course: "Stage 4 Mathematics", room: "M3",
      unit: "Fractions, decimals and percentages",
      todayFocus: "Finding a percentage of an amount",
      lessonsPerFortnight: 8,
      coverage: [
        ["Computation with integers", "taught"],
        ["Fractions, decimals and percentages", "now"],
        ["Algebraic techniques", "coming"],
        ["Indices", "coming"],
        ["Angle relationships", "not-yet"],
        ["Area", "not-yet"],
        ["Data classification and visualisation", "not-yet"],
        ["Probability", "not-yet"],
      ],
      upcoming: [
        "Percentage of an amount — mental strategies",
        "Percentage increase and decrease",
        "Discounts and GST in context",
        "Mixed review + exit check",
      ],
    },
    {
      id: "8MAT1", wsTopic: "Pythagoras' Theorem", code: "8MAT1", year: 8, course: "Stage 4 Mathematics", room: "M4",
      unit: "Pythagoras' theorem",
      todayFocus: "Finding the hypotenuse and testing for right angles",
      lessonsPerFortnight: 8,
      coverage: [
        ["Ratios and rates", "taught"],
        ["Linear relationships", "taught"],
        ["Equations", "taught"],
        ["Pythagoras' theorem", "now"],
        ["Area of composite shapes", "coming"],
        ["Volume of prisms and cylinders", "coming"],
        ["Probability of single events", "not-yet"],
        ["Data analysis", "not-yet"],
      ],
      upcoming: [
        "Finding the hypotenuse",
        "Finding a shorter side",
        "Testing for right angles (the 3-4-5 check)",
        "Pythagoras in the real world — ladders, ramps, screens",
      ],
    },
    {
      id: "9MAT3", wsTopic: "Linear Relationships and Graphing", code: "9MAT3", year: 9, course: "Stage 5 Mathematics", room: "M1",
      unit: "Linear relationships",
      todayFocus: "Gradient from two points",
      lessonsPerFortnight: 8,
      coverage: [
        ["Financial mathematics", "taught"],
        ["Indices", "taught"],
        ["Linear relationships", "now"],
        ["Non-linear relationships", "coming"],
        ["Trigonometry", "coming"],
        ["Area and surface area", "not-yet"],
        ["Probability", "not-yet"],
        ["Data analysis", "not-yet"],
      ],
      upcoming: [
        "Gradient from two points",
        "Gradient–intercept form",
        "Parallel lines and comparing plans",
        "Linear modelling task (in class)",
      ],
    },
    {
      id: "11ADV", wsTopic: "Calculus", code: "11 Advanced", year: 11, course: "Mathematics Advanced", room: "M2",
      unit: "Introduction to calculus",
      todayFocus: "The power rule",
      lessonsPerFortnight: 9,
      coverage: [
        ["Working with functions", "taught"],
        ["Trigonometry and measure of angles", "taught"],
        ["Introduction to calculus", "now"],
        ["Exponential and logarithmic functions", "coming"],
        ["Graph transformations", "not-yet"],
        ["Probability and discrete distributions", "not-yet"],
      ],
      upcoming: [
        "The power rule",
        "Tangents and normals",
        "Rates of change in context",
        "Assessment task prep — calculus basics",
      ],
    },
    {
      id: "12STD2", wsTopic: "Financial Mathematics", code: "12 Standard 2", year: 12, course: "Mathematics Standard 2", room: "M5",
      unit: "Investments and loans",
      todayFocus: "Reducing-balance loans",
      lessonsPerFortnight: 8,
      coverage: [
        ["Rates and ratios", "taught"],
        ["Bivariate data analysis", "taught"],
        ["Investments and loans", "now"],
        ["Annuities", "coming"],
        ["Network concepts", "coming"],
        ["The normal distribution", "not-yet"],
        ["Non-linear relationships", "not-yet"],
      ],
      upcoming: [
        "Reducing-balance loans",
        "Credit cards and daily interest",
        "Annuities with tables",
        "HSC-style mixed practice",
      ],
    },
  ];

  /* Warm-ups. Each class: 3 starting questions + a swap pool. kinds: retrieval / lead-in / trap. */
  const warmups = {
    "7MAT2": {
      questions: [
        { id: "7a", kind: "retrieval", from: "Simplifying fractions · 2 weeks ago",
          q: R`Simplify \(\dfrac{18}{24}\).`,
          a: R`Divide top and bottom by the highest common factor, 6: \(\dfrac{18}{24} = \dfrac{3}{4}\).` },
        { id: "7b", kind: "lead-in", from: "Today: percentage of an amount",
          q: R`Find 15% of $60 without a calculator.`,
          a: R`10% of $60 is $6, 5% is half of that, $3. So 15% is \(6 + 3 =\) <strong>$9</strong>.` },
        { id: "7c", kind: "trap", from: "Common slip: comparing digits, not values",
          q: R`Which is bigger: \(0.6\) or \(\dfrac{5}{8}\)?`,
          a: R`\(\dfrac{5}{8} = 0.625\), and \(0.625 > 0.600\), so <strong>\(\tfrac{5}{8}\)</strong> is bigger. Watch for "6 beats 5" thinking.` },
      ],
      pool: [
        { id: "7d", kind: "retrieval", from: "Fractions ↔ decimals",
          q: R`Write \(0.35\) as a fraction in simplest form.`,
          a: R`\(0.35 = \dfrac{35}{100} = \dfrac{7}{20}\).` },
        { id: "7e", kind: "lead-in", from: "Today: percentage of an amount",
          q: R`A $40 shirt is 25% off. What's the sale price?`,
          a: R`25% of $40 is $10, so the sale price is \(40 - 10 =\) <strong>$30</strong>. (Or: 75% of $40.)` },
        { id: "7f", kind: "trap", from: "Common slip: percentages of different wholes",
          q: R`Is 50% of 30 the same as 30% of 50?`,
          a: R`Yes. \(0.5 \times 30 = 15\) and \(0.3 \times 50 = 15\). Multiplication commutes, so \(a\%\) of \(b\) always equals \(b\%\) of \(a\).` },
      ],
      resources: [
        { title: "Mental maths for discounts at the shops", angle: "Real world",
          why: "Short clips of people working out sale prices in their heads — a good hook for '10% then adjust'.",
          use: "Play 2 minutes, pause before the answer, let them call it.",
          query: "mental maths percentage discount shopping" },
        { title: "Working out a tip or a split bill", angle: "Real world",
          why: "Percentages of awkward amounts, done the quick way.",
          use: "Use as an exit-ticket prompt: 'Split $84 between 4 with a 10% tip.'",
          query: "how to calculate percentage tip quickly" },
      ],
    },
    "8MAT1": {
      questions: [
        { id: "8a", kind: "retrieval", from: "Squares and square roots · last week",
          q: R`Evaluate \(7^2 + 24^2\). What do you notice?`,
          a: R`\(49 + 576 = 625\), and \(625 = 25^2\). So 7, 24, 25 is a Pythagorean triple.` },
        { id: "8b", kind: "lead-in", from: "Today: finding the hypotenuse",
          q: R`A right-angled triangle has shorter sides 6 cm and 8 cm. Find the hypotenuse.`,
          a: R`\(c^2 = 6^2 + 8^2 = 36 + 64 = 100\), so \(c = \sqrt{100} =\) <strong>10 cm</strong>.` },
        { id: "8c", kind: "trap", from: "Common slip: close isn't right-angled",
          q: R`Is a triangle with sides 5, 11 and 12 right-angled?`,
          a: R`Test the longest side: \(12^2 = 144\). \(5^2 + 11^2 = 25 + 121 = 146\). Since \(146 \ne 144\), <strong>no</strong> — close, but not right-angled.` },
      ],
      pool: [
        { id: "8d", kind: "retrieval", from: "Estimating square roots",
          q: R`Between which two whole numbers does \(\sqrt{50}\) lie?`,
          a: R`\(7^2 = 49\) and \(8^2 = 64\), so \(\sqrt{50}\) is between <strong>7 and 8</strong> (about 7.07).` },
        { id: "8e", kind: "trap", from: "Real world: is the corner square?",
          q: R`A tradie marks 0.9 m and 1.2 m along two walls from a corner. The diagonal between the marks is 1.5 m. Is the corner square?`,
          a: R`\(0.9^2 + 1.2^2 = 0.81 + 1.44 = 2.25 = 1.5^2\). <strong>Yes</strong> — it's the 3-4-5 rule scaled by 0.3.` },
        { id: "8f", kind: "lead-in", from: "Today: finding the hypotenuse",
          q: R`Find the hypotenuse of a right-angled triangle with legs 5 m and 12 m.`,
          a: R`\(c^2 = 25 + 144 = 169\), so \(c =\) <strong>13 m</strong>.` },
      ],
      resources: [
        { title: "How tradies use the 3-4-5 rule to check a right angle", angle: "Real world",
          why: "Builders and tilers mark 3, 4 and 5 units to check a corner is square — Pythagoras with a tape measure.",
          use: "Show it after Q3: 'So how would a tiler know if this corner is out?'",
          query: "3 4 5 rule square corner builder" },
        { title: "Checking a TV screen size with Pythagoras", angle: "Real world",
          why: "Screen sizes are diagonals. Students can check a 'measured' screen against the label.",
          use: "Homework hook: measure a screen at home, check the diagonal.",
          query: "tv screen size diagonal pythagoras" },
      ],
    },
    "9MAT3": {
      questions: [
        { id: "9a", kind: "retrieval", from: "Solving equations · 3 weeks ago",
          q: R`Solve \(3x - 7 = 11\).`,
          a: R`\(3x = 18\), so <strong>\(x = 6\)</strong>.` },
        { id: "9b", kind: "lead-in", from: "Today: gradient from two points",
          q: R`Find the gradient of the line through \((1, 2)\) and \((4, 11)\).`,
          a: R`\(m = \dfrac{11 - 2}{4 - 1} = \dfrac{9}{3} =\) <strong>3</strong>.` },
        { id: "9c", kind: "trap", from: "Common slip: subtracting a negative",
          q: R`Find the gradient of the line through \((-2, 5)\) and \((2, -3)\).`,
          a: R`\(m = \dfrac{-3 - 5}{2 - (-2)} = \dfrac{-8}{4} =\) <strong>\(-2\)</strong>. The bottom is \(2 + 2\), not \(2 - 2\).` },
      ],
      pool: [
        { id: "9d", kind: "retrieval", from: "Reading a linear equation",
          q: R`What is the \(y\)-intercept of \(y = -2x + 7\)?`,
          a: R`When \(x = 0\), \(y = 7\). The \(y\)-intercept is <strong>7</strong>.` },
        { id: "9e", kind: "lead-in", from: "Points on a line",
          q: R`Does the point \((3, 4)\) lie on \(y = 2x - 2\)?`,
          a: R`Substitute: \(2(3) - 2 = 4\). <strong>Yes</strong>, it does.` },
        { id: "9f", kind: "trap", from: "Common slip: rise over run, flipped",
          q: R`A ramp rises 0.5 m over a horizontal distance of 7 m. What is its gradient?`,
          a: R`Gradient \(= \dfrac{\text{rise}}{\text{run}} = \dfrac{0.5}{7} = \dfrac{1}{14}\). Not \(\dfrac{7}{0.5} = 14\).` },
      ],
      resources: [
        { title: "Why wheelchair ramps are '1 in 14'", angle: "Real world",
          why: "Access ramps have a maximum steepness. Gradient as rise ÷ run, with a reason people care.",
          use: "Ask: 'Our front ramp rises 60 cm. How long must it be?'",
          query: "wheelchair ramp gradient 1 in 14 explained" },
        { title: "Comparing phone plans with straight-line graphs", angle: "Real world",
          why: "Monthly fee + cost per GB: gradient and intercept with money attached.",
          use: "Sets up next lesson's gradient–intercept form.",
          query: "comparing phone plans linear graphs" },
      ],
    },
    "11ADV": {
      questions: [
        { id: "11a", kind: "retrieval", from: "Index laws · Term 1",
          q: R`Simplify \(\dfrac{x^5 \cdot x^{-2}}{x^{1/2}}\).`,
          a: R`Add then subtract indices: \(5 + (-2) - \tfrac{1}{2} = \tfrac{5}{2}\). So the answer is <strong>\(x^{5/2}\)</strong>.` },
        { id: "11b", kind: "lead-in", from: "Today: the power rule",
          q: R`Differentiate \(f(x) = 4x^3 - 5x + 2\).`,
          a: R`<strong>\(f'(x) = 12x^2 - 5\)</strong>. Constants differentiate to 0.` },
        { id: "11c", kind: "trap", from: "Common slip: differentiating the denominator",
          q: R`Differentiate \(y = \dfrac{3}{x^2}\).`,
          a: R`Rewrite first: \(y = 3x^{-2}\). Then \(\dfrac{dy}{dx} = -6x^{-3} =\) <strong>\(-\dfrac{6}{x^3}\)</strong>. Not \(\dfrac{3}{2x}\).` },
      ],
      pool: [
        { id: "11d", kind: "lead-in", from: "Gradient of a tangent",
          q: R`Find the gradient of the tangent to \(y = x^2\) at \(x = 3\).`,
          a: R`\(\dfrac{dy}{dx} = 2x\), so at \(x = 3\) the gradient is <strong>6</strong>.` },
        { id: "11e", kind: "trap", from: "Common slip: surds before differentiating",
          q: R`Differentiate \(y = \sqrt{x}\).`,
          a: R`\(y = x^{1/2}\), so \(\dfrac{dy}{dx} = \tfrac{1}{2}x^{-1/2} =\) <strong>\(\dfrac{1}{2\sqrt{x}}\)</strong>.` },
        { id: "11f", kind: "retrieval", from: "Function notation",
          q: R`If \(g(x) = x^2 - 3x\), find \(g(-2)\).`,
          a: R`\(g(-2) = 4 + 6 =\) <strong>10</strong>.` },
      ],
      resources: [
        { title: "The speedometer as an instantaneous rate of change", angle: "Intuition",
          why: "Average speed over a trip vs. what the speedo says right now — the derivative's whole idea.",
          use: "Open with it, then link to the gradient of a tangent.",
          query: "instantaneous rate of change speedometer derivative intuition" },
        { title: "Power rule visualised", angle: "Visual",
          why: "Animated tangents sliding along \(y = x^2\) and \(y = x^3\).",
          use: "Pause on two points and get them to predict the gradient.",
          query: "power rule derivative visual animation" },
      ],
    },
    "12STD2": {
      questions: [
        { id: "12a", kind: "retrieval", from: "Simple interest · Year 11",
          q: R`$2000 is invested at 5% p.a. simple interest for 3 years. How much interest is earned?`,
          a: R`\(I = Prn = 2000 \times 0.05 \times 3 =\) <strong>$300</strong>.` },
        { id: "12b", kind: "lead-in", from: "Today: reducing-balance loans",
          q: R`A $10 000 loan charges 1% interest per month. The repayment is $500 per month. What is the balance after the first month?`,
          a: R`Interest first: \(10\,000 \times 1.01 = 10\,100\). Then subtract the repayment: \(10\,100 - 500 =\) <strong>$9600</strong>.` },
        { id: "12c", kind: "trap", from: "Common slip: percentage as a decimal",
          q: R`A credit card charges 0.05% interest per day. What's the interest on a $1200 balance for 30 days (simple daily interest)?`,
          a: R`\(0.05\% = 0.0005\). \(1200 \times 0.0005 \times 30 =\) <strong>$18</strong>. Using 0.05 instead gives $1800 — that's the trap.` },
      ],
      pool: [
        { id: "12d", kind: "retrieval", from: "Converting rates",
          q: R`Convert 4.8% p.a. to a monthly interest rate.`,
          a: R`\(4.8 \div 12 =\) <strong>0.4% per month</strong>.` },
        { id: "12e", kind: "lead-in", from: "Compound interest",
          q: R`$5000 is invested at 6% p.a. compounded annually for 2 years. Find the final value.`,
          a: R`\(FV = 5000(1.06)^2 = 5000 \times 1.1236 =\) <strong>$5618</strong>.` },
        { id: "12f", kind: "trap", from: "Common slip: depreciation isn't simple",
          q: R`A $30 000 car depreciates by 15% p.a. (declining balance). What is it worth after 2 years?`,
          a: R`\(S = 30\,000(0.85)^2 = 30\,000 \times 0.7225 =\) <strong>$21 675</strong>. Not \(30\,000 - 2 \times 4500 = 21\,000\).` },
      ],
      resources: [
        { title: "How credit card interest actually works", angle: "Real world",
          why: "Daily interest on a balance, and why 'minimum repayment' takes years.",
          use: "Use after Q3 — the trap lands harder with a real statement.",
          query: "how credit card interest is calculated australia" },
        { title: "What a home loan repayment is really paying", angle: "Real world",
          why: "Interest vs. principal in early repayments — the reducing-balance idea in one picture.",
          use: "Ask: 'After the first repayment, why has the balance only dropped $100?'",
          query: "home loan repayments interest vs principal explained" },
      ],
    },
  };

  /* Worksheet sample banks: 3 foundation, 3 core, 3 stretch per bank. */
  const banks = {
    pythagoras: {
      label: "Pythagoras' theorem",
      f: [
        { q: R`Find the hypotenuse \(c\) of a right-angled triangle with shorter sides 3 cm and 4 cm.`, a: R`\(c^2 = 9 + 16 = 25\), \(c = 5\) cm.` },
        { q: R`Find the hypotenuse of a right-angled triangle with shorter sides 5 cm and 12 cm.`, a: R`\(c^2 = 25 + 144 = 169\), \(c = 13\) cm.` },
        { q: R`A right-angled triangle has sides 9, 40 and 41. Which side is the hypotenuse, and why?`, a: R`<strong>41</strong> — it's the longest side, opposite the right angle. Check: \(81 + 1600 = 1681 = 41^2\).` },
      ],
      c: [
        { q: R`A right-angled triangle has hypotenuse 17 m and one shorter side 8 m. Find the other side.`, a: R`\(b^2 = 17^2 - 8^2 = 289 - 64 = 225\), so \(b = 15\) m.` },
        { q: R`Find the hypotenuse, correct to 1 decimal place, when the shorter sides are 4 cm and 7 cm.`, a: R`\(c^2 = 16 + 49 = 65\), \(c = \sqrt{65} \approx 8.1\) cm.` },
        { q: R`A 3.5 m ladder leans against a wall with its foot 1.2 m from the wall. How high up the wall does it reach? (1 d.p.)`, a: R`\(h^2 = 3.5^2 - 1.2^2 = 12.25 - 1.44 = 10.81\), \(h \approx 3.3\) m.` },
      ],
      s: [
        { q: R`A builder marks 1.8 m and 2.4 m along two walls from a corner. The diagonal between the marks measures 3.05 m. Is the corner square? If not, is the angle more or less than \(90^\circ\)?`, a: R`For a square corner the diagonal would be \(\sqrt{1.8^2 + 2.4^2} = \sqrt{9} = 3\) m. 3.05 m is longer, so the angle is <strong>more than</strong> \(90^\circ\).` },
        { q: R`A rectangular paddock is 120 m by 50 m. How much shorter is it to walk diagonally across than along two sides?`, a: R`Diagonal \(= \sqrt{120^2 + 50^2} = \sqrt{16\,900} = 130\) m. Two sides \(= 170\) m. Saving: <strong>40 m</strong>.` },
        { q: R`Show that a triangle with sides 20, 21 and 29 is right-angled.`, a: R`\(20^2 + 21^2 = 400 + 441 = 841 = 29^2\), so by the converse of Pythagoras' theorem it is right-angled.` },
      ],
    },
    percentages: {
      label: "Fractions, decimals and percentages",
      f: [
        { q: R`Simplify \(\dfrac{12}{30}\).`, a: R`Divide by 6: \(\dfrac{2}{5}\).` },
        { q: R`Write \(\dfrac{3}{5}\) as a percentage.`, a: R`\(\dfrac{3}{5} = \dfrac{60}{100} = 60\%\).` },
        { q: R`Find 10% of $85.`, a: R`$8.50` },
      ],
      c: [
        { q: R`Find 35% of 240.`, a: R`\(0.35 \times 240 = 84\).` },
        { q: R`Order from smallest to largest: \(0.45,\ \dfrac{2}{5},\ 42\%\).`, a: R`\(\dfrac{2}{5} = 0.40\), \(42\% = 0.42\), so \(\dfrac{2}{5},\ 42\%,\ 0.45\).` },
        { q: R`A $120 pair of shoes is 30% off. What's the sale price?`, a: R`\(120 \times 0.7 = 84\), so $84.` },
      ],
      s: [
        { q: R`A price goes up 10%, then down 10%. Is it back where it started?`, a: R`No. Try $100: up to $110, then down 10% of 110 to $99. It ends <strong>1% lower</strong>.` },
        { q: R`Sam spends \(\tfrac{1}{4}\) of their pocket money on lunch, then \(\tfrac{1}{3}\) of what's left on a game. What fraction is left?`, a: R`After lunch: \(\tfrac{3}{4}\) left. Game: \(\tfrac{1}{3} \times \tfrac{3}{4} = \tfrac{1}{4}\). Left: \(\tfrac{3}{4} - \tfrac{1}{4} = \tfrac{1}{2}\).` },
        { q: R`Write \(0.125\) as a fraction and as a percentage.`, a: R`\(\dfrac{125}{1000} = \dfrac{1}{8}\), so <strong>\(\tfrac{1}{8}\) and \(12.5\%\)</strong>.` },
      ],
    },
    linear: {
      label: "Linear relationships",
      f: [
        { q: R`State the gradient of \(y = 3x - 4\).`, a: R`3` },
        { q: R`For \(y = 5x + 1\), find \(y\) when \(x = 2\).`, a: R`\(y = 5(2) + 1 = 11\).` },
        { q: R`State the \(y\)-intercept of \(y = -x + 6\).`, a: R`6` },
      ],
      c: [
        { q: R`Find the gradient of the line through \((2, 3)\) and \((6, 11)\).`, a: R`\(m = \dfrac{11 - 3}{6 - 2} = \dfrac{8}{4} = 2\).` },
        { q: R`Write the equation of the line with gradient \(-2\) and \(y\)-intercept 5.`, a: R`\(y = -2x + 5\)` },
        { q: R`Find the \(x\)-intercept of \(y = 4x - 12\).`, a: R`Set \(y = 0\): \(4x = 12\), \(x = 3\).` },
      ],
      s: [
        { q: R`Find the equation of the line through \((1, 4)\) and \((3, 10)\).`, a: R`\(m = \dfrac{6}{2} = 3\). \(4 = 3(1) + b\), so \(b = 1\): \(y = 3x + 1\).` },
        { q: R`Plan A costs $20 plus $0.50 per GB. Plan B costs $10 plus $1.50 per GB. For how many GB do they cost the same?`, a: R`\(20 + 0.5g = 10 + 1.5g \Rightarrow 10 = g\). <strong>10 GB</strong>.` },
        { q: R`A ramp rises 0.5 m over a horizontal 7 m. A guideline says access ramps should be no steeper than 1 in 14. Does it meet the guideline?`, a: R`Gradient \(= \dfrac{0.5}{7} = \dfrac{1}{14}\). It meets it — exactly on the limit.` },
      ],
    },
    calculus: {
      label: "Introduction to calculus",
      f: [
        { q: R`Differentiate \(y = x^5\).`, a: R`\(\dfrac{dy}{dx} = 5x^4\)` },
        { q: R`Differentiate \(y = 7x^2\).`, a: R`\(\dfrac{dy}{dx} = 14x\)` },
        { q: R`Differentiate \(f(x) = 9\).`, a: R`\(f'(x) = 0\)` },
      ],
      c: [
        { q: R`Differentiate \(y = 2x^3 - 4x^2 + x - 8\).`, a: R`\(\dfrac{dy}{dx} = 6x^2 - 8x + 1\)` },
        { q: R`Differentiate \(y = \sqrt{x} + \dfrac{1}{x}\).`, a: R`\(y = x^{1/2} + x^{-1}\), so \(\dfrac{dy}{dx} = \tfrac{1}{2}x^{-1/2} - x^{-2}\).` },
        { q: R`Find the gradient of the tangent to \(y = x^3 - 2x\) at \(x = 2\).`, a: R`\(\dfrac{dy}{dx} = 3x^2 - 2\); at \(x = 2\): \(12 - 2 = 10\).` },
      ],
      s: [
        { q: R`Find the point on \(y = x^2 - 6x + 1\) where the tangent is horizontal.`, a: R`\(\dfrac{dy}{dx} = 2x - 6 = 0 \Rightarrow x = 3\); \(y = 9 - 18 + 1 = -8\). Point: \((3, -8)\).` },
        { q: R`Use first principles to differentiate \(f(x) = x^2\).`, a: R`\(f'(x) = \displaystyle\lim_{h \to 0} \frac{(x+h)^2 - x^2}{h} = \lim_{h \to 0} \frac{2xh + h^2}{h} = \lim_{h \to 0}(2x + h) = 2x\).` },
        { q: R`Find the equation of the tangent to \(y = x^2 + 3x\) at \(x = 1\).`, a: R`\(\dfrac{dy}{dx} = 2x + 3 = 5\) at \(x = 1\); \(y(1) = 4\). \(y - 4 = 5(x - 1)\), so \(y = 5x - 1\).` },
      ],
    },
    financial: {
      label: "Investments and loans",
      f: [
        { q: R`Find the simple interest on $3000 at 4% p.a. for 2 years.`, a: R`\(I = 3000 \times 0.04 \times 2 = \$240\)` },
        { q: R`Convert 6% p.a. to a monthly interest rate.`, a: R`\(6 \div 12 = 0.5\%\) per month.` },
        { q: R`$1000 is invested at 3% p.a. compounded annually. What is it worth after 1 year?`, a: R`\(1000 \times 1.03 = \$1030\)` },
      ],
      c: [
        { q: R`$8000 is invested at 5% p.a. compounded annually for 4 years. Find the final value.`, a: R`\(FV = 8000(1.05)^4 = 8000 \times 1.21550625 \approx \$9724.05\)` },
        { q: R`$4000 is invested at 6% p.a. compounded monthly for 2 years. Find the final value.`, a: R`\(r = 0.005\), \(n = 24\): \(FV = 4000(1.005)^{24} \approx \$4508.64\)` },
        { q: R`A car bought for $28 000 depreciates at 18% p.a. (declining balance). Find its value after 3 years.`, a: R`\(S = 28\,000(0.82)^3 = 28\,000 \times 0.551368 \approx \$15\,438.30\)` },
      ],
      s: [
        { q: R`Which is better for a saver: 4.9% p.a. compounded annually, or 4.8% p.a. compounded monthly? Justify.`, a: R`Monthly: \((1.004)^{12} \approx 1.04907\), an effective rate of about 4.907% p.a. That beats 4.9%, so <strong>monthly</strong> — just.` },
        { q: R`A credit card charges 19.99% p.a., with simple interest calculated daily (365 days). Find the interest on $2500 over 40 days.`, a: R`Daily rate \(= 0.1999 \div 365\). \(I = 2500 \times \dfrac{0.1999}{365} \times 40 \approx \$54.77\)` },
        { q: R`A $10 000 loan charges 1% per month with repayments of $500 per month. Find the balance after 2 months.`, a: R`Month 1: \(10\,000 \times 1.01 - 500 = 9600\). Month 2: \(9600 \times 1.01 - 500 = 9196\). Balance: <strong>$9196</strong>.` },
      ],
    },
  };

  /* Topic lists per course (paraphrased from the repo's stage_subjects.json). */
  const courses = {
    7: ["Stage 4 Mathematics"],
    8: ["Stage 4 Mathematics"],
    9: ["Stage 5 Mathematics"],
    10: ["Stage 5 Mathematics"],
    11: ["Mathematics Standard", "Mathematics Advanced"],
    12: ["Mathematics Standard 2", "Mathematics Advanced"],
  };
  const topics = {
    "Stage 4 Mathematics": ["Fractions, Decimals and Percentages", "Linear Relationships", "Area and Volume", "Pythagoras' Theorem", "Statistics and Probability"],
    "Stage 5 Mathematics": ["Financial Mathematics", "Linear Relationships and Graphing", "Non-Linear Relationships", "Trigonometry and Pythagoras", "Data Analysis and Probability"],
    "Mathematics Standard": ["Algebra", "Measurement", "Financial Mathematics", "Statistical Analysis"],
    "Mathematics Standard 2": ["Algebra", "Measurement", "Financial Mathematics", "Statistical Analysis", "Networks"],
    "Mathematics Advanced": ["Functions", "Trigonometric Functions", "Calculus", "Exponential and Logarithmic Functions", "Statistical Analysis"],
  };
  /* Which sample bank previews which topic. Anything not listed falls back (and says so). */
  const topicBank = {
    "Fractions, Decimals and Percentages": "percentages",
    "Pythagoras' Theorem": "pythagoras",
    "Trigonometry and Pythagoras": "pythagoras",
    "Linear Relationships": "linear",
    "Linear Relationships and Graphing": "linear",
    "Calculus": "calculus",
    "Financial Mathematics": "financial",
  };
  const fallbackBankByYear = { 7: "percentages", 8: "pythagoras", 9: "linear", 10: "linear", 11: "calculus", 12: "financial" };

  /* Seeded "My resources". Each version keeps its own config so older versions stay distinct. */
  const seedResources = [
    {
      id: "r1", type: "worksheet", title: "Finding the hypotenuse", classId: "8MAT1", archived: false,
      versions: [
        { v: 1, date: "12/11/2026", note: "First draft from the worksheet maker.",
          config: { year: 8, course: "Stage 4 Mathematics", topic: "Pythagoras' Theorem", count: 6, mix: { f: 3, c: 3, s: 0 }, solutions: "worked", format: "practice", brief: "Mixed-ability class, keep numbers friendly." } },
        { v: 2, date: "19/11/2026", note: "Dropped one foundation question, added the ladder problem and a stretch question. Teacher key split out.",
          config: { year: 8, course: "Stage 4 Mathematics", topic: "Pythagoras' Theorem", count: 6, mix: { f: 2, c: 3, s: 1 }, solutions: "worked", format: "practice", brief: "Mixed-ability class, keep numbers friendly. One real-world stretch." } },
      ],
    },
    {
      id: "r2", type: "worksheet", title: "Compound interest practice", classId: "12STD2", archived: false,
      versions: [
        { v: 1, date: "26/11/2026", note: "First draft. Calculators allowed.",
          config: { year: 12, course: "Mathematics Standard 2", topic: "Financial Mathematics", count: 6, mix: { f: 1, c: 3, s: 2 }, solutions: "worked", format: "practice", brief: "HSC-style wording, calculators allowed." } },
      ],
    },
    {
      id: "r3", type: "warmup", title: "Power rule warm-up", classId: "11ADV", archived: false,
      versions: [
        { v: 1, date: "02/12/2026", note: "From the morning brief.", questions: ["11a", "11b", "11d"] },
        { v: 2, date: "03/12/2026", note: "Swapped the tangent question for the \\(3/x^2\\) trap.", questions: ["11a", "11b", "11c"] },
      ],
    },
    {
      id: "r4", type: "worksheet", title: "Gradient from two points", classId: "9MAT3", archived: true,
      versions: [
        { v: 1, date: "05/08/2026", note: "Used in Term 3. Archived — replaced by the new linear unit set.",
          config: { year: 9, course: "Stage 5 Mathematics", topic: "Linear Relationships and Graphing", count: 5, mix: { f: 2, c: 2, s: 1 }, solutions: "answers", format: "practice", brief: "" } },
      ],
    },
  ];

  /* Sample: times the brief was opened on the last 10 school days (for "learn from my habits"). */
  const sampleOpenTimes = ["07:18", "07:22", "07:15", "07:31", "07:19", "07:12", "07:24", "07:17", "07:20", "07:16"];

  window.MAIT_DATA = {
    teacher, periods, todayTimetable, classes, warmups, banks, courses, topics, topicBank,
    fallbackBankByYear, seedResources, sampleOpenTimes,
  };
})();
