/*
 * MAIT Tutor V1 prototype — SAMPLE DATA ONLY.
 * Every student, parent and email here is fictional. Topic strings are stand-ins for the corpus
 * topic strings (production: SELECT DISTINCT metadata_json->>'topic' FROM vector_chunks WHERE subject = :subject).
 * Questions and worked solutions are original. Maths delimiters: \( \) inline, \[ \] display.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MAITData = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const R = String.raw;

  const DEMO_TODAY = '2027-01-07'; // demo clock (Thursday, holiday tutoring week)

  // ---------------------------------------------------------------- corpus topics
  const COURSES = {
    'Stage 4 Mathematics': {
      short: 'Stage 4',
      strands: [
        ['Number & algebra', ['Computation with integers', 'Fractions, decimals and percentages', 'Ratios and rates', 'Financial mathematics', 'Algebraic techniques', 'Indices', 'Equations', 'Linear relationships']],
        ['Measurement & space', ['Length', 'Area', 'Volume', 'Right-angled triangles (Pythagoras)', 'Angle relationships', 'Properties of geometrical figures']],
        ['Statistics & probability', ['Data classification and visualisation', 'Data analysis', 'Probability']],
      ],
    },
    'Stage 5 Mathematics': {
      short: 'Stage 5',
      strands: [
        ['Number & algebra', ['Financial mathematics', 'Algebraic techniques', 'Indices', 'Surds', 'Equations', 'Quadratic expressions', 'Linear relationships', 'Non-linear relationships', 'Variation and rates of change', 'Polynomials', 'Logarithms', 'Functions and other graphs']],
        ['Measurement & space', ['Area and surface area', 'Volume', 'Trigonometry', 'Properties of geometrical figures', 'Circle geometry']],
        ['Statistics & probability', ['Data analysis', 'Probability']],
      ],
    },
    'Mathematics Advanced': {
      short: 'Advanced',
      strands: [
        ['Functions', ['Algebraic Techniques', 'Introduction to Functions', 'Linear, Quadratic and Cubic Functions', 'Further Functions and Relations']],
        ['Trigonometric functions', ['Trigonometry', 'Radians', 'Trigonometric Functions and Graphs', 'Trigonometric Identities']],
        ['Calculus', ['Gradients of Tangents', 'Difference Quotients', 'The Derivative Function and its Graph', 'Calculating with Derivatives']],
        ['Exponentials & logarithms', ['Introducing Logarithms', 'Logarithmic Laws and Applications', 'The Exponential Function and Natural Logarithms', 'Graphs and Applications of Exponential and Logarithmic Functions']],
        ['Statistical analysis', ['Probability and Venn Diagrams', 'Discrete Probability Distributions']],
      ],
    },
    'Mathematics Standard 2': {
      short: 'Standard 2',
      strands: [
        ['Algebra', ['Formulae and Equations', 'Linear Relationships', 'Types of Relationships']],
        ['Measurement', ['Applications of Measurement', 'Working with Time', 'Right-angled Trigonometry', 'Non-right-angled Trigonometry', 'Rates and Ratios']],
        ['Financial maths', ['Money Matters', 'Investments and Loans', 'Annuities']],
        ['Statistical analysis', ['Data Analysis', 'Relative Frequency and Probability', 'Bivariate Data Analysis', 'The Normal Distribution']],
        ['Networks', ['Network Concepts', 'Critical Path Analysis']],
      ],
    },
  };
  for (const c of Object.values(COURSES)) c.topics = c.strands.flatMap((s) => s[1]);

  // Plain-English names for parent reports (no jargon)
  const PLAIN = {
    'Right-angled triangles (Pythagoras)': "Pythagoras' theorem (finding missing sides of right-angled triangles)",
    Equations: 'solving equations',
    'Fractions, decimals and percentages': 'percentages and discounts',
    'Computation with integers': 'working with negative numbers',
    'Algebraic techniques': 'expanding and simplifying algebra',
    Indices: 'index laws (powers)',
    'Angle relationships': 'angles on parallel lines',
    Area: 'area of shapes',
    'Quadratic expressions': 'factorising and solving quadratics',
    Surds: 'surds (square-root numbers)',
    'Linear relationships': 'straight-line graphs',
    Trigonometry: 'trigonometry',
    'Calculating with Derivatives': 'the chain rule (differentiating a function inside a function)',
    'Difference Quotients': 'differentiating from first principles',
    'Algebraic Techniques': 'algebra skills (simplifying fractions and surds)',
    'Logarithmic Laws and Applications': 'log laws',
    'Introducing Logarithms': 'what a logarithm means',
    Radians: 'radians and arc length',
    'Probability and Venn Diagrams': 'probability with Venn diagrams',
    'Gradients of Tangents': 'gradients of tangents',
    'The Derivative Function and its Graph': 'sketching the derivative graph',
    'Non-right-angled Trigonometry': 'the sine rule, cosine rule and triangle area',
    'Right-angled Trigonometry': 'angles of elevation and depression',
    'Investments and Loans': 'compound interest and depreciation',
    Annuities: 'annuities (regular savings)',
    'The Normal Distribution': 'z-scores and the normal distribution',
    'Rates and Ratios': 'rates (like fuel use)',
  };

  // ---------------------------------------------------------------- failure-mode library (Mistake Vault vocabulary)
  // error_class ∈ conceptual | procedural | careless | notation
  const FAILURE_MODES = {
    'pyth-adds-for-short-side': { topic: 'Right-angled triangles (Pythagoras)', label: 'Adds the squares when finding a shorter side (should subtract)', error_class: 'conceptual', keywords: ['added instead', 'adds instead', 'shorter side', 'subtract'] },
    'pyth-no-root': { topic: 'Right-angled triangles (Pythagoras)', label: 'Stops at \\(c^2\\) — forgets the square root', error_class: 'careless', keywords: ['square root', 'forgot to root', 'forgets to root', 'c squared'] },
    'pyth-wrong-hyp': { topic: 'Right-angled triangles (Pythagoras)', label: 'Picks the wrong side as the hypotenuse', error_class: 'conceptual', keywords: ['hypotenuse', 'longest side'] },
    'eq-distribute-first': { topic: 'Equations', label: 'Only multiplies the first term when expanding brackets', error_class: 'procedural', keywords: ['brackets', 'expand', 'first term'] },
    'eq-sign-move': { topic: 'Equations', label: 'Moves a term across without changing its sign', error_class: 'procedural', keywords: ['sign', 'moved across', 'other side'] },
    'pct-reverse': { topic: 'Fractions, decimals and percentages', label: 'Takes the percentage of the new price in reverse-percentage problems', error_class: 'conceptual', keywords: ['reverse percentage', 'original price', 'discount'] },
    'int-order-ops': { topic: 'Computation with integers', label: 'Ignores order of operations with negatives', error_class: 'procedural', keywords: ['order of operations', 'bodmas', 'negatives'] },
    'alg-negative-distribute': { topic: 'Algebraic techniques', label: 'Drops the negative when expanding \\(-2(x-4)\\)', error_class: 'procedural', keywords: ['negative', 'minus outside'] },
    'quad-sign': { topic: 'Quadratic expressions', label: 'Sign error picking factor pairs (product negative)', error_class: 'procedural', keywords: ['factor pair', 'signs', 'sign error', 'negative c'] },
    'quad-drop-root': { topic: 'Quadratic expressions', label: 'Gives only one solution of a quadratic', error_class: 'careless', keywords: ['one solution', 'second root', 'only one answer'] },
    'quad-divide-x': { topic: 'Quadratic expressions', label: 'Divides both sides by \\(x\\) and loses \\(x=0\\)', error_class: 'conceptual', keywords: ['divided by x', 'divides by x', 'x = 0', 'x=0'] },
    'ind-coeff': { topic: 'Indices', label: 'Applies the power to the pronumeral but not the coefficient', error_class: 'procedural', keywords: ['coefficient', 'squared the 2', 'power of a product'] },
    'chain-inner': { topic: 'Calculating with Derivatives', label: 'Forgets the inner derivative', error_class: 'procedural', keywords: ['inner derivative', 'inside derivative', 'chain bit'] },
    'chain-inner-sign': { topic: 'Calculating with Derivatives', label: 'Sign slip on the inner derivative of \\((a - x)\\)', error_class: 'careless', keywords: ['(5-x)', '(a-x)', 'sign thing', 'minus inside'] },
    'chain-root-form': { topic: 'Calculating with Derivatives', label: "Doesn't rewrite roots as fractional indices first", error_class: 'notation', keywords: ['root', 'fractional index', 'square root'] },
    'log-sum-split': { topic: 'Logarithmic Laws and Applications', label: 'Splits the log of a sum: \\(\\log(a+b) \\to \\log a + \\log b\\)', error_class: 'conceptual', keywords: ['log of a sum', 'splitting log', 'split the log'] },
    'log-diff': { topic: 'Logarithmic Laws and Applications', label: 'Treats \\(\\log a - \\log b\\) as \\(\\log(a-b)\\)', error_class: 'conceptual', keywords: ['log of a difference', 'subtracted inside'] },
    'log-domain': { topic: 'Logarithmic Laws and Applications', label: "Doesn't check the log argument is positive", error_class: 'careless', keywords: ['domain', 'negative answer', 'check the answer'] },
    'fp-expand': { topic: 'Difference Quotients', label: 'Expands \\((x+h)^2\\) as \\(x^2 + h^2\\)', error_class: 'conceptual', keywords: ['x+h', 'expand', 'first principles'] },
    'nrt-opposite': { topic: 'Non-right-angled Trigonometry', label: 'Pairs a side with an angle that is not opposite it', error_class: 'conceptual', keywords: ['opposite', 'wrong side', 'labelling'] },
    'nrt-included': { topic: 'Non-right-angled Trigonometry', label: 'Uses a non-included angle in \\(\\tfrac12 ab\\sin C\\)', error_class: 'conceptual', keywords: ['included angle', 'area formula'] },
    'nrt-radians': { topic: 'Non-right-angled Trigonometry', label: 'Calculator left in radians mode', error_class: 'careless', keywords: ['radians', 'calculator mode', 'rad mode'] },
    'rt-elev-dep': { topic: 'Right-angled Trigonometry', label: 'Mixes up angles of elevation and depression', error_class: 'conceptual', keywords: ['elevation', 'depression'] },
    'inv-straight-line': { topic: 'Investments and Loans', label: 'Uses straight-line instead of declining-balance depreciation', error_class: 'conceptual', keywords: ['depreciation', 'straight line', 'declining'] },
    'trig-cos-rule-order': { topic: 'Trigonometry', label: 'Computes \\(b^2 + c^2 - 2bc\\) before multiplying by \\(\\cos A\\)', error_class: 'procedural', keywords: ['cosine rule', 'order'] },
  };

  // ---------------------------------------------------------------- question bank
  // level: 1 = core, 2 = standard, 3 = stretch/curveball. trap = failure-mode key this question is built to expose.
  const q = (id, topic, level, question_latex, teacher_answer_latex, o) =>
    Object.assign({ id, topic, level, question_latex, teacher_answer_latex, tags: [], trap: null, marks: null }, o || {});

  const BANK = {
    'Stage 4 Mathematics': [
      q('s4-pyt-01', 'Right-angled triangles (Pythagoras)', 1, R`A right-angled triangle has shorter sides \(6\text{ cm}\) and \(8\text{ cm}\). Find the length of the hypotenuse.`,
        R`\[c^2 = 6^2 + 8^2 = 36 + 64 = 100\]\[c = \sqrt{100} = 10\text{ cm}\]`, { tags: ['pythagoras', 'hypotenuse'], trap: 'pyth-no-root' }),
      q('s4-pyt-02', 'Right-angled triangles (Pythagoras)', 1, R`The two shorter sides of a right-angled triangle are \(5\text{ m}\) and \(12\text{ m}\). How long is the hypotenuse?`,
        R`\[c^2 = 5^2 + 12^2 = 25 + 144 = 169\]\[c = 13\text{ m}\]`, { tags: ['pythagoras', 'hypotenuse'] }),
      q('s4-pyt-03', 'Right-angled triangles (Pythagoras)', 2, R`The hypotenuse of a right-angled triangle is \(25\text{ m}\) and one of the shorter sides is \(7\text{ m}\). Find the other side.`,
        R`The hypotenuse is the longest side, so we subtract:\[a^2 = 25^2 - 7^2 = 625 - 49 = 576\]\[a = \sqrt{576} = 24\text{ m}\]Sanity check: \(24 < 25\) ✓`, { tags: ['pythagoras', 'shorter side'], trap: 'pyth-adds-for-short-side' }),
      q('s4-pyt-04', 'Right-angled triangles (Pythagoras)', 2, R`A phone screen is \(4.5\text{ cm}\) wide and \(6\text{ cm}\) tall. How long is its diagonal?`,
        R`\[d^2 = 4.5^2 + 6^2 = 20.25 + 36 = 56.25\]\[d = \sqrt{56.25} = 7.5\text{ cm}\]`, { tags: ['pythagoras', 'real world', 'decimals'] }),
      q('s4-pyt-05', 'Right-angled triangles (Pythagoras)', 2, R`A triangle has sides \(9\), \(12\) and \(16\). Is it right-angled? Show how you know.`,
        R`Test the longest side as the hypotenuse:\[9^2 + 12^2 = 81 + 144 = 225\]\[16^2 = 256\]Since \(225 \ne 256\), the triangle is <b>not</b> right-angled. (A \(9\)–\(12\)–\(15\) triangle would be.)`, { tags: ['pythagoras', 'converse'], trap: 'pyth-wrong-hyp' }),
      q('s4-pyt-06', 'Right-angled triangles (Pythagoras)', 3, R`A carpenter is checking that the corner of a deck frame is square. She marks \(3\text{ m}\) along one joist and \(4\text{ m}\) along the other, then measures the diagonal between the marks as \(5.05\text{ m}\). Is the corner square? If not, is the angle too big or too small?`,
        R`If the corner were exactly \(90^\circ\):\[\sqrt{3^2 + 4^2} = \sqrt{25} = 5\text{ m}\]The diagonal measures \(5.05\text{ m} > 5\text{ m}\), so the corner has been pushed open — the angle is a bit <b>more</b> than \(90^\circ\). She needs to pull the joists in until the diagonal reads exactly \(5\text{ m}\). (This 3-4-5 check is how builders square up frames on site.)`, { tags: ['pythagoras', 'real world', 'converse', 'curveball'] }),
      q('s4-pyt-07', 'Right-angled triangles (Pythagoras)', 3, R`A \(6.5\text{ m}\) ladder leans against a wall with its foot \(2.5\text{ m}\) from the wall. (a) How high up the wall does it reach? (b) The foot slides out to \(3.3\text{ m}\). How far does the top slide down?`,
        R`(a) \[h^2 = 6.5^2 - 2.5^2 = 42.25 - 6.25 = 36 \Rightarrow h = 6\text{ m}\](b) \[h^2 = 42.25 - 3.3^2 = 42.25 - 10.89 = 31.36 \Rightarrow h = 5.6\text{ m}\]The top slides down \(6 - 5.6 = 0.4\text{ m}\).`, { tags: ['pythagoras', 'real world', 'multi-step'] }),
      q('s4-pyt-08', 'Right-angled triangles (Pythagoras)', 3, R`A TV screen is \(120\text{ cm}\) wide and \(68\text{ cm}\) tall. TVs are sold by their diagonal in inches (\(1\text{ inch} = 2.54\text{ cm}\)). Roughly what size TV is this?`,
        R`\[d^2 = 120^2 + 68^2 = 14\,400 + 4\,624 = 19\,024\]\[d = \sqrt{19\,024} \approx 137.9\text{ cm}\]\[137.9 \div 2.54 \approx 54.3\text{ inches}\]So it would be sold as about a 55-inch TV.`, { tags: ['pythagoras', 'real world', 'curveball'] }),
      q('s4-pyt-09', 'Right-angled triangles (Pythagoras)', 1, R`The shorter sides of a right-angled triangle are \(9\text{ cm}\) and \(12\text{ cm}\). Find the hypotenuse.`,
        R`\[c^2 = 9^2 + 12^2 = 81 + 144 = 225\]\[c = 15\text{ cm}\]`, { tags: ['pythagoras', 'hypotenuse'] }),
      q('s4-pyt-10', 'Right-angled triangles (Pythagoras)', 2, R`A right-angled triangle has hypotenuse \(17\text{ m}\) and one side \(8\text{ m}\). Find the third side.`,
        R`\[a^2 = 17^2 - 8^2 = 289 - 64 = 225\]\[a = 15\text{ m}\]`, { tags: ['pythagoras', 'shorter side'], trap: 'pyth-adds-for-short-side' }),
      q('s4-pyt-11', 'Right-angled triangles (Pythagoras)', 2, R`A farm gate is \(2.4\text{ m}\) wide and \(1.0\text{ m}\) high. How long is the diagonal brace across it?`,
        R`\[d^2 = 2.4^2 + 1.0^2 = 5.76 + 1 = 6.76\]\[d = \sqrt{6.76} = 2.6\text{ m}\]`, { tags: ['pythagoras', 'real world'] }),
      q('s4-pyt-12', 'Right-angled triangles (Pythagoras)', 3, R`A rectangular oval is \(80\text{ m}\) by \(60\text{ m}\). How much shorter is it to walk diagonally across than to walk along two sides?`,
        R`Diagonal: \[d = \sqrt{80^2 + 60^2} = \sqrt{10\,000} = 100\text{ m}\]Two sides: \(80 + 60 = 140\text{ m}\). The shortcut saves \(140 - 100 = 40\text{ m}\).`, { tags: ['pythagoras', 'real world', 'curveball'] }),
      q('s4-eq-01', 'Equations', 1, R`Solve \(3x + 7 = 22\).`, R`\[3x = 15\]\[x = 5\]`, { tags: ['equations'] }),
      q('s4-eq-02', 'Equations', 2, R`Solve \(5(x - 2) = 3x + 4\).`, R`Expand both terms inside the bracket:\[5x - 10 = 3x + 4\]\[2x = 14\]\[x = 7\]`, { tags: ['equations', 'brackets'], trap: 'eq-distribute-first' }),
      q('s4-eq-03', 'Equations', 2, R`Solve \(\dfrac{x + 3}{4} = 5\).`, R`\[x + 3 = 20\]\[x = 17\]`, { tags: ['equations', 'fractions'], trap: 'eq-sign-move' }),
      q('s4-pct-01', 'Fractions, decimals and percentages', 1, R`Find \(15\%\) of $240.`, R`\[0.15 \times 240 = 36\]So $36.`, { tags: ['percentages'] }),
      q('s4-pct-02', 'Fractions, decimals and percentages', 2, R`A jacket costs $96 after a \(20\%\) discount. What was the original price?`,
        R`After the discount you pay \(80\%\) of the original:\[0.8p = 96\]\[p = 96 \div 0.8 = 120\]Original price: $120. (Not \(96 + 20\%\text{ of }96 = 115.20\).)`, { tags: ['percentages', 'reverse', 'real world'], trap: 'pct-reverse' }),
      q('s4-int-01', 'Computation with integers', 1, R`Evaluate \(-8 - (-3) \times 4\).`, R`Multiply first:\[(-3) \times 4 = -12\]\[-8 - (-12) = -8 + 12 = 4\]`, { tags: ['integers'], trap: 'int-order-ops' }),
      q('s4-ang-01', 'Angle relationships', 1, R`Two parallel lines are cut by a transversal. One co-interior angle is \(115^\circ\). Find the other co-interior angle.`,
        R`Co-interior angles on parallel lines add to \(180^\circ\):\[180^\circ - 115^\circ = 65^\circ\]`, { tags: ['angles'] }),
      q('s4-area-01', 'Area', 2, R`A trapezium has parallel sides \(8\text{ cm}\) and \(14\text{ cm}\) and a perpendicular height of \(5\text{ cm}\). Find its area.`,
        R`\[A = \tfrac12(a + b)h = \tfrac12(8 + 14)(5) = \tfrac12(22)(5) = 55\text{ cm}^2\]`, { tags: ['area'] }),
      q('s4-alg-01', 'Algebraic techniques', 2, R`Expand and simplify \(3(2x - 1) - 2(x - 4)\).`, R`\[6x - 3 - 2x + 8 = 4x + 5\]Watch the \(-2 \times -4 = +8\).`, { tags: ['algebra', 'brackets'], trap: 'alg-negative-distribute' }),
      q('s4-ind-01', 'Indices', 1, R`Simplify \(a^5 \times a^3 \div a^2\).`, R`\[a^{5 + 3 - 2} = a^6\]`, { tags: ['indices'] }),
    ],

    'Stage 5 Mathematics': [
      q('s5-quad-01', 'Quadratic expressions', 1, R`Factorise \(x^2 + 7x + 12\).`, R`Find two numbers that multiply to \(12\) and add to \(7\): \(3\) and \(4\).\[x^2 + 7x + 12 = (x + 3)(x + 4)\]`, { tags: ['factorising', 'quadratics'] }),
      q('s5-quad-02', 'Quadratic expressions', 1, R`Factorise \(x^2 - 5x - 14\).`, R`Multiply to \(-14\), add to \(-5\): \(-7\) and \(2\).\[x^2 - 5x - 14 = (x - 7)(x + 2)\]Check: \(-7x + 2x = -5x\) ✓`, { tags: ['factorising', 'quadratics'], trap: 'quad-sign' }),
      q('s5-quad-03', 'Quadratic expressions', 2, R`Factorise \(2x^2 + 7x + 3\).`, R`Split the middle: \(2 \times 3 = 6\), factors \(6\) and \(1\).\[2x^2 + 6x + x + 3 = 2x(x + 3) + 1(x + 3) = (2x + 1)(x + 3)\]`, { tags: ['factorising', 'non-monic'] }),
      q('s5-quad-04', 'Quadratic expressions', 2, R`Factorise \(9x^2 - 16\).`, R`Difference of two squares:\[9x^2 - 16 = (3x)^2 - 4^2 = (3x - 4)(3x + 4)\]`, { tags: ['factorising', 'difference of squares'] }),
      q('s5-quad-05', 'Quadratic expressions', 2, R`Solve \(x^2 - 2x - 15 = 0\).`, R`\[(x - 5)(x + 3) = 0\]\[x = 5 \quad\text{or}\quad x = -3\]`, { tags: ['solving', 'quadratics'], trap: 'quad-drop-root' }),
      q('s5-quad-06', 'Quadratic expressions', 3, R`Solve \(3x^2 = 12x\).`, R`Don't divide by \(x\) — you'd lose a solution.\[3x^2 - 12x = 0\]\[3x(x - 4) = 0\]\[x = 0 \quad\text{or}\quad x = 4\]`, { tags: ['solving', 'quadratics', 'curveball'], trap: 'quad-divide-x' }),
      q('s5-quad-07', 'Quadratic expressions', 3, R`A rectangle's length is \(3\text{ cm}\) more than its width, and its area is \(40\text{ cm}^2\). Find its dimensions.`,
        R`Let the width be \(w\):\[w(w + 3) = 40\]\[w^2 + 3w - 40 = 0\]\[(w + 8)(w - 5) = 0\]A length can't be negative, so \(w = 5\). The rectangle is \(5\text{ cm} \times 8\text{ cm}\).`, { tags: ['solving', 'real world', 'quadratics'] }),
      q('s5-quad-08', 'Quadratic expressions', 3, R`Factorise fully \(2x^3 - 18x\).`, R`Take out the common factor first:\[2x(x^2 - 9) = 2x(x - 3)(x + 3)\]`, { tags: ['factorising', 'curveball'] }),
      q('s5-quad-09', 'Quadratic expressions', 1, R`Factorise \(x^2 - 10x + 21\).`, R`Multiply to \(+21\), add to \(-10\): \(-3\) and \(-7\).\[x^2 - 10x + 21 = (x - 3)(x - 7)\]`, { tags: ['factorising', 'quadratics'], trap: 'quad-sign' }),
      q('s5-quad-10', 'Quadratic expressions', 2, R`Factorise \(3x^2 - 10x - 8\).`, R`\(3 \times (-8) = -24\); factors \(-12\) and \(2\).\[3x^2 - 12x + 2x - 8 = 3x(x - 4) + 2(x - 4) = (3x + 2)(x - 4)\]`, { tags: ['factorising', 'non-monic'], trap: 'quad-sign' }),
      q('s5-quad-11', 'Quadratic expressions', 2, R`Solve \(x^2 + 6x + 9 = 0\). How many solutions are there?`, R`\[(x + 3)^2 = 0 \Rightarrow x = -3\]Just one (repeated) solution — the parabola touches the \(x\)-axis at \(x = -3\).`, { tags: ['solving', 'perfect square'] }),
      q('s5-quad-12', 'Quadratic expressions', 3, R`Solve \((x - 2)(x + 5) = 18\).`, R`You can't set each bracket equal to \(18\) — the zero trick only works when the product is \(0\).\[x^2 + 3x - 10 = 18 \Rightarrow x^2 + 3x - 28 = 0\]\[(x + 7)(x - 4) = 0 \Rightarrow x = -7 \text{ or } x = 4\]`, { tags: ['solving', 'curveball'] }),
      q('s5-ind-01', 'Indices', 1, R`Simplify \((2a^3)^2 \times a^{-4}\).`, R`Square the 2 as well:\[4a^6 \times a^{-4} = 4a^2\]`, { tags: ['indices'], trap: 'ind-coeff' }),
      q('s5-ind-02', 'Indices', 2, R`Evaluate \(27^{\frac{2}{3}}\).`, R`\[27^{\frac23} = \left(\sqrt[3]{27}\right)^2 = 3^2 = 9\]`, { tags: ['indices', 'fractional'] }),
      q('s5-lin-01', 'Linear relationships', 1, R`Find the gradient of the line through \((-1, 4)\) and \((3, -4)\).`, R`\[m = \frac{-4 - 4}{3 - (-1)} = \frac{-8}{4} = -2\]`, { tags: ['gradient'] }),
      q('s5-lin-02', 'Linear relationships', 2, R`Find the equation of the line with gradient \(3\) passing through \((2, -1)\).`, R`\[y - (-1) = 3(x - 2)\]\[y + 1 = 3x - 6\]\[y = 3x - 7\]`, { tags: ['equation of a line'] }),
      q('s5-trig-01', 'Trigonometry', 1, R`In a right-angled triangle the hypotenuse is \(12\text{ cm}\) and one angle is \(35^\circ\). Find the side opposite the \(35^\circ\) angle, to 2 decimal places.`,
        R`\[\sin 35^\circ = \frac{x}{12}\]\[x = 12\sin 35^\circ \approx 6.88\text{ cm}\]`, { tags: ['trigonometry', 'sohcahtoa'] }),
      q('s5-trig-02', 'Trigonometry', 2, R`From a point \(40\text{ m}\) from the base of a tower, the angle of elevation to the top is \(52^\circ\). How tall is the tower, to 1 decimal place?`,
        R`\[\tan 52^\circ = \frac{h}{40}\]\[h = 40\tan 52^\circ \approx 51.2\text{ m}\]`, { tags: ['trigonometry', 'elevation', 'real world'] }),
      q('s5-surd-01', 'Surds', 1, R`Simplify \(\sqrt{48} + \sqrt{27}\).`, R`\[\sqrt{48} = \sqrt{16 \times 3} = 4\sqrt3, \qquad \sqrt{27} = \sqrt{9 \times 3} = 3\sqrt3\]\[4\sqrt3 + 3\sqrt3 = 7\sqrt3\]`, { tags: ['surds'] }),
    ],

    'Mathematics Advanced': [
      q('adv-ch-01', 'Calculating with Derivatives', 1, R`Differentiate \(y = (3x + 2)^5\).`, R`Outer: \(u^5 \to 5u^4\). Inner: \(\dfrac{d}{dx}(3x+2) = 3\).\[\frac{dy}{dx} = 5(3x + 2)^4 \cdot 3 = 15(3x + 2)^4\]`, { tags: ['chain rule'], trap: 'chain-inner' }),
      q('adv-ch-02', 'Calculating with Derivatives', 1, R`Differentiate \(y = (x^2 - 4)^3\).`, R`\[\frac{dy}{dx} = 3(x^2 - 4)^2 \cdot 2x = 6x(x^2 - 4)^2\]`, { tags: ['chain rule'] }),
      q('adv-ch-03', 'Calculating with Derivatives', 2, R`Differentiate \(y = \sqrt{2x^2 + 1}\).`, R`Rewrite with a fractional index first: \(y = (2x^2 + 1)^{\frac12}\).\[\frac{dy}{dx} = \tfrac12(2x^2 + 1)^{-\frac12} \cdot 4x = \frac{2x}{\sqrt{2x^2 + 1}}\]`, { tags: ['chain rule', 'roots'], trap: 'chain-root-form' }),
      q('adv-ch-04', 'Calculating with Derivatives', 2, R`Differentiate \(y = \dfrac{1}{(5 - x)^2}\).`, R`\(y = (5 - x)^{-2}\). The inner derivative is \(-1\):\[\frac{dy}{dx} = -2(5 - x)^{-3} \cdot (-1) = \frac{2}{(5 - x)^3}\]`, { tags: ['chain rule', 'negative index'], trap: 'chain-inner-sign' }),
      q('adv-ch-05', 'Calculating with Derivatives', 2, R`Find the equation of the tangent to \(y = (2x - 1)^4\) at the point where \(x = 1\).`, R`\[\frac{dy}{dx} = 4(2x - 1)^3 \cdot 2 = 8(2x - 1)^3\]At \(x = 1\): \(m = 8(1)^3 = 8\), and \(y = 1^4 = 1\).\[y - 1 = 8(x - 1) \Rightarrow y = 8x - 7\]`, { tags: ['chain rule', 'tangent'] }),
      q('adv-ch-06', 'Calculating with Derivatives', 3, R`For \(f(x) = (x^2 + 1)^3\), find every \(x\)-value where the tangent is horizontal.`, R`\[f'(x) = 3(x^2 + 1)^2 \cdot 2x = 6x(x^2 + 1)^2\]Set \(f'(x) = 0\): either \(x = 0\) or \(x^2 + 1 = 0\). But \(x^2 + 1 > 0\) for all real \(x\), so the only answer is \(x = 0\).`, { tags: ['chain rule', 'curveball', 'stationary'] }),
      q('adv-ch-07', 'Calculating with Derivatives', 3, R`Given \(y = u^4\) and \(u = 3x^2 - x\), find \(\dfrac{dy}{dx}\) when \(x = 1\).`, R`\[\frac{dy}{dx} = \frac{dy}{du}\cdot\frac{du}{dx} = 4u^3(6x - 1)\]At \(x = 1\): \(u = 3 - 1 = 2\).\[\frac{dy}{dx} = 4(2)^3(5) = 160\]`, { tags: ['chain rule', 'curveball', 'leibniz'] }),
      q('adv-ch-08', 'Calculating with Derivatives', 3, R`Differentiate \(y = \dfrac{3}{\sqrt{(4 - x^2)^3}}\).`, R`\(y = 3(4 - x^2)^{-\frac32}\).\[\frac{dy}{dx} = 3 \cdot \left(-\tfrac32\right)(4 - x^2)^{-\frac52} \cdot (-2x) = \frac{9x}{(4 - x^2)^{\frac52}}\]`, { tags: ['chain rule', 'curveball', 'roots'], trap: 'chain-inner-sign' }),
      q('adv-ch-09', 'Calculating with Derivatives', 1, R`Differentiate \(y = (4 - 3x)^6\).`, R`Inner derivative is \(-3\):\[\frac{dy}{dx} = 6(4 - 3x)^5 \cdot (-3) = -18(4 - 3x)^5\]`, { tags: ['chain rule'], trap: 'chain-inner-sign' }),
      q('adv-ch-10', 'Calculating with Derivatives', 2, R`Differentiate \(y = \dfrac{2}{\sqrt{x^2 + 5}}\).`, R`\(y = 2(x^2 + 5)^{-\frac12}\).\[\frac{dy}{dx} = 2 \cdot \left(-\tfrac12\right)(x^2 + 5)^{-\frac32} \cdot 2x = -\frac{2x}{(x^2 + 5)^{\frac32}}\]`, { tags: ['chain rule', 'roots', 'negative index'], trap: 'chain-root-form' }),
      q('adv-ch-11', 'Calculating with Derivatives', 2, R`If \(f(x) = (x^3 - 2x)^2\), find \(f'(2)\).`, R`\[f'(x) = 2(x^3 - 2x)(3x^2 - 2)\]\[f'(2) = 2(8 - 4)(12 - 2) = 2(4)(10) = 80\]`, { tags: ['chain rule'] }),
      q('adv-ch-12', 'Calculating with Derivatives', 3, R`Find all stationary points of \(y = (x^2 - 4)^2\).`, R`\[\frac{dy}{dx} = 2(x^2 - 4) \cdot 2x = 4x(x^2 - 4) = 4x(x - 2)(x + 2)\]Stationary when \(x = 0, 2, -2\): points \((0, 16)\), \((2, 0)\) and \((-2, 0)\).`, { tags: ['chain rule', 'curveball', 'stationary'] }),
      q('adv-log-01', 'Logarithmic Laws and Applications', 1, R`Evaluate \(\log_2 8 + \log_2 4\).`, R`\[\log_2 8 + \log_2 4 = 3 + 2 = 5\]Or with the product law: \(\log_2 32 = 5\).`, { tags: ['log laws'] }),
      q('adv-log-02', 'Logarithmic Laws and Applications', 1, R`Write \(2\log_3 x - \log_3 y\) as a single logarithm.`, R`\[2\log_3 x - \log_3 y = \log_3 x^2 - \log_3 y = \log_3\!\left(\frac{x^2}{y}\right)\]`, { tags: ['log laws'] }),
      q('adv-log-03', 'Logarithmic Laws and Applications', 2, R`Evaluate \(\log_5 50 - \log_5 2\).`, R`\[\log_5 50 - \log_5 2 = \log_5\!\left(\frac{50}{2}\right) = \log_5 25 = 2\]Not \(\log_5 48\)!`, { tags: ['log laws'], trap: 'log-diff' }),
      q('adv-log-04', 'Logarithmic Laws and Applications', 2, R`Solve \(\log_2(x + 1) + \log_2(x - 1) = 3\).`, R`\[\log_2\big((x + 1)(x - 1)\big) = 3 \Rightarrow x^2 - 1 = 8 \Rightarrow x = \pm 3\]Check the domain: both arguments must be positive, so \(x > 1\). Only \(x = 3\).`, { tags: ['log laws', 'equations'], trap: 'log-domain' }),
      q('adv-log-05', 'Logarithmic Laws and Applications', 3, R`Solve \(3^x = 20\), correct to 2 decimal places.`, R`\[x = \log_3 20 = \frac{\log 20}{\log 3} \approx \frac{1.3010}{0.4771} \approx 2.73\]`, { tags: ['log laws', 'exponential equations'] }),
      q('adv-log-06', 'Logarithmic Laws and Applications', 3, R`If \(\log_a 2 = p\) and \(\log_a 3 = q\), express \(\log_a 18\) and \(\log_a\!\left(\dfrac{4}{27}\right)\) in terms of \(p\) and \(q\).`, R`\[\log_a 18 = \log_a(2 \cdot 3^2) = p + 2q\]\[\log_a\!\left(\frac{4}{27}\right) = \log_a 2^2 - \log_a 3^3 = 2p - 3q\]`, { tags: ['log laws', 'curveball'], trap: 'log-sum-split' }),
      q('adv-log-07', 'Logarithmic Laws and Applications', 1, R`Evaluate \(\log_3 81\).`, R`\(3^4 = 81\), so \(\log_3 81 = 4\).`, { tags: ['log laws'] }),
      q('adv-log-08', 'Logarithmic Laws and Applications', 2, R`Simplify \(\log_2 12 - \log_2 3 + \log_2 2\).`, R`\[\log_2\!\left(\frac{12 \times 2}{3}\right) = \log_2 8 = 3\]`, { tags: ['log laws'], trap: 'log-diff' }),
      q('adv-log-09', 'Logarithmic Laws and Applications', 2, R`Solve \(\log_4 x = \tfrac32\).`, R`\[x = 4^{\frac32} = \left(\sqrt4\right)^3 = 8\]`, { tags: ['log laws', 'equations'] }),
      q('adv-log-10', 'Logarithmic Laws and Applications', 3, R`Show that \(\log_2(2 + 2) = \log_2 2 + \log_2 2\). Does that make \(\log(a + b) = \log a + \log b\) a law? Explain.`, R`\[\log_2 4 = 2, \qquad \log_2 2 + \log_2 2 = 1 + 1 = 2\]They match here only because \(2 + 2 = 2 \times 2\). In general \(\log a + \log b = \log(ab)\), so it only works when \(a + b = ab\). Counterexample: \(a = b = 1\) gives \(\log 2 \ne 0\). Not a law.`, { tags: ['log laws', 'curveball', 'proof'], trap: 'log-sum-split' }),
      q('adv-fp-01', 'Difference Quotients', 1, R`For \(f(x) = x^2\), find the gradient of the secant between \(x = 1\) and \(x = 1 + h\).`, R`\[\frac{f(1 + h) - f(1)}{h} = \frac{1 + 2h + h^2 - 1}{h} = 2 + h\]`, { tags: ['first principles'], trap: 'fp-expand' }),
      q('adv-fp-02', 'Difference Quotients', 2, R`Use first principles, \(f'(x) = \displaystyle\lim_{h \to 0}\frac{f(x + h) - f(x)}{h}\), to differentiate \(f(x) = x^2 - 3x\).`, R`\[\frac{(x + h)^2 - 3(x + h) - x^2 + 3x}{h} = \frac{2xh + h^2 - 3h}{h} = 2x + h - 3\]\[f'(x) = \lim_{h \to 0}(2x + h - 3) = 2x - 3\]`, { tags: ['first principles'] }),
      q('adv-fp-03', 'Difference Quotients', 3, R`Use first principles to show that the derivative of \(f(x) = x^3\) is \(3x^2\).`, R`\[(x + h)^3 = x^3 + 3x^2h + 3xh^2 + h^3\]\[\frac{f(x + h) - f(x)}{h} = \frac{3x^2h + 3xh^2 + h^3}{h} = 3x^2 + 3xh + h^2\]\[\lim_{h \to 0}(3x^2 + 3xh + h^2) = 3x^2\]`, { tags: ['first principles', 'curveball'] }),
      q('adv-alg-01', 'Algebraic Techniques', 1, R`Simplify \(\dfrac{x^2 - 9}{x^2 + x - 6}\).`, R`\[\frac{(x - 3)(x + 3)}{(x + 3)(x - 2)} = \frac{x - 3}{x - 2}, \quad x \ne -3, 2\]`, { tags: ['algebra', 'factorising'] }),
      q('adv-alg-02', 'Algebraic Techniques', 2, R`Rationalise the denominator of \(\dfrac{6}{\sqrt5 - \sqrt2}\).`, R`\[\frac{6}{\sqrt5 - \sqrt2}\cdot\frac{\sqrt5 + \sqrt2}{\sqrt5 + \sqrt2} = \frac{6(\sqrt5 + \sqrt2)}{5 - 2} = 2(\sqrt5 + \sqrt2)\]`, { tags: ['surds'] }),
      q('adv-trig-01', 'Trigonometry', 2, R`In \(\triangle ABC\), \(a = 8\), \(b = 11\) and \(C = 60^\circ\). Find \(c\) exactly, then to 2 decimal places.`, R`\[c^2 = 8^2 + 11^2 - 2(8)(11)\cos 60^\circ = 64 + 121 - 88 = 97\]\[c = \sqrt{97} \approx 9.85\]`, { tags: ['cosine rule', 'sine rule'], trap: 'trig-cos-rule-order' }),
      q('adv-rad-01', 'Radians', 1, R`Convert \(135^\circ\) to radians, then find the arc length of a sector with radius \(6\text{ cm}\) and that angle.`, R`\[135^\circ = 135 \times \frac{\pi}{180} = \frac{3\pi}{4}\]\[\ell = r\theta = 6 \cdot \frac{3\pi}{4} = \frac{9\pi}{2} \approx 14.14\text{ cm}\]`, { tags: ['radians', 'arc length'] }),
      q('adv-prob-01', 'Probability and Venn Diagrams', 2, R`\(P(A) = 0.5\), \(P(B) = 0.4\) and \(P(A \cup B) = 0.7\). Find \(P(A \cap B)\). Are \(A\) and \(B\) independent?`, R`\[P(A \cap B) = 0.5 + 0.4 - 0.7 = 0.2\]\[P(A)P(B) = 0.5 \times 0.4 = 0.2 = P(A \cap B)\]So yes, \(A\) and \(B\) are independent.`, { tags: ['probability', 'venn'] }),
    ],

    'Mathematics Standard 2': [
      q('std-nrt-01', 'Non-right-angled Trigonometry', 1, R`In \(\triangle ABC\), \(A = 40^\circ\), \(B = 65^\circ\) and \(a = 10\text{ cm}\). Use the sine rule to find \(b\), to 2 decimal places.`, R`\[\frac{b}{\sin 65^\circ} = \frac{10}{\sin 40^\circ}\]\[b = \frac{10\sin 65^\circ}{\sin 40^\circ} \approx 14.10\text{ cm}\]`, { tags: ['sine rule'], trap: 'nrt-opposite' }),
      q('std-nrt-02', 'Non-right-angled Trigonometry', 1, R`In \(\triangle ABC\), \(b = 7\text{ cm}\), \(c = 9\text{ cm}\) and \(A = 50^\circ\). Use the cosine rule to find \(a\), to 1 decimal place.`, R`\[a^2 = 7^2 + 9^2 - 2(7)(9)\cos 50^\circ = 130 - 126\cos 50^\circ \approx 49.01\]\[a \approx 7.0\text{ cm}\]`, { tags: ['cosine rule'], trap: 'nrt-radians' }),
      q('std-nrt-03', 'Non-right-angled Trigonometry', 2, R`A triangle has sides \(5\text{ m}\), \(7\text{ m}\) and \(9\text{ m}\). Find its largest angle, to the nearest tenth of a degree.`, R`The largest angle is opposite the longest side (\(9\)):\[\cos C = \frac{5^2 + 7^2 - 9^2}{2(5)(7)} = \frac{-7}{70} = -0.1\]\[C = \cos^{-1}(-0.1) \approx 95.7^\circ\]A negative cosine means obtuse — makes sense.`, { tags: ['cosine rule', 'angle'], trap: 'nrt-opposite' }),
      q('std-nrt-04', 'Non-right-angled Trigonometry', 2, R`Find the area of a triangle with sides \(12\text{ m}\) and \(15\text{ m}\) and an included angle of \(38^\circ\), to 1 decimal place.`, R`\[A = \tfrac12 ab\sin C = \tfrac12(12)(15)\sin 38^\circ = 90\sin 38^\circ \approx 55.4\text{ m}^2\]`, { tags: ['area', 'sine'], trap: 'nrt-included' }),
      q('std-nrt-05', 'Non-right-angled Trigonometry', 2, R`In \(\triangle ABC\), \(a = 12\), \(b = 9\) and \(A = 70^\circ\). Find \(B\), to the nearest tenth of a degree.`, R`\[\frac{\sin B}{9} = \frac{\sin 70^\circ}{12}\]\[\sin B = \frac{9\sin 70^\circ}{12} \approx 0.7048\]\[B \approx 44.8^\circ\]`, { tags: ['sine rule', 'angle'] }),
      q('std-nrt-06', 'Non-right-angled Trigonometry', 3, R`A ship sails \(18\text{ km}\) on a bearing of \(060^\circ\text{T}\), then \(25\text{ km}\) on a bearing of \(150^\circ\text{T}\). How far is it from its starting point, to 1 decimal place?`, R`Draw it first. The change in bearing is \(150^\circ - 60^\circ = 90^\circ\), so the angle between the two legs is \(90^\circ\) — this is secretly a Pythagoras question.\[d = \sqrt{18^2 + 25^2} = \sqrt{949} \approx 30.8\text{ km}\]`, { tags: ['bearings', 'curveball', 'real world'] }),
      q('std-nrt-07', 'Non-right-angled Trigonometry', 3, R`Surveyors at points \(P\) and \(Q\), \(200\text{ m}\) apart, sight a tree \(R\) across a river. \(\angle RPQ = 48^\circ\) and \(\angle RQP = 71^\circ\). Find the distance \(PR\), to the nearest metre.`, R`\[\angle R = 180^\circ - 48^\circ - 71^\circ = 61^\circ\]\[\frac{PR}{\sin 71^\circ} = \frac{200}{\sin 61^\circ} \Rightarrow PR = \frac{200\sin 71^\circ}{\sin 61^\circ} \approx 216\text{ m}\]`, { tags: ['sine rule', 'real world'], trap: 'nrt-opposite' }),
      q('std-nrt-08', 'Non-right-angled Trigonometry', 3, R`A triangular paddock has sides \(120\text{ m}\), \(95\text{ m}\) and \(140\text{ m}\). Find its area to the nearest square metre.`, R`First find an angle, e.g. the one between the \(120\) and \(95\) sides (opposite \(140\)):\[\cos\theta = \frac{120^2 + 95^2 - 140^2}{2(120)(95)} = \frac{3825}{22\,800} \approx 0.1678 \Rightarrow \theta \approx 80.34^\circ\]\[A = \tfrac12(120)(95)\sin 80.34^\circ \approx 5619\text{ m}^2\]`, { tags: ['area', 'cosine rule', 'curveball', 'real world'], trap: 'nrt-included' }),
      q('std-nrt-09', 'Non-right-angled Trigonometry', 1, R`Find the area of a triangle with sides \(8\text{ cm}\) and \(11\text{ cm}\) and an included angle of \(120^\circ\), to 1 decimal place.`, R`\[A = \tfrac12(8)(11)\sin 120^\circ = 44\sin 120^\circ \approx 38.1\text{ cm}^2\]`, { tags: ['area', 'obtuse'], trap: 'nrt-included' }),
      q('std-nrt-10', 'Non-right-angled Trigonometry', 2, R`In \(\triangle ABC\), \(b = 14\text{ m}\), \(c = 10\text{ m}\) and \(A = 105^\circ\). Find \(a\), to 1 decimal place.`, R`\[a^2 = 14^2 + 10^2 - 2(14)(10)\cos 105^\circ = 296 - 280\cos 105^\circ \approx 368.47\]\[a \approx 19.2\text{ m}\]\(\cos 105^\circ\) is negative, so \(a^2 > 296\) — the side opposite an obtuse angle is the longest.`, { tags: ['cosine rule', 'obtuse'], trap: 'nrt-radians' }),
      q('std-nrt-11', 'Non-right-angled Trigonometry', 2, R`In \(\triangle ABC\), \(b = 15\), \(c = 11\) and \(C = 40^\circ\). Find the acute angle \(B\), to 1 decimal place.`, R`\[\sin B = \frac{15\sin 40^\circ}{11} \approx 0.8765\]\[B \approx 61.2^\circ\]`, { tags: ['sine rule', 'angle'], trap: 'nrt-opposite' }),
      q('std-nrt-12', 'Non-right-angled Trigonometry', 3, R`From a lighthouse, ship \(A\) is \(12\text{ km}\) away on a bearing of \(040^\circ\text{T}\) and ship \(B\) is \(9\text{ km}\) away on a bearing of \(115^\circ\text{T}\). How far apart are the ships, to 1 decimal place?`, R`The angle at the lighthouse is \(115^\circ - 40^\circ = 75^\circ\).\[AB^2 = 12^2 + 9^2 - 2(12)(9)\cos 75^\circ \approx 169.10\]\[AB \approx 13.0\text{ km}\]`, { tags: ['bearings', 'cosine rule', 'real world', 'curveball'] }),
      q('std-inv-01', 'Investments and Loans', 1, R`$5000 is invested at \(4.2\%\) p.a. compounded monthly for 3 years. Find the future value.`, R`\[r = \frac{0.042}{12} = 0.0035, \quad n = 36\]\[FV = 5000(1.0035)^{36} \approx \$5670.16\]`, { tags: ['compound interest'] }),
      q('std-inv-02', 'Investments and Loans', 2, R`A ute bought for $32 000 depreciates at \(15\%\) p.a. using the declining-balance method. Find its value after 4 years.`, R`\[S = V_0(1 - r)^n = 32\,000(0.85)^4 \approx \$16\,704.20\](Straight-line would wrongly give \(32\,000 - 4 \times 4800 = \$12\,800\).)`, { tags: ['depreciation', 'real world'], trap: 'inv-straight-line' }),
      q('std-ann-01', 'Annuities', 2, R`You deposit $200 at the end of every month into an account paying \(6\%\) p.a. compounded monthly. Using \(FV = M\left[\dfrac{(1 + r)^n - 1}{r}\right]\), find the value after 5 years.`, R`\[r = 0.005, \quad n = 60\]\[FV = 200\left[\frac{1.005^{60} - 1}{0.005}\right] \approx \$13\,954.01\]`, { tags: ['annuities', 'formula'] }),
      q('std-rt-01', 'Right-angled Trigonometry', 1, R`From the top of a \(45\text{ m}\) cliff, the angle of depression to a boat is \(28^\circ\). How far is the boat from the base of the cliff, to 1 decimal place?`, R`The angle of depression equals the angle of elevation from the boat (alternate angles).\[\tan 28^\circ = \frac{45}{d} \Rightarrow d = \frac{45}{\tan 28^\circ} \approx 84.6\text{ m}\]`, { tags: ['depression', 'real world'], trap: 'rt-elev-dep' }),
      q('std-rt-02', 'Right-angled Trigonometry', 2, R`A wheelchair ramp rises \(1.2\text{ m}\) over a horizontal run of \(14\text{ m}\). Find the angle the ramp makes with the ground, to 1 decimal place.`, R`\[\tan\theta = \frac{1.2}{14} \Rightarrow \theta = \tan^{-1}\!\left(\frac{1.2}{14}\right) \approx 4.9^\circ\]`, { tags: ['angle', 'real world'] }),
      q('std-nd-01', 'The Normal Distribution', 1, R`Test scores have a mean of \(68\) and a standard deviation of \(8\). Find the \(z\)-score of a mark of \(80\).`, R`\[z = \frac{x - \mu}{\sigma} = \frac{80 - 68}{8} = 1.5\]`, { tags: ['z-scores'] }),
      q('std-nd-02', 'The Normal Distribution', 2, R`Heights are normally distributed with mean \(172\text{ cm}\) and standard deviation \(6\text{ cm}\). About what percentage of people are between \(160\text{ cm}\) and \(184\text{ cm}\)?`, R`\[z_{160} = \frac{160 - 172}{6} = -2, \qquad z_{184} = \frac{184 - 172}{6} = 2\]Within \(2\) standard deviations of the mean: about \(95\%\).`, { tags: ['empirical rule'] }),
      q('std-rate-01', 'Rates and Ratios', 1, R`A car uses fuel at \(7.8\text{ L}/100\text{ km}\). How much fuel does it need for a \(450\text{ km}\) trip?`, R`\[\frac{7.8}{100} \times 450 = 35.1\text{ L}\]`, { tags: ['rates', 'real world'] }),
    ],
  };

  // Dump keywords → corpus topic (per course). Used by the simulated extraction pass.
  const TOPIC_KEYWORDS = {
    'Stage 4 Mathematics': { pythag: 'Right-angled triangles (Pythagoras)', hypotenuse: 'Right-angled triangles (Pythagoras)', 'right angle': 'Right-angled triangles (Pythagoras)', ladder: 'Right-angled triangles (Pythagoras)', equation: 'Equations', 'solving for x': 'Equations', percent: 'Fractions, decimals and percentages', discount: 'Fractions, decimals and percentages', negative: 'Computation with integers', integer: 'Computation with integers', angle: 'Angle relationships', parallel: 'Angle relationships', trapezium: 'Area', area: 'Area', expand: 'Algebraic techniques', simplif: 'Algebraic techniques', indices: 'Indices', 'index law': 'Indices' },
    'Stage 5 Mathematics': { factoris: 'Quadratic expressions', quadratic: 'Quadratic expressions', 'difference of squares': 'Quadratic expressions', indices: 'Indices', 'index law': 'Indices', gradient: 'Linear relationships', 'straight line': 'Linear relationships', trig: 'Trigonometry', sohcahtoa: 'Trigonometry', elevation: 'Trigonometry', surd: 'Surds' },
    'Mathematics Advanced': { 'chain rule': 'Calculating with Derivatives', chain: 'Calculating with Derivatives', differentiat: 'Calculating with Derivatives', 'log law': 'Logarithmic Laws and Applications', 'log laws': 'Logarithmic Laws and Applications', logs: 'Logarithmic Laws and Applications', 'first principles': 'Difference Quotients', 'sine rule': 'Trigonometry', 'cosine rule': 'Trigonometry', radian: 'Radians', 'arc length': 'Radians', venn: 'Probability and Venn Diagrams', probability: 'Probability and Venn Diagrams', tangent: 'Gradients of Tangents', rationalis: 'Algebraic Techniques' },
    'Mathematics Standard 2': { 'sine rule': 'Non-right-angled Trigonometry', 'cosine rule': 'Non-right-angled Trigonometry', bearing: 'Non-right-angled Trigonometry', 'area of a triangle': 'Non-right-angled Trigonometry', 'non-right': 'Non-right-angled Trigonometry', depreciation: 'Investments and Loans', 'compound interest': 'Investments and Loans', annuit: 'Annuities', elevation: 'Right-angled Trigonometry', depression: 'Right-angled Trigonometry', 'z-score': 'The Normal Distribution', 'z score': 'The Normal Distribution', normal: 'The Normal Distribution', fuel: 'Rates and Ratios', network: 'Network Concepts' },
  };

  // ---------------------------------------------------------------- students (tutor_students)
  const STUDENTS = [
    { id: 'stu_zara', name: 'Zara Hollis', pronouns: 'she/her', year_level: 8, course: 'Stage 4 Mathematics', class_id: null, colour: '#22D3EE', parent: { name: 'Dana Hollis', email: 'dana.hollis@example.com' }, school: 'Sample High School',
      oneliner: 'Pythagoras just introduced; equations wobbled before the break — needs a confidence win early.' },
    { id: 'stu_priya', name: 'Priya Natarajan', pronouns: 'she/her', year_level: 11, course: 'Mathematics Advanced', class_id: null, colour: '#9B5CF6', parent: { name: 'Anjali Natarajan', email: 'a.natarajan@example.com' }, school: 'Sample High School',
      oneliner: 'Started the chain rule, bombed the inner-derivative sign last week. Sharp, moves fast, skips steps.' },
    { id: 'stu_lachlan', name: 'Lachlan Pham', pronouns: 'he/him', year_level: 10, course: 'Stage 5 Mathematics', class_id: null, colour: '#FFC53D', parent: { name: 'Minh Pham', email: 'minh.pham@example.com' }, school: 'Sample High School',
      oneliner: 'Monic factorising is close; sign errors when c is negative. Aiming for 5.3 path next year.' },
    { id: 'stu_ethan', name: 'Ethan Kowalski', pronouns: 'he/him', year_level: 12, course: 'Mathematics Standard 2', class_id: null, colour: '#17C3A0', parent: { name: 'Kasia Kowalski', email: 'kasia.k@example.com' }, school: 'Sample High School',
      oneliner: 'HSC year. Sine rule fine, cosine rule angle questions shaky. Works part-time — keep it tight.' },
    { id: 'stu_imogen', name: 'Imogen Clarke', pronouns: 'they/them', year_level: 11, course: 'Mathematics Advanced', class_id: null, colour: '#F0643C', parent: { name: 'Ruth Clarke', email: 'ruth.clarke@example.com' }, school: 'Sample High School',
      oneliner: 'Methodical, strong calculus. Log laws are new and the "log of a sum" trap keeps biting.' },
  ];

  // ---------------------------------------------------------------- sessions (THE SPINE)
  // Past sessions carry their committed summary + transitions (last-session delta). Planned = next session.
  const SESSIONS = [
    // Zara
    { id: 'ses_z1', student_id: 'stu_zara', date: '2026-12-03', time: '16:00', status: 'committed', planned_topic: 'Fractions, decimals and percentages', summary: 'Percentages solid. Reverse-percentage question tripped her up once.', transitions: [{ topic: 'Fractions, decimals and percentages', from: 'shaky', to: 'solid' }] },
    { id: 'ses_z2', student_id: 'stu_zara', date: '2026-12-10', time: '16:00', status: 'committed', planned_topic: 'Algebraic techniques', summary: 'Expanding brackets: drops the negative on the second bracket.', transitions: [{ topic: 'Algebraic techniques', from: 'introduced', to: 'shaky' }, { topic: 'Angle relationships', from: 'shaky', to: 'solid' }] },
    { id: 'ses_z3', student_id: 'stu_zara', date: '2026-12-17', time: '16:00', status: 'committed', planned_topic: 'Equations', summary: 'Equations wobbled: expanded only the first term of 5(x − 2) twice. Intro to Pythagoras — liked the 3-4-5 builder story.', transitions: [{ topic: 'Equations', from: 'solid', to: 'shaky' }, { topic: 'Right-angled triangles (Pythagoras)', from: 'unseen', to: 'introduced' }, { topic: 'Area', from: 'shaky', to: 'solid' }] },
    { id: 'ses_z4', student_id: 'stu_zara', date: '2027-01-07', time: '16:00', status: 'planned', planned_topic: 'Right-angled triangles (Pythagoras)' },
    // Priya
    { id: 'ses_p1', student_id: 'stu_priya', date: '2026-12-08', time: '17:15', status: 'committed', planned_topic: 'Difference Quotients', summary: 'First principles locked in after two clean ones.', transitions: [{ topic: 'Difference Quotients', from: 'shaky', to: 'solid' }] },
    { id: 'ses_p2', student_id: 'stu_priya', date: '2026-12-15', time: '17:15', status: 'committed', planned_topic: 'Logarithmic Laws and Applications', summary: 'Log laws introduced; splits log of a sum. Derivative graphs still shaky.', transitions: [{ topic: 'Logarithmic Laws and Applications', from: 'introduced', to: 'shaky' }, { topic: 'Introducing Logarithms', from: 'shaky', to: 'solid' }] },
    { id: 'ses_p3', student_id: 'stu_priya', date: '2026-12-22', time: '17:15', status: 'committed', planned_topic: 'Calculating with Derivatives', summary: 'Chain rule introduced. Nailed the first, then bombed (5 − x)² — sign of the inner derivative.', transitions: [{ topic: 'Calculating with Derivatives', from: 'unseen', to: 'introduced' }] },
    { id: 'ses_p4', student_id: 'stu_priya', date: '2027-01-07', time: '17:15', status: 'planned', planned_topic: 'Calculating with Derivatives' },
    // Lachlan
    { id: 'ses_l1', student_id: 'stu_lachlan', date: '2026-12-11', time: '16:30', status: 'committed', planned_topic: 'Trigonometry', summary: 'SOHCAHTOA labelling fine; elevation problems need a diagram every time.', transitions: [{ topic: 'Trigonometry', from: 'introduced', to: 'shaky' }] },
    { id: 'ses_l2', student_id: 'stu_lachlan', date: '2026-12-18', time: '16:30', status: 'committed', planned_topic: 'Quadratic expressions', summary: 'Monic factorising: fine when everything is positive, sign errors when c < 0.', transitions: [{ topic: 'Quadratic expressions', from: 'introduced', to: 'shaky' }, { topic: 'Equations', from: 'shaky', to: 'solid' }, { topic: 'Surds', from: 'unseen', to: 'introduced' }] },
    { id: 'ses_l3', student_id: 'stu_lachlan', date: '2027-01-08', time: '16:30', status: 'planned', planned_topic: 'Quadratic expressions' },
    // Ethan
    { id: 'ses_e1', student_id: 'stu_ethan', date: '2026-12-12', time: '11:00', status: 'committed', planned_topic: 'Right-angled Trigonometry', summary: 'Elevation/depression solid once he draws the horizontal. Annuities formula introduced.', transitions: [{ topic: 'Right-angled Trigonometry', from: 'shaky', to: 'solid' }, { topic: 'Annuities', from: 'unseen', to: 'introduced' }] },
    { id: 'ses_e2', student_id: 'stu_ethan', date: '2026-12-19', time: '11:00', status: 'committed', planned_topic: 'Non-right-angled Trigonometry', summary: 'Sine rule fine. Cosine rule for an angle — used the wrong side as c. Bombed depreciation (did straight-line).', transitions: [{ topic: 'Non-right-angled Trigonometry', from: 'introduced', to: 'shaky' }, { topic: 'Investments and Loans', from: 'solid', to: 'shaky' }] },
    { id: 'ses_e3', student_id: 'stu_ethan', date: '2027-01-09', time: '11:00', status: 'planned', planned_topic: 'Non-right-angled Trigonometry' },
    // Imogen
    { id: 'ses_i1', student_id: 'stu_imogen', date: '2026-12-14', time: '10:00', status: 'committed', planned_topic: 'Calculating with Derivatives', summary: 'Chain rule solid, including root forms. Probability Venn diagrams need revisiting.', transitions: [{ topic: 'Calculating with Derivatives', from: 'shaky', to: 'solid' }] },
    { id: 'ses_i2', student_id: 'stu_imogen', date: '2026-12-21', time: '10:00', status: 'committed', planned_topic: 'Logarithmic Laws and Applications', summary: 'Log laws introduced. Split log(x + 1) into log x + log 1 — classic. Definition of a log is getting there.', transitions: [{ topic: 'Logarithmic Laws and Applications', from: 'unseen', to: 'introduced' }, { topic: 'Introducing Logarithms', from: 'introduced', to: 'shaky' }] },
    { id: 'ses_i3', student_id: 'stu_imogen', date: '2027-01-11', time: '10:00', status: 'planned', planned_topic: 'Logarithmic Laws and Applications' },
  ];

  // ---------------------------------------------------------------- topic_mastery seeds
  // [student, topic, status, last_seen, last_succeeded, streak, reinforce]
  const M = (student_id, topic, status, last_seen, last_succeeded, streak, reinforce, from_session) =>
    ({ student_id, topic, status, last_seen, last_succeeded: last_succeeded || null, streak: streak || 0, streak_sessions: streak ? [from_session || 'prior'] : [], reinforce_next_session: !!reinforce, reinforce_from_session: reinforce ? from_session : null, updated_at: last_seen });
  const MASTERY = [
    M('stu_zara', 'Computation with integers', 'mastered', '2026-11-12', '2026-11-12'),
    M('stu_zara', 'Fractions, decimals and percentages', 'solid', '2026-12-03', '2026-12-03'),
    M('stu_zara', 'Equations', 'shaky', '2026-12-17', '2026-12-10', 0, true, 'ses_z3'),
    M('stu_zara', 'Angle relationships', 'solid', '2026-12-10', '2026-12-10'),
    M('stu_zara', 'Area', 'solid', '2026-12-17', '2026-12-17'),
    M('stu_zara', 'Right-angled triangles (Pythagoras)', 'introduced', '2026-12-17', '2026-12-17', 1, false, 'ses_z3'),
    M('stu_zara', 'Ratios and rates', 'introduced', '2026-11-26', null),
    M('stu_zara', 'Algebraic techniques', 'shaky', '2026-12-10', '2026-12-10'),
    M('stu_zara', 'Indices', 'solid', '2026-11-19', '2026-11-19'),
    M('stu_zara', 'Length', 'mastered', '2026-12-03', '2026-12-03'),
    M('stu_zara', 'Data classification and visualisation', 'mastered', '2026-10-29', '2026-10-29'),

    M('stu_priya', 'Calculating with Derivatives', 'introduced', '2026-12-22', '2026-12-22', 0, true, 'ses_p3'),
    M('stu_priya', 'Difference Quotients', 'solid', '2026-12-08', '2026-12-08'),
    M('stu_priya', 'Gradients of Tangents', 'mastered', '2026-11-10', '2026-11-10'),
    M('stu_priya', 'The Derivative Function and its Graph', 'shaky', '2026-12-15', '2026-12-08'),
    M('stu_priya', 'Algebraic Techniques', 'mastered', '2026-12-01', '2026-12-01'),
    M('stu_priya', 'Logarithmic Laws and Applications', 'shaky', '2026-12-15', '2026-12-15'),
    M('stu_priya', 'Introducing Logarithms', 'solid', '2026-12-15', '2026-12-15'),
    M('stu_priya', 'Trigonometry', 'solid', '2026-11-24', '2026-11-24'),
    M('stu_priya', 'Radians', 'introduced', '2026-11-24', null),
    M('stu_priya', 'Introduction to Functions', 'mastered', '2026-10-20', '2026-10-20'),
    M('stu_priya', 'Linear, Quadratic and Cubic Functions', 'mastered', '2026-10-27', '2026-10-27'),

    M('stu_lachlan', 'Quadratic expressions', 'shaky', '2026-12-18', '2026-12-18', 1, false, 'ses_l2'),
    M('stu_lachlan', 'Indices', 'solid', '2026-12-04', '2026-12-04'),
    M('stu_lachlan', 'Linear relationships', 'mastered', '2026-11-13', '2026-11-13'),
    M('stu_lachlan', 'Trigonometry', 'shaky', '2026-12-11', '2026-12-11'),
    M('stu_lachlan', 'Surds', 'introduced', '2026-12-18', null),
    M('stu_lachlan', 'Equations', 'solid', '2026-12-18', '2026-12-18'),
    M('stu_lachlan', 'Algebraic techniques', 'mastered', '2026-12-04', '2026-12-04'),
    M('stu_lachlan', 'Financial mathematics', 'solid', '2026-11-20', '2026-11-20'),
    M('stu_lachlan', 'Area and surface area', 'introduced', '2026-11-27', null),

    M('stu_ethan', 'Non-right-angled Trigonometry', 'shaky', '2026-12-19', '2026-12-19'),
    M('stu_ethan', 'Right-angled Trigonometry', 'solid', '2026-12-12', '2026-12-12'),
    M('stu_ethan', 'Investments and Loans', 'shaky', '2026-12-19', '2026-11-28', 0, true, 'ses_e2'),
    M('stu_ethan', 'Annuities', 'introduced', '2026-12-12', null),
    M('stu_ethan', 'The Normal Distribution', 'solid', '2026-11-28', '2026-11-28'),
    M('stu_ethan', 'Rates and Ratios', 'mastered', '2026-11-07', '2026-11-07'),
    M('stu_ethan', 'Formulae and Equations', 'mastered', '2026-12-05', '2026-12-05'),
    M('stu_ethan', 'Money Matters', 'mastered', '2026-10-24', '2026-10-24'),
    M('stu_ethan', 'Bivariate Data Analysis', 'introduced', '2026-11-28', null),

    M('stu_imogen', 'Logarithmic Laws and Applications', 'introduced', '2026-12-21', null),
    M('stu_imogen', 'Introducing Logarithms', 'shaky', '2026-12-21', '2026-12-21'),
    M('stu_imogen', 'Algebraic Techniques', 'solid', '2026-11-30', '2026-11-30'),
    M('stu_imogen', 'Calculating with Derivatives', 'solid', '2026-12-14', '2026-12-14'),
    M('stu_imogen', 'Difference Quotients', 'mastered', '2026-11-16', '2026-11-16'),
    M('stu_imogen', 'Probability and Venn Diagrams', 'shaky', '2026-12-14', '2026-11-30'),
    M('stu_imogen', 'Trigonometry', 'mastered', '2026-12-07', '2026-12-07'),
    M('stu_imogen', 'Radians', 'solid', '2026-12-07', '2026-12-07'),
  ];
  for (const m of MASTERY) m.subject = STUDENTS.find((s) => s.id === m.student_id).course;

  // ---------------------------------------------------------------- question_log history (compact)
  // [id, session_id, question_id, outcome, misconception failure_mode | null]
  const QLOG = [
    ['ql_z101', 'ses_z1', 's4-pct-01', 'nailed', null], ['ql_z102', 'ses_z1', 's4-pct-02', 'struggled', 'pct-reverse'], ['ql_z103', 'ses_z1', 's4-pct-02', 'nailed', null],
    ['ql_z201', 'ses_z2', 's4-alg-01', 'struggled', 'alg-negative-distribute'], ['ql_z202', 'ses_z2', 's4-alg-01', 'nailed', null], ['ql_z203', 'ses_z2', 's4-ang-01', 'nailed', null],
    ['ql_z301', 'ses_z3', 's4-eq-01', 'nailed', null], ['ql_z302', 'ses_z3', 's4-eq-02', 'bombed', 'eq-distribute-first'], ['ql_z303', 'ses_z3', 's4-eq-02', 'struggled', 'eq-distribute-first'], ['ql_z304', 'ses_z3', 's4-pyt-01', 'nailed', null], ['ql_z305', 'ses_z3', 's4-pyt-02', 'struggled', 'pyth-no-root'], ['ql_z306', 'ses_z3', 's4-area-01', 'nailed', null], ['ql_z307', 'ses_z3', 's4-pyt-01', 'nailed', null],

    ['ql_p101', 'ses_p1', 'adv-fp-01', 'nailed', null], ['ql_p102', 'ses_p1', 'adv-fp-02', 'nailed', null],
    ['ql_p201', 'ses_p2', 'adv-log-01', 'nailed', null], ['ql_p202', 'ses_p2', 'adv-log-06', 'bombed', 'log-sum-split'], ['ql_p203', 'ses_p2', 'adv-log-02', 'nailed', null], ['ql_p204', 'ses_p2', 'adv-log-03', 'nailed', null],
    ['ql_p301', 'ses_p3', 'adv-ch-01', 'nailed', null], ['ql_p302', 'ses_p3', 'adv-ch-04', 'bombed', 'chain-inner-sign'], ['ql_p303', 'ses_p3', 'adv-ch-02', 'struggled', 'chain-inner'],

    ['ql_l101', 'ses_l1', 's5-trig-01', 'nailed', null], ['ql_l102', 'ses_l1', 's5-trig-02', 'struggled', null],
    ['ql_l201', 'ses_l2', 's5-quad-01', 'nailed', null], ['ql_l202', 'ses_l2', 's5-quad-02', 'bombed', 'quad-sign'], ['ql_l203', 'ses_l2', 's5-quad-01', 'nailed', null], ['ql_l204', 'ses_l2', 's5-quad-05', 'struggled', 'quad-drop-root'], ['ql_l205', 'ses_l2', 's5-surd-01', 'struggled', null],

    ['ql_e101', 'ses_e1', 'std-rt-01', 'struggled', 'rt-elev-dep'], ['ql_e102', 'ses_e1', 'std-rt-01', 'nailed', null], ['ql_e103', 'ses_e1', 'std-rt-02', 'nailed', null], ['ql_e104', 'ses_e1', 'std-ann-01', 'struggled', null],
    ['ql_e201', 'ses_e2', 'std-nrt-01', 'nailed', null], ['ql_e202', 'ses_e2', 'std-nrt-05', 'nailed', null], ['ql_e203', 'ses_e2', 'std-nrt-03', 'bombed', 'nrt-opposite'], ['ql_e204', 'ses_e2', 'std-inv-02', 'bombed', 'inv-straight-line'],

    ['ql_i101', 'ses_i1', 'adv-ch-03', 'nailed', null], ['ql_i102', 'ses_i1', 'adv-ch-05', 'nailed', null], ['ql_i103', 'ses_i1', 'adv-prob-01', 'struggled', null],
    ['ql_i201', 'ses_i2', 'adv-log-01', 'nailed', null], ['ql_i202', 'ses_i2', 'adv-log-06', 'bombed', 'log-sum-split'], ['ql_i203', 'ses_i2', 'adv-log-02', 'struggled', 'log-sum-split'],
  ];

  // ---------------------------------------------------------------- mistake_vault seeds
  // [id, student_id, failure_mode, evidence qlog ids, hits, first_seen, last_seen]
  const VAULT = [
    ['mv_z1', 'stu_zara', 'eq-distribute-first', ['ql_z302', 'ql_z303'], 2, '2026-12-17', '2026-12-17'],
    ['mv_z2', 'stu_zara', 'alg-negative-distribute', ['ql_z201'], 1, '2026-12-10', '2026-12-10'],
    ['mv_z3', 'stu_zara', 'pyth-no-root', ['ql_z305'], 1, '2026-12-17', '2026-12-17'],
    ['mv_z4', 'stu_zara', 'pct-reverse', ['ql_z102'], 1, '2026-12-03', '2026-12-03'],
    ['mv_p1', 'stu_priya', 'chain-inner-sign', ['ql_p302'], 1, '2026-12-22', '2026-12-22'],
    ['mv_p2', 'stu_priya', 'log-sum-split', ['ql_p202'], 1, '2026-12-15', '2026-12-15'],
    ['mv_p3', 'stu_priya', 'chain-inner', ['ql_p303'], 1, '2026-12-22', '2026-12-22'],
    ['mv_l1', 'stu_lachlan', 'quad-sign', ['ql_l202'], 1, '2026-12-18', '2026-12-18'],
    ['mv_l2', 'stu_lachlan', 'quad-drop-root', ['ql_l204'], 1, '2026-12-18', '2026-12-18'],
    ['mv_e1', 'stu_ethan', 'nrt-opposite', ['ql_e203'], 1, '2026-12-19', '2026-12-19'],
    ['mv_e2', 'stu_ethan', 'inv-straight-line', ['ql_e204'], 1, '2026-12-19', '2026-12-19'],
    ['mv_e3', 'stu_ethan', 'rt-elev-dep', ['ql_e101'], 1, '2026-12-12', '2026-12-12'],
    ['mv_i1', 'stu_imogen', 'log-sum-split', ['ql_i202', 'ql_i203'], 2, '2026-12-21', '2026-12-21'],
  ];

  // ---------------------------------------------------------------- Tier 1 rolling profiles
  const PROFILES = {
    stu_zara: { summary: 'Year 8, quiet start then chatty once warmed up. Responds to real-world hooks (builders, sport). Loses confidence fast after a miss — open with something she can win. Equations wobbled before the break; Pythagoras introduced with the 3-4-5 builder check.', fields: { Goal: 'Feel confident going into Year 9 (wants to stop "freezing" in tests).', 'Learns best': 'Worked example, then two of her own. Likes drawing the diagram herself.', 'Watch for': 'Rushing brackets; erasing working instead of crossing out.', Context: 'Plays netball Saturdays. Session is straight after school — bring a snack break at 30 min.' } },
    stu_priya: { summary: 'Year 11 Advanced, fast and confident; skips written steps, which is where the sign errors creep in. Chain rule started 22/12. Log laws shaky (sum-splitting). Enjoys being challenged with curveballs — use them as rewards.', fields: { Goal: 'Band 6 in Advanced; wants the option of a harder course in Year 12.', 'Learns best': 'Short explanation, straight into harder questions. Hates repetition.', 'Watch for': 'Mental-maths shortcuts on inner derivatives; not writing "let u =".', Context: 'Debating team on Tuesdays. Term 1 assessment: calculus test in week 5.' } },
    stu_lachlan: { summary: 'Year 10, steady worker, wants to get onto the harder maths path. Monic factorising close; sign errors when the constant is negative. Needs a diagram for every trig word problem.', fields: { Goal: 'Get into the top maths class (5.3 content) for Year 11 Advanced.', 'Learns best': 'Patterns and tables of factor pairs; checks by expanding.', 'Watch for': 'Giving one root and stopping.', Context: 'Plays club soccer; energy drops late in the session.' } },
    stu_ethan: { summary: 'Year 12 Standard 2, HSC year. Practical thinker — real contexts land. Sine rule fine; cosine rule angle questions and depreciation method choice are the gaps. Time-poor (part-time job), so sessions must be tight and exam-focused.', fields: { Goal: 'Band 5 in Standard 2; needs it for a TAFE-to-uni pathway.', 'Learns best': 'Exam-style questions with marks shown, then the marking criteria.', 'Watch for': 'Not drawing the triangle; calculator left in radians.', Context: 'Works at a hardware store Thursdays and Sundays.' } },
    stu_imogen: { summary: 'Year 11 Advanced, methodical and careful; strong in calculus. Log laws introduced 21/12; keeps splitting log of a sum. Prefers to understand why a rule works before using it.', fields: { Goal: 'Understand it properly, not just get marks. Interested in data science.', 'Learns best': 'Derive the rule together, then practise. Likes counterexamples.', 'Watch for': 'Over-checking and running out of time on tests.', Context: 'Plays cello; orchestra tour in late January.' } },
  };
  const PROFILE_MAX_CHARS = 600;

  // ---------------------------------------------------------------- Tier 2 episodic timeline
  // [id, student_id, date, type, text, session_id]
  const TIMELINE = [
    ['ep_z1', 'stu_zara', '2026-12-03', 'breakthrough', 'Percentages clicked when framed as "what you actually pay".', 'ses_z1'],
    ['ep_z2', 'stu_zara', '2026-12-10', 'struggle', 'Second-bracket negatives (−2(x − 4)) caught her twice.', 'ses_z2'],
    ['ep_z3', 'stu_zara', '2026-12-17', 'affect', 'Went quiet after bombing an equation; perked up with the 3-4-5 builder story.', 'ses_z3'],
    ['ep_z4', 'stu_zara', '2026-12-17', 'personal', 'Netball grading over the holidays — nervous about it.', 'ses_z3'],
    ['ep_p1', 'stu_priya', '2026-12-08', 'breakthrough', 'First principles: wrote the full limit setup unprompted.', 'ses_p1'],
    ['ep_p2', 'stu_priya', '2026-12-15', 'struggle', 'Split log(a + b) into log a + log b on a curveball.', 'ses_p2'],
    ['ep_p3', 'stu_priya', '2026-12-22', 'struggle', 'Inner derivative of (5 − x) taken as +1; sign lost.', 'ses_p3'],
    ['ep_p4', 'stu_priya', '2026-12-22', 'goal', 'Wants to decide on her Year 12 maths course by the end of Term 1.', 'ses_p3'],
    ['ep_l1', 'stu_lachlan', '2026-12-11', 'logistics', 'Asked to move to 4:30 pm on Fridays because of soccer training.', 'ses_l1'],
    ['ep_l2', 'stu_lachlan', '2026-12-18', 'struggle', 'Factor pairs with negative c: picked (+7, −2) for x² − 5x − 14.', 'ses_l2'],
    ['ep_e1', 'stu_ethan', '2026-12-12', 'breakthrough', 'Drawing the horizontal line fixed elevation/depression for good.', 'ses_e1'],
    ['ep_e2', 'stu_ethan', '2026-12-19', 'personal', 'Extra shifts at work over Christmas — tired but keen.', 'ses_e2'],
    ['ep_e3', 'stu_ethan', '2026-12-19', 'struggle', 'Cosine rule for an angle: put the wrong side on its own.', 'ses_e2'],
    ['ep_i1', 'stu_imogen', '2026-12-14', 'breakthrough', 'Chain rule with roots — rewrote as fractional indices without a prompt.', 'ses_i1'],
    ['ep_i2', 'stu_imogen', '2026-12-21', 'struggle', 'log(x + 1) → log x + log 1. Counterexample with numbers helped.', 'ses_i2'],
    ['ep_i3', 'stu_imogen', '2026-12-21', 'personal', 'Orchestra tour late January — will miss one session.', 'ses_i2'],
  ];

  // ---------------------------------------------------------------- sample post-session brain-dumps (messy on purpose)
  const SAMPLE_DUMPS = {
    stu_zara: "warm up went ok, equations still a bit iffy - she expanded only the first term again on the brackets one but caught it herself second time. pythag clicked!! did the ladder one with no help. TV one she added instead of subtracting at first. forgot to square root once. netball grading went well apparently, she's in div 2. next week: maybe pythag word problems + bit of area",
    stu_priya: "chain rule finally clicked after the 2nd one, she was flying on the (3x+2)^5 type ones. still that sign thing on (5-x) - minus inside. log laws were shaky again she kept splitting log of a sum lol. pretty sure she's got sine rule sorted too. stressed about the calculus test wk 5, mum wants an update before school goes back. next session: tangents + chain rule combo",
    stu_lachlan: "factorising way better. got the sign pairs right on x^2-5x-14 type ones after the table trick. still gave one solution and stopped on a solving one. difference of squares fine. soccer pre season starts next week, might be tired. next time: non-monic",
    stu_ethan: "cosine rule angle one - labelling better, he wrote opposite side first. calculator was in radians for one q (got a weird answer, figured it out). depreciation - did declining balance right this time i think. bearings question he drew it nicely. tired from work. next: area of a triangle + exam style",
    stu_imogen: "log laws: did the counterexample thing again and it stuck I reckon. didnt check the domain on the log equation, got x = -3 as well. chain rule retrieval fine. orchestra tour confirmed, away 25/01. next: exponential equations",
  };

  return { DEMO_TODAY, COURSES, PLAIN, FAILURE_MODES, BANK, TOPIC_KEYWORDS, STUDENTS, SESSIONS, MASTERY, QLOG, VAULT, PROFILES, PROFILE_MAX_CHARS, TIMELINE, SAMPLE_DUMPS };
});
