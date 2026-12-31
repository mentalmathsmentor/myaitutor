/* MAIT student interface prototype — sample data only.
 * Every person here is fictional. Questions and worked solutions are original.
 * Topic names are paraphrased (not NESA wording). Outcome codes shown only where confident.
 */
(function () {
  const R = String.raw;

  // Mastery statuses mirror canon §7: unseen → introduced → shaky → solid → mastered.
  // lastSeen = days before "today" (converted to real dates on first load).
  const students = {
    jordan: {
      id: 'jordan',
      name: 'Jordan',
      initial: 'J',
      year: 11,
      subject: 'Mathematics Advanced',
      courseLabel: 'Year 11 · Mathematics Advanced',
      school: 'Sample High School',
      streakDaysAgo: [1, 2, 3, 4, 5, 6],
      strands: [
        { id: 'fn', name: 'Functions', code: 'MA-F1' },
        { id: 'trig', name: 'Trigonometry', code: 'MA-T1/T2' },
        { id: 'calc', name: 'Calculus', code: 'MA-C1' },
        { id: 'exp', name: 'Exponentials & logs', code: 'MA-E1' },
        { id: 'stat', name: 'Probability & stats', code: 'MA-S1' }
      ],
      topics: [
        { id: 'adv-fn-working', strand: 'fn', name: 'Working with functions', status: 'solid', lastSeen: 9, bloom: 2 },
        { id: 'adv-fn-models', strand: 'fn', name: 'Linear, quadratic & cubic models', status: 'mastered', lastSeen: 30, bloom: 4 },
        { id: 'adv-fn-index', strand: 'fn', name: 'Index laws & surds', status: 'solid', lastSeen: 20, bloom: 2 },
        { id: 'adv-fn-simult', strand: 'fn', name: 'Simultaneous equations', status: 'introduced', lastSeen: 4, bloom: 1 },
        { id: 'adv-trig-exact', strand: 'trig', name: 'Exact values & trig ratios', status: 'shaky', lastSeen: 6, bloom: 1 },
        { id: 'adv-trig-rad', strand: 'trig', name: 'Radians & arc length', status: 'unseen', lastSeen: null, bloom: 0 },
        { id: 'adv-trig-eq', strand: 'trig', name: 'Solving trig equations', status: 'introduced', lastSeen: 3, bloom: 1 },
        { id: 'adv-trig-id', strand: 'trig', name: 'Trig identities', status: 'unseen', lastSeen: null, bloom: 0 },
        { id: 'adv-calc-grad', strand: 'calc', name: 'Gradients & first principles', status: 'solid', lastSeen: 12, bloom: 3 },
        { id: 'adv-calc-power', strand: 'calc', name: 'Power rule', status: 'mastered', lastSeen: 48, bloom: 3 },
        { id: 'adv-calc-chain', strand: 'calc', name: 'Chain, product & quotient rules', status: 'shaky', lastSeen: 7, bloom: 1 },
        { id: 'adv-calc-tangents', strand: 'calc', name: 'Tangents & normals', status: 'introduced', lastSeen: 1, bloom: 1 },
        { id: 'adv-exp-logs', strand: 'exp', name: 'Logarithm laws', status: 'shaky', lastSeen: 5, bloom: 1 },
        { id: 'adv-exp-eq', strand: 'exp', name: 'Exponential equations', status: 'introduced', lastSeen: 2, bloom: 1 },
        { id: 'adv-exp-e', strand: 'exp', name: "Euler's number & natural logs", status: 'unseen', lastSeen: null, bloom: 0 },
        { id: 'adv-stat-prob', strand: 'stat', name: 'Probability & Venn diagrams', status: 'solid', lastSeen: 25, bloom: 2 },
        { id: 'adv-stat-drv', strand: 'stat', name: 'Discrete random variables', status: 'unseen', lastSeen: null, bloom: 0 }
      ],
      vault: [
        { topicId: 'adv-calc-chain', fm: 'Forgot to multiply by the derivative of the inside', ec: 'procedural', count: 2, firstSeen: 9, beaten: null },
        { topicId: 'adv-trig-exact', fm: 'Swapped sin 30° and sin 60°', ec: 'recall', count: 3, firstSeen: 21, beaten: 11 },
        { topicId: 'adv-exp-logs', fm: 'Split log(a + b) into log a + log b', ec: 'conceptual', count: 1, firstSeen: 16, beaten: 5 },
        { topicId: 'adv-fn-working', fm: 'Left the endpoint out of a domain', ec: 'careless', count: 2, firstSeen: 30, beaten: 9 }
      ],
      wins: [
        { daysAgo: 1, text: 'Nailed 3 power-rule cards with zero hints' },
        { daysAgo: 2, text: 'Fixed a chain-rule slip yourself before sending' },
        { daysAgo: 5, text: 'Logarithm laws: moved from red to amber' }
      ]
    },
    ari: {
      id: 'ari',
      name: 'Ari',
      initial: 'A',
      year: 8,
      subject: 'Stage 4 Mathematics',
      courseLabel: 'Year 8 · Mathematics',
      school: 'Sample High School',
      streakDaysAgo: [1, 2],
      strands: [
        { id: 'num', name: 'Number', code: 'code: TBC' },
        { id: 'alg', name: 'Algebra', code: 'code: TBC' },
        { id: 'meas', name: 'Measurement', code: 'code: TBC' },
        { id: 'space', name: 'Space & geometry', code: 'code: TBC' },
        { id: 'stat', name: 'Statistics & probability', code: 'code: TBC' }
      ],
      topics: [
        { id: 's4-int', strand: 'num', name: 'Integers', status: 'mastered', lastSeen: 50, bloom: 3 },
        { id: 's4-fdp', strand: 'num', name: 'Fractions, decimals & percentages', status: 'solid', lastSeen: 16, bloom: 2 },
        { id: 's4-ratio', strand: 'num', name: 'Ratios & rates', status: 'introduced', lastSeen: 7, bloom: 1 },
        { id: 's4-alg', strand: 'alg', name: 'Algebraic techniques', status: 'solid', lastSeen: 10, bloom: 2 },
        { id: 's4-eq', strand: 'alg', name: 'Equations', status: 'shaky', lastSeen: 3, bloom: 1 },
        { id: 's4-linear', strand: 'alg', name: 'Linear relationships', status: 'introduced', lastSeen: 5, bloom: 0 },
        { id: 's4-area', strand: 'meas', name: 'Area', status: 'solid', lastSeen: 18, bloom: 2 },
        { id: 's4-vol', strand: 'meas', name: 'Volume', status: 'unseen', lastSeen: null, bloom: 0 },
        { id: 's4-pyth', strand: 'meas', name: "Pythagoras' theorem", status: 'introduced', lastSeen: 1, bloom: 0 },
        { id: 's4-angles', strand: 'space', name: 'Angle relationships', status: 'mastered', lastSeen: 20, bloom: 3 },
        { id: 's4-data', strand: 'stat', name: 'Data & graphs', status: 'unseen', lastSeen: null, bloom: 0 },
        { id: 's4-prob', strand: 'stat', name: 'Probability', status: 'unseen', lastSeen: null, bloom: 0 }
      ],
      vault: [
        { topicId: 's4-eq', fm: 'Moved +5 across without changing the sign', ec: 'procedural', count: 2, firstSeen: 6, beaten: null },
        { topicId: 's4-fdp', fm: 'Added the tops and the bottoms of fractions', ec: 'conceptual', count: 2, firstSeen: 24, beaten: 16 }
      ],
      wins: [
        { daysAgo: 1, text: 'First go at Pythagoras — you found the hypotenuse' },
        { daysAgo: 2, text: 'Two-day streak started' }
      ]
    }
  };

  // ---------- Question bank (original questions, checked worked solutions) ----------
  // check.type: num | expr | set | pair.  misconceptions[].test(g, nums) -> bool, g = normalised guess.
  const near = (a, b, t) => Math.abs(a - b) <= (t || 0.01);
  const has = (nums, v, t) => nums.some(n => near(n, v, t));

  const questions = [
    // ===== Year 11 Mathematics Advanced =====
    {
      id: 'adv-pow-1', topicId: 'adv-calc-power', bloom: 2,
      prompt: R`Differentiate $f(x) = 3x^4 - 2x^2 + 5$.`,
      check: { type: 'expr', accept: ['12x^3-4x', '-4x+12x^3'] },
      misconceptions: [
        { test: g => /12x\^3-4x\+5/.test(g), fm: 'Kept the constant term after differentiating', ec: 'procedural',
          reply: R`So close. The $+5$ snuck through though. What's the gradient of a flat line like $y = 5$?` },
        { test: g => /12x\^4/.test(g), fm: "Didn't drop the power by one", ec: 'procedural',
          reply: R`You multiplied by the power — nice. But the power itself should drop by one. What does $x^4$ become?` },
        { test: g => /12x\^3-2x/.test(g), fm: 'Only half-applied the power rule', ec: 'procedural',
          reply: R`First term's spot on. Second term: bring the 2 down *and* multiply it by the $-2$. What do you get?` }
      ],
      ladder: {
        nudge: R`Each term gets differentiated on its own. What does the power rule do to $x^n$?`,
        method: R`Power rule: $\dfrac{d}{dx}\,x^n = nx^{n-1}$. A constant on its own differentiates to $0$.`,
        step: R`First term: $\dfrac{d}{dx}\,3x^4 = 3 \cdot 4x^3 = 12x^3$.`,
        full: [R`f'(x) = 3 \cdot 4x^{3} - 2 \cdot 2x^{1} + 0`, R`f'(x) = 12x^3 - 4x`],
        answer: R`f'(x) = 12x^3 - 4x`
      }
    },
    {
      id: 'adv-chain-1', topicId: 'adv-calc-chain', bloom: 2,
      prompt: R`Differentiate $y = (2x + 1)^5$.`,
      check: { type: 'expr', accept: ['10(2x+1)^4', '(2x+1)^4*10'] },
      misconceptions: [
        { test: g => /^5\(2x\+1\)\^4$/.test(g), fm: 'Forgot to multiply by the derivative of the inside', ec: 'procedural',
          reply: R`You've done the outside perfectly. Now, what's hiding inside the bracket, and how fast is *it* changing?` },
        { test: g => /^10\(2x\+1\)\^5$/.test(g), fm: "Didn't drop the power by one", ec: 'procedural',
          reply: R`The $\times 2$ is there, love it. Check the power on the bracket though. What happens to it when you differentiate?` }
      ],
      ladder: {
        nudge: R`There's a function inside a function. What's the "outside" and what's the "inside"?`,
        method: R`Chain rule: $\dfrac{dy}{dx} = \dfrac{dy}{du} \cdot \dfrac{du}{dx}$, with $u = 2x + 1$.`,
        step: R`$y = u^5 \Rightarrow \dfrac{dy}{du} = 5u^4$, and $\dfrac{du}{dx} = 2$.`,
        full: [R`\dfrac{dy}{dx} = 5(2x+1)^4 \times 2`, R`\dfrac{dy}{dx} = 10(2x+1)^4`],
        answer: R`\dfrac{dy}{dx} = 10(2x+1)^4`
      }
    },
    {
      id: 'adv-tan-1', topicId: 'adv-calc-tangents', bloom: 2,
      prompt: R`Find the gradient of the tangent to $y = x^2 - 3x$ at the point where $x = 4$.`,
      check: { type: 'num', value: 5 },
      misconceptions: [
        { test: (g, n) => n.length === 1 && near(n[0], 4), fm: 'Substituted into y instead of dy/dx', ec: 'conceptual',
          reply: R`$4$ is the $y$-value at $x = 4$. You've found *where* the point is, not how steep it is. Which tool tells you steepness?` },
        { test: (g, n) => n.length === 1 && near(n[0], 8), fm: 'Dropped a term when differentiating', ec: 'careless',
          reply: R`You've got the $2x$ part working. What happened to the $-3x$?` }
      ],
      ladder: {
        nudge: R`Steepness at one exact point comes from which tool?`,
        method: R`Gradient of the tangent $= \dfrac{dy}{dx}$, evaluated at that point.`,
        step: R`$\dfrac{dy}{dx} = 2x - 3$`,
        full: [R`\dfrac{dy}{dx} = 2x - 3`, R`\text{At } x = 4:\; 2(4) - 3 = 5`, R`\text{Gradient} = 5`],
        answer: R`m = 5`
      }
    },
    {
      id: 'adv-sim-1', topicId: 'adv-fn-simult', bloom: 2,
      prompt: R`Solve simultaneously: $2x + y = 7$ and $x - y = 2$.`,
      check: { type: 'pair', values: { x: 3, y: 1 } },
      misconceptions: [
        { test: (g, n, p) => p && near(p.x, 3) && !near(p.y, 1), fm: 'Back-substituted with a sign slip', ec: 'careless',
          reply: R`Your $x$ is spot on. Pop it back into *both* equations. Does your $y$ survive the check?` }
      ],
      ladder: {
        nudge: R`Notice the $+y$ in one and $-y$ in the other. What happens if you add the equations?`,
        method: R`Elimination: add the two equations so the $y$ terms cancel.`,
        step: R`$(2x + y) + (x - y) = 7 + 2 \Rightarrow 3x = 9$`,
        full: [R`3x = 9 \Rightarrow x = 3`, R`3 - y = 2 \Rightarrow y = 1`, R`\text{Check: } 2(3) + 1 = 7 \;\checkmark`],
        answer: R`x = 3,\; y = 1`
      }
    },
    {
      id: 'adv-dom-1', topicId: 'adv-fn-working', bloom: 1,
      prompt: R`State the natural domain of $f(x) = \sqrt{x - 3}$.`,
      check: { type: 'expr', accept: ['x>=3', '3<=x', '[3,inf)', '[3,infinity)', '{x:x>=3}', 'x>=3,xisreal'] },
      misconceptions: [
        { test: g => /^x>3$|^3<x$/.test(g), fm: 'Left the endpoint out of a domain', ec: 'careless',
          reply: R`So close. Can $x$ actually *equal* 3? What's $\sqrt{0}$?` },
        { test: g => /^x>=?0$/.test(g), fm: 'Used the domain of √x instead of √(x − 3)', ec: 'conceptual',
          reply: R`That's the rule for plain $\sqrt{x}$. Here it's the whole *inside* that can't go negative. What's inside?` }
      ],
      ladder: {
        nudge: R`In real numbers, what's not allowed under a square root?`,
        method: R`Set the expression under the root $\geq 0$ and solve.`,
        step: R`$x - 3 \geq 0$`,
        full: [R`x - 3 \geq 0`, R`x \geq 3`, R`\text{Domain: } x \geq 3 \;\text{ i.e. } [3, \infty)`],
        answer: R`x \geq 3`
      }
    },
    {
      id: 'adv-idx-1', topicId: 'adv-fn-index', bloom: 1,
      prompt: R`Evaluate $8^{\frac{2}{3}}$ without a calculator.`,
      check: { type: 'num', value: 4 },
      misconceptions: [
        { test: (g, n) => n.length && (near(n[0], 16 / 3) || /16\/3/.test(g)), fm: 'Multiplied the base by the index', ec: 'conceptual',
          reply: R`Careful, the index isn't a multiplier. Which part of $\frac{2}{3}$ means "take a root"?` },
        { test: (g, n) => n.length === 1 && near(n[0], 2), fm: 'Stopped after the root step', ec: 'careless',
          reply: R`That's the cube-root step done. One more move: what's the $2$ on top asking you to do?` }
      ],
      ladder: {
        nudge: R`Split the fraction up. One part is a root, the other is a power.`,
        method: R`$a^{\frac{m}{n}} = \left(\sqrt[n]{a}\right)^m$. Do the root first, it keeps numbers small.`,
        step: R`$\sqrt[3]{8} = 2$`,
        full: [R`8^{\frac{2}{3}} = \left(\sqrt[3]{8}\right)^2`, R`= 2^2`, R`= 4`],
        answer: R`4`
      }
    },
    {
      id: 'adv-exact-1', topicId: 'adv-trig-exact', bloom: 0,
      prompt: R`Write the exact value of $\sin 60^\circ$.`,
      check: { type: 'expr', accept: ['sqrt3/2', 'sqrt(3)/2', '(sqrt3)/2', '(sqrt(3))/2', 'root3/2', '1/2sqrt3', '(1/2)sqrt3'] },
      misconceptions: [
        { test: g => /^1\/2$|^0\.5$/.test(g), fm: 'Swapped sin 30° and sin 60°', ec: 'recall',
          reply: R`That's $\sin 30^\circ$, the classic swap. Picture the half-equilateral triangle: which side sits opposite the $60^\circ$ angle?` },
        { test: (g, n) => n.length === 1 && near(n[0], 0.866, 0.002), fm: 'Gave a decimal when an exact value was asked', ec: 'careless',
          reply: R`Right number, wrong outfit. That's the decimal. "Exact" means a surd. Which fraction with a root gives $0.866\ldots$?` }
      ],
      ladder: {
        nudge: R`Sketch the half-equilateral triangle with sides $1$, $2$ and… what's the third?`,
        method: R`In the $30^\circ$–$60^\circ$–$90^\circ$ triangle: hypotenuse $2$, short side $1$, long side $\sqrt{3}$. Then $\sin = \dfrac{\text{opp}}{\text{hyp}}$.`,
        step: R`The side opposite $60^\circ$ is the long one, $\sqrt{3}$.`,
        full: [R`\sin 60^\circ = \dfrac{\text{opposite}}{\text{hypotenuse}}`, R`= \dfrac{\sqrt{3}}{2}`],
        answer: R`\dfrac{\sqrt{3}}{2}`
      }
    },
    {
      id: 'adv-trigeq-1', topicId: 'adv-trig-eq', bloom: 2,
      prompt: R`Solve $2\sin\theta = 1$ for $0^\circ \leq \theta \leq 360^\circ$.`,
      check: { type: 'set', values: [30, 150] },
      misconceptions: [
        { test: (g, n) => n.length === 1 && near(n[0], 30), fm: 'Missed the second solution', ec: 'conceptual',
          reply: R`$30^\circ$ is one of them. Sine is positive in *two* quadrants though. Where's the other one hiding?` },
        { test: (g, n) => has(n, 30) && has(n, 330), fm: 'Picked a quadrant where sine is negative', ec: 'conceptual',
          reply: R`$330^\circ$ has a *negative* sine. Which quadrants make sine positive? (ASTC might help.)` }
      ],
      ladder: {
        nudge: R`Get $\sin\theta$ on its own first. What does it equal?`,
        method: R`$\sin\theta = \tfrac{1}{2}$. Find the related angle, then use ASTC to see where sine is positive.`,
        step: R`Related angle $= 30^\circ$. Sine is positive in quadrants 1 and 2.`,
        full: [R`\sin\theta = \tfrac{1}{2}`, R`\theta = 30^\circ \;\text{(Q1)}`, R`\theta = 180^\circ - 30^\circ = 150^\circ \;\text{(Q2)}`, R`\theta = 30^\circ,\ 150^\circ`],
        answer: R`\theta = 30^\circ,\ 150^\circ`
      }
    },
    {
      id: 'adv-expeq-1', topicId: 'adv-exp-eq', bloom: 2,
      prompt: R`Solve $2^x = 32$.`,
      check: { type: 'num', value: 5 },
      misconceptions: [
        { test: (g, n) => n.length === 1 && near(n[0], 16), fm: 'Divided instead of using powers', ec: 'conceptual',
          reply: R`$16$ is half of $32$, but we're after a *power*, not a division. How many 2s multiply together to make 32?` }
      ],
      ladder: {
        nudge: R`Can you write $32$ as a power of $2$?`,
        method: R`Match the bases: if $2^x = 2^k$ then $x = k$.`,
        step: R`$32 = 2 \times 2 \times 2 \times 2 \times 2 = 2^5$`,
        full: [R`2^x = 32 = 2^5`, R`x = 5`],
        answer: R`x = 5`
      }
    },
    {
      id: 'adv-log-1', topicId: 'adv-exp-logs', bloom: 1,
      prompt: R`Evaluate $\log_3 81$.`,
      check: { type: 'num', value: 4 },
      misconceptions: [
        { test: (g, n) => n.length === 1 && near(n[0], 27), fm: 'Treated a log like a division', ec: 'conceptual',
          reply: R`$81 \div 3 = 27$, but a log asks a different question: $3$ to the power of *what* gives $81$?` }
      ],
      ladder: {
        nudge: R`Rewrite it as a question: $3^{\,?} = 81$.`,
        method: R`$\log_a b = c \iff a^c = b$`,
        step: R`$3^2 = 9$, $3^3 = 27$, keep going…`,
        full: [R`\log_3 81 = c \iff 3^c = 81`, R`3^4 = 81`, R`\log_3 81 = 4`],
        answer: R`4`
      }
    },

    // ===== Year 8 (Stage 4 Mathematics) =====
    {
      id: 's4-pyth-tradie', topicId: 's4-pyth', bloom: 2, realWorld: 'tradie',
      title: 'Is this corner square?',
      prompt: R`Sam's a carpenter framing a deck. From the corner, they mark $3$ m along one joist and $4$ m along the other, then measure the diagonal between the two marks. If the corner is a perfect right angle, how long should that diagonal be?`,
      check: { type: 'num', value: 5 }, unit: 'm', unitRe: /\d\s*(m\b|metres?|meters?)/i,
      misconceptions: [
        { test: (g, n) => n.length && near(n[0], 7), fm: 'Added side lengths instead of their squares', ec: 'conceptual',
          reply: R`You've added the sides. Pythagoras works with the *squares* of the sides. Try $3^2$ and $4^2$ and see what you get.` },
        { test: (g, n) => n.length && near(n[0], 25), fm: 'Forgot the square root at the end', ec: 'procedural',
          reply: R`$25$ is $c^2$. You're one step away. What undoes a square?` }
      ],
      ladder: {
        nudge: R`The diagonal is the longest side of a right-angled triangle. What's that side called?`,
        method: R`Pythagoras: $c^2 = a^2 + b^2$, where $c$ is the hypotenuse.`,
        step: R`$c^2 = 3^2 + 4^2 = 9 + 16 = 25$`,
        full: [R`c^2 = 3^2 + 4^2`, R`c^2 = 25`, R`c = \sqrt{25} = 5 \text{ m}`],
        answer: R`5 \text{ m}`
      },
      resource: { label: 'See tradies use the 3-4-5 trick', query: '3 4 5 rule square corner carpentry' }
    },
    {
      id: 's4-pyth-hyp', topicId: 's4-pyth', bloom: 2,
      prompt: R`A right-angled triangle has shorter sides of $6$ cm and $8$ cm. Find the length of the hypotenuse.`,
      check: { type: 'num', value: 10 }, unit: 'cm', unitRe: /\d\s*(cm\b|centimet)/i,
      misconceptions: [
        { test: (g, n) => n.length && near(n[0], 14), fm: 'Added side lengths instead of their squares', ec: 'conceptual',
          reply: R`That's $6 + 8$. Pythagoras squares the sides first. What's $6^2 + 8^2$?` },
        { test: (g, n) => n.length && near(n[0], 100), fm: 'Forgot the square root at the end', ec: 'procedural',
          reply: R`$100$ is the hypotenuse *squared*. One more step!` }
      ],
      ladder: {
        nudge: R`Which side is the hypotenuse, and which formula links all three sides?`,
        method: R`$c^2 = a^2 + b^2$`,
        step: R`$c^2 = 36 + 64 = 100$`,
        full: [R`c^2 = 6^2 + 8^2 = 100`, R`c = \sqrt{100} = 10 \text{ cm}`],
        answer: R`10 \text{ cm}`
      }
    },
    {
      id: 's4-pyth-short', topicId: 's4-pyth', bloom: 3,
      prompt: R`A right-angled triangle has a hypotenuse of $13$ cm and one shorter side of $5$ cm. Find the other shorter side.`,
      check: { type: 'num', value: 12 }, unit: 'cm', unitRe: /\d\s*(cm\b|centimet)/i,
      misconceptions: [
        { test: (g, n) => n.length && near(n[0], Math.sqrt(194), 0.05), fm: 'Added squares when finding a shorter side', ec: 'conceptual',
          reply: R`Looks like you added the squares. That would make it *longer* than the hypotenuse. When you're after a shorter side, what changes?` },
        { test: (g, n) => n.length && near(n[0], 144), fm: 'Forgot the square root at the end', ec: 'procedural',
          reply: R`$144$ is the side *squared*. Nearly there!` }
      ],
      ladder: {
        nudge: R`The hypotenuse is the biggest. So should your answer be bigger or smaller than $13$?`,
        method: R`Rearrange: $a^2 = c^2 - b^2$.`,
        step: R`$a^2 = 169 - 25 = 144$`,
        full: [R`a^2 = 13^2 - 5^2 = 169 - 25 = 144`, R`a = \sqrt{144} = 12 \text{ cm}`],
        answer: R`12 \text{ cm}`
      }
    },
    {
      id: 's4-fdp-pct', topicId: 's4-fdp', bloom: 2,
      prompt: R`A hoodie costs \$80. How much is $15\%$ of that price?`,
      check: { type: 'num', value: 12 },
      misconceptions: [
        { test: (g, n) => n.length && near(n[0], 68), fm: 'Found the remainder instead of the percentage', ec: 'careless',
          reply: R`That's the price *after* taking 15% off. The question just wants the 15% bit itself.` },
        { test: (g, n) => n.length && near(n[0], 80 / 15, 0.02), fm: 'Divided by the percentage', ec: 'conceptual',
          reply: R`"Percent" means "out of 100". So $15\%$ is $\frac{15}{100}$ of \$80. What's that?` }
      ],
      ladder: {
        nudge: R`What's $10\%$ of \$80? Can you build $15\%$ out of that?`,
        method: R`$15\% = 10\% + 5\%$, and $5\%$ is half of $10\%$.`,
        step: R`$10\%$ of \$80 is \$8, so $5\%$ is \$4.`,
        full: [R`10\% \text{ of } \$80 = \$8`, R`5\% \text{ of } \$80 = \$4`, R`15\% = \$8 + \$4 = \$12`],
        answer: R`\$12`
      }
    },
    {
      id: 's4-fdp-frac', topicId: 's4-fdp', bloom: 2,
      prompt: R`Work out $\dfrac{3}{4} + \dfrac{2}{5}$.`,
      check: { type: 'num', value: 1.15, exactHint: true },
      misconceptions: [
        { test: g => /^5\/9$/.test(g), fm: 'Added the tops and the bottoms of fractions', ec: 'conceptual',
          reply: R`Adding tops and bottoms is the classic trap. Can you add quarters and fifths straight away, or do they need to be the same-sized pieces first?` }
      ],
      ladder: {
        nudge: R`Quarters and fifths are different-sized pieces. What size could they both turn into?`,
        method: R`Use a common denominator. $4 \times 5 = 20$ works.`,
        step: R`$\dfrac{3}{4} = \dfrac{15}{20}$ and $\dfrac{2}{5} = \dfrac{8}{20}$`,
        full: [R`\dfrac{15}{20} + \dfrac{8}{20} = \dfrac{23}{20}`, R`= 1\tfrac{3}{20}`],
        answer: R`\dfrac{23}{20} = 1\tfrac{3}{20}`
      }
    },
    {
      id: 's4-eq-1', topicId: 's4-eq', bloom: 2,
      prompt: R`Solve $3x + 5 = 20$.`,
      check: { type: 'num', value: 5 },
      misconceptions: [
        { test: (g, n) => n.length && near(n[0], 25 / 3, 0.02), fm: 'Moved +5 across without changing the sign', ec: 'procedural',
          reply: R`Looks like the $+5$ jumped across and stayed a plus. What's the opposite of adding 5?` },
        { test: (g, n) => n.length && near(n[0], 15), fm: 'Stopped one step early', ec: 'careless',
          reply: R`$15$ is what $3x$ equals. One more step to get $x$ on its own!` }
      ],
      ladder: {
        nudge: R`What's being done to $x$, and in what order? Undo it backwards.`,
        method: R`Subtract $5$ from both sides, then divide both sides by $3$.`,
        step: R`$3x = 15$`,
        full: [R`3x + 5 = 20`, R`3x = 15`, R`x = 5`],
        answer: R`x = 5`
      }
    },
    {
      id: 's4-lin-grad', topicId: 's4-linear', bloom: 2,
      prompt: R`Find the gradient of the line through $(1, 2)$ and $(3, 8)$.`,
      check: { type: 'num', value: 3 },
      misconceptions: [
        { test: (g, n) => n.length && near(n[0], 1 / 3, 0.01), fm: 'Calculated run over rise', ec: 'procedural',
          reply: R`You've got rise and run the wrong way up. Gradient is how far it goes *up* for each step *across*.` }
      ],
      ladder: {
        nudge: R`How far up does the line go? How far across?`,
        method: R`$m = \dfrac{\text{rise}}{\text{run}} = \dfrac{y_2 - y_1}{x_2 - x_1}$`,
        step: R`Rise $= 8 - 2 = 6$, run $= 3 - 1 = 2$.`,
        full: [R`m = \dfrac{8 - 2}{3 - 1}`, R`= \dfrac{6}{2} = 3`],
        answer: R`m = 3`
      }
    },
    {
      id: 's4-area-tri', topicId: 's4-area', bloom: 2,
      prompt: R`A triangle has a base of $10$ cm and a perpendicular height of $6$ cm. Find its area.`,
      check: { type: 'num', value: 30 }, unit: 'cm²', unitRe: /\d\s*(cm\s*(\^?2|²)|square\s*c|sq\s*cm)/i,
      misconceptions: [
        { test: (g, n) => n.length && near(n[0], 60), fm: 'Forgot to halve for a triangle', ec: 'procedural',
          reply: R`$60$ is the rectangle the triangle fits inside. What fraction of that rectangle is the triangle?` },
        { test: (g, n) => n.length && near(n[0], 16), fm: 'Added base and height', ec: 'conceptual',
          reply: R`Area is about how much space is covered, so we multiply rather than add. Have another look?` }
      ],
      ladder: {
        nudge: R`Picture the rectangle around the triangle. How much of it does the triangle fill?`,
        method: R`$A = \tfrac{1}{2} \times b \times h$`,
        step: R`$\tfrac{1}{2} \times 10 \times 6$`,
        full: [R`A = \tfrac{1}{2} \times 10 \times 6`, R`A = 30 \text{ cm}^2`],
        answer: R`30 \text{ cm}^2`
      }
    }
  ];

  // ---------- Ask Mate canned responses ----------
  // Known homework-style problems Mate can "check" (stands in for the checked-solution bank).
  const chatProblems = [
    { id: 'quad', course: 'jordan', re: /x\^?2\s*-\s*5x\s*\+\s*6|x²\s*[-−]\s*5x\s*\+\s*6/i,
      label: R`$x^2 - 5x + 6 = 0$`, check: { type: 'set', values: [2, 3] },
      nudge: R`Think of two numbers that multiply to $6$ and add to $-5$. What are they?`,
      full: [R`x^2 - 5x + 6 = 0`, R`(x - 2)(x - 3) = 0`, R`x = 2 \;\text{ or }\; x = 3`] },
    { id: 'chain', course: 'jordan', re: /\(3x\s*-\s*2\)\^?4|\(3x\s*[-−]\s*2\)⁴/i,
      label: R`$\dfrac{d}{dx}(3x - 2)^4$`, check: { type: 'expr', accept: ['12(3x-2)^3'] },
      nudge: R`Outside first: what does $u^4$ differentiate to? Then don't forget the inside.`,
      full: [R`u = 3x - 2,\; \dfrac{du}{dx} = 3`, R`\dfrac{dy}{dx} = 4(3x-2)^3 \times 3`, R`= 12(3x-2)^3`] },
    { id: 'hyp', course: 'ari', re: /5\s*(and|&|,)\s*12|12\s*(and|&|,)\s*5/i,
      label: R`hypotenuse with sides $5$ and $12$`, check: { type: 'num', value: 13 },
      nudge: R`Square both sides, add them, then undo the square. What do you get?`,
      full: [R`c^2 = 5^2 + 12^2 = 25 + 144 = 169`, R`c = \sqrt{169} = 13`] },
    { id: 'pct', course: 'ari', re: /20\s*%\s*of\s*\$?150/i,
      label: R`$20\%$ of \$150`, check: { type: 'num', value: 30 },
      nudge: R`What's $10\%$ of \$150? Then double it.`,
      full: [R`10\% \text{ of } \$150 = \$15`, R`20\% = 2 \times \$15 = \$30`] }
  ];

  const chatIntents = [
    { id: 'break', re: /\b(need|want|take|have)\b.*\bbreak\b|\btired\b|\bexhausted\b|\bfried\b|\bcooked\b/i,
      text: "Fair call. Brains file stuff away while you rest, so a breather isn't slacking. Want me to start a 2-minute break? I'll hold your spot.",
      action: 'offer-break' },
    { id: 'frustrated', re: /don'?t (get|understand)|hate|stupid|confus|makes no sense|so hard|i suck|i'?m dumb|lost/i,
      text: "No wukkas, mate. Feeling stuck just means you're at the edge of what you know, which is exactly where learning happens. Let's shrink it: which bit makes sense so far, even a tiny bit?" },
    { id: 'meta', re: /what can you see|what do you know about me|are you watching|privacy|track/i, action: 'glassbox' },
    { id: 'chainwhy', course: 'jordan', re: /chain rule/i,
      text: "Love this question. Picture gears: the inside turns at one rate, the outside turns at another rate relative to the inside. If you chain two rates together, what do you reckon you do with them, add or multiply?",
      glass: { title: 'Chain rule', lines: [R`\dfrac{dy}{dx} = \dfrac{dy}{du} \cdot \dfrac{du}{dx}`] } },
    { id: 'logs', course: 'jordan', re: /\blogs?\b|logarithm/i,
      text: "Logs are just powers asked backwards. Quick one to warm up: $2$ to the power of what gives $8$? Whatever you say, that's $\\log_2 8$.",
      glass: { title: 'What a log means', lines: [R`\log_a b = c \iff a^c = b`] } },
    { id: 'derivative', course: 'jordan', re: /derivative|differentiat|gradient/i,
      text: "Derivative = how steep the curve is at one exact spot. Before I say more: if a graph is perfectly flat, what's its gradient?",
      glass: { title: 'Power rule', lines: [R`\dfrac{d}{dx}\,x^n = nx^{n-1}`] } },
    { id: 'trig', course: 'jordan', re: /\bsin|\bcos|\btan|trig|exact value/i,
      text: "Two triangles carry most of the exact values. Can you sketch the half-equilateral one? Sides $1$, $2$ and… what's the third side?",
      glass: { title: 'The 30°–60°–90° triangle', lines: [R`\sin 30^\circ = \tfrac{1}{2},\quad \sin 60^\circ = \tfrac{\sqrt{3}}{2}`] } },
    { id: 'tradie', course: 'ari', re: /3.?4.?5|tradie|builder|carpenter|square corner|right angle/i,
      text: "Builders use it heaps. Measure 3 along one edge and 4 along the other. If the diagonal is exactly 5, the corner's a true right angle, because $3^2 + 4^2 = 5^2$. What do you reckon it means if the diagonal comes out at 5.1?",
      glass: { title: "Pythagoras' theorem", lines: [R`c^2 = a^2 + b^2`, R`3^2 + 4^2 = 9 + 16 = 25 = 5^2`] } },
    { id: 'pythag', course: 'ari', re: /pythag|hypotenuse/i,
      text: "Pythagoras links the three sides of a right-angled triangle. First question back at you: which side is the hypotenuse, and how do you spot it?",
      glass: { title: "Pythagoras' theorem", lines: [R`c^2 = a^2 + b^2 \quad (c = \text{hypotenuse})`] } },
    { id: 'fractions', course: 'ari', re: /fraction/i,
      text: "Fractions are just pieces of a whole. When you add them, the pieces need to be the same size. If you had a quarter of a pizza and a fifth of a pizza, what size slices could you cut both into?" },
    { id: 'hello', re: /^(hi|hey|hello|yo|g'?day|sup)\b/i,
      text: "G'day! What are we working on? Chuck me a question, or tell me which topic's bugging you." },
    { id: 'thanks', re: /thank|cheers|\bta\b/i, text: "Anytime. You did the thinking, I just asked annoying questions." }
  ];

  const homeworkRe = /(just|pls|please)?\s*(give|tell|show)\s+me\s+(the\s+)?answer|what'?s the answer|answer to|do my homework|solve (this|it|for me)|work(ed)? out|^solve\b|^find\b|^differentiate\b|^evaluate\b/i;

  // Tiered support surface (vision doc: text option first, attribution, not a popup).
  // Numbers/URLs are long-standing public services. Verify before launch (see README).
  const support = [
    { name: 'Kids Helpline', who: 'Anyone 5–25, any reason, 24/7', text: 'Web chat at kidshelpline.com.au', call: '1800 55 1800', url: 'https://kidshelpline.com.au' },
    { name: 'Lifeline', who: 'Crisis support, 24/7', text: 'Text 0477 13 11 14', call: '13 11 14', url: 'https://www.lifeline.org.au' },
    { name: 'ReachOut', who: 'Struggling but not in crisis', text: 'Self-help and peer forums', call: null, url: 'https://au.reachout.com' }
  ];
  const crisisRe = /kill myself|want to die|end it all|suicid|self.?harm|hurt myself|cut myself|don'?t want to (be here|live)|no point living/i;

  const bloom = [
    { key: 'Remember', label: 'Recall it', tip: 'Can you remember the fact or formula?' },
    { key: 'Understand', label: 'Explain it', tip: 'Can you say why it works, in your own words?' },
    { key: 'Apply', label: 'Use it', tip: 'Can you use it on a fresh question?' },
    { key: 'Analyse', label: 'Pull it apart', tip: 'Can you spot which method fits, and why?' },
    { key: 'Evaluate', label: 'Judge it', tip: "Can you find the mistake in someone else's working?" },
    { key: 'Create', label: 'Build your own', tip: 'Can you write a question that tests it?' }
  ];

  window.MAIT_DATA = { students, questions, chatProblems, chatIntents, homeworkRe, support, crisisRe, bloom };
})();
