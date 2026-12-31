/* Headless smoke test: node tests/run.js  (no dependencies)
 * Stubs just enough DOM to boot app.js, then checks every question's answer checker,
 * misconception detection, mastery rules and the spaced "today" picker. */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.join(__dirname, '..');
const el = () => ({ innerHTML: '', textContent: '', style: { setProperty() {} }, dataset: {}, classList: { toggle() {}, add() {}, remove() {} },
  querySelector: () => null, querySelectorAll: () => [], appendChild() {}, addEventListener() {}, setAttribute() {}, removeAttribute() {}, focus() {}, remove() {} });
const store = {};
const ctx = {
  console, setTimeout: (f) => 0, setInterval: () => 0, clearInterval() {}, requestAnimationFrame() {},
  localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } },
  location: { hash: '' }, confirm: () => true, matchMedia: () => ({ matches: false }), scrollTo() {},
  addEventListener() {},
  document: { getElementById: el, querySelector: () => null, querySelectorAll: () => [], createElement: el, addEventListener() {},
    documentElement: { dataset: {} }, body: { appendChild() {}, scrollHeight: 0 }, activeElement: null }
};
ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data.js', 'app.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const D = ctx.MAIT_DATA, P = ctx.MAIT_PROTO;

// A correct answer typed the way a student might, per question.
const right = {
  'adv-pow-1': "f'(x) = 12x^3 - 4x", 'adv-chain-1': 'dy/dx = 10(2x+1)^4', 'adv-tan-1': '5', 'adv-sim-1': 'x = 3, y = 1',
  'adv-dom-1': 'x ≥ 3', 'adv-idx-1': '4', 'adv-exact-1': '√3/2', 'adv-trigeq-1': 'θ = 30°, 150°', 'adv-expeq-1': 'x = 5',
  'adv-log-1': '4', 's4-pyth-tradie': '5 m', 's4-pyth-hyp': '10 cm', 's4-pyth-short': '12cm', 's4-fdp-pct': '$12',
  's4-fdp-frac': '23/20', 's4-eq-1': 'x = 5', 's4-lin-grad': '3', 's4-area-tri': '30 cm²'
};
const wrong = {
  'adv-pow-1': '12x^3 - 4x + 5', 'adv-chain-1': '5(2x+1)^4', 'adv-tan-1': '4', 'adv-sim-1': 'x=3, y=-1', 'adv-dom-1': 'x > 3',
  'adv-idx-1': '16/3', 'adv-exact-1': '1/2', 'adv-trigeq-1': '30', 'adv-expeq-1': '16', 'adv-log-1': '27',
  's4-pyth-tradie': '7', 's4-pyth-hyp': '100', 's4-pyth-short': '13.93', 's4-fdp-pct': '68', 's4-fdp-frac': '5/9',
  's4-eq-1': '15', 's4-lin-grad': '1/3', 's4-area-tri': '60'
};
let n = 0;
for (const q of D.questions) {
  assert(right[q.id], 'missing right-answer fixture for ' + q.id);
  const r = P.checkAnswer(q, right[q.id]);
  assert(r.ok, `${q.id}: "${right[q.id]}" should be correct`);
  const w = P.checkAnswer(q, wrong[q.id]);
  assert(!w.ok && w.mis, `${q.id}: "${wrong[q.id]}" should hit a misconception`);
  assert(q.ladder && q.ladder.nudge && q.ladder.method && q.ladder.step && q.ladder.full.length, q.id + ' ladder incomplete');
  n++;
}
assert(P.checkAnswer(D.questions.find(q => q.id === 's4-pyth-tradie'), '5').unitMissing, 'units nudge should fire');
assert(P.checkAnswer(D.questions.find(q => q.id === 's4-fdp-frac'), '1 3/20').ok, 'mixed number');
// Every question topic exists for some student; 5+ per course across 3+ topics
for (const sid of ['jordan', 'ari']) {
  const ids = new Set(D.students[sid].topics.map(t => t.id));
  const qs = D.questions.filter(q => ids.has(q.topicId));
  assert(qs.length >= 5 && new Set(qs.map(q => q.topicId)).size >= 3, sid + ' needs 5+ questions over 3+ topics');
}
// Today picker: Jordan gets 5 cards; Ari's includes the tradie card
const st = P.state();
st.active = 'jordan'; const tj = P.buildToday();
assert.strictEqual(tj.length, 5, 'Jordan today = 5');
st.active = 'ari'; const ta = P.buildToday();
assert(ta.some(i => i.qid === 's4-pyth-tradie'), 'Ari today includes tradie card');
// Mastery rules: two clean in a row promotes, a bomb demotes, solid->mastered needs 2 days
st.active = 'jordan';
const t = st.profiles.jordan.topics['adv-calc-chain']; assert.strictEqual(t.status, 'shaky');
P.applyOutcome('adv-calc-chain', null, 'nailed'); P.applyOutcome('adv-calc-chain', null, 'nailed');
assert.strictEqual(t.status, 'solid', 'promote after 2 nailed');
P.applyOutcome('adv-calc-chain', null, 'nailed'); P.applyOutcome('adv-calc-chain', null, 'nailed');
assert.strictEqual(t.status, 'solid', 'mastered needs a second day');
P.applyOutcome('adv-calc-chain', null, 'bombed');
assert.strictEqual(t.status, 'shaky', 'demote one level');
// No real-looking URLs other than YouTube search + known support services
const all = fs.readFileSync(path.join(root, 'data.js'), 'utf8') + fs.readFileSync(path.join(root, 'app.js'), 'utf8') + fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const urls = (all.match(/https?:\/\/[^\s"'`)<]+/g) || []).filter(u => !/fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net\/npm\/katex|www\.w3\.org|youtube\.com\/results|kidshelpline\.com\.au|lifeline\.org\.au|au\.reachout\.com/.test(u));
assert.deepStrictEqual(urls, [], 'unexpected URLs: ' + urls.join(', '));
assert(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(all), 'no network calls');
console.log(`OK: ${n} questions checked (right + misconception), units, picker, mastery rules, no network.`);

// ---------- Flow simulation: render every route and walk a full practice session ----------
ctx.setTimeout = f => { f(); return 0; }; // make Mate reply instantly
const H = P.handlers;
const fakeBtn = (attrs = {}) => ({ getAttribute: k => attrs[k] || null, checked: !!attrs.checked });
for (const sid of ['jordan', 'ari']) {
  H.switch(sid);
  ctx.location.hash = '#/home'; P.render(true);
  for (const t of D.students[sid].topics) assert(P.views.viewTopic(t.id).includes(t.name.replace(/&/g, '&amp;').replace(/'/g, '&#39;')), 'topic view ' + t.id);
  H['start-today']();
  const S0 = P.state().profiles[sid].session;
  assert(S0 && S0.items.length, 'session started');
  S0.items.forEach((it, i) => {
    const q = D.questions.find(x => x.id === it.qid);
    let html = P.views.viewPractice();
    assert(html.includes('Lock in my guess') && html.includes('🔒'), 'guess-first: hints locked before commit');
    if (i % 3 === 0) { P.setDraft(right[q.id]); H.commit(); }               // nailed
    else if (i % 3 === 1) { P.setDraft(wrong[q.id]); H.commit(); H.rung('0', fakeBtn()); P.setDraft(right[q.id]); H.commit(); } // struggled
    else { H.stuck(); H.rung('1', fakeBtn()); H.rung('2', fakeBtn()); H.rung('3', fakeBtn()); } // bombed (full solution)
    html = P.views.viewPractice();
    assert(html.includes('How did that feel?'), 'rating shown after resolution ' + q.id);
    if (q.realWorld === 'tradie') assert(html.includes('On site'), 'tradie site toy');
    H.rate(i % 2 ? 'ok' : 'easy');
    assert(P.views.viewPractice().includes('Banked.'), 'banked');
    H.next();
  });
  const done = P.state().profiles[sid].session;
  assert(done.finished, 'session finished');
  assert(P.views.viewPractice().includes('Session done'), 'summary');
  assert(P.state().profiles[sid].streakDays.length >= 1, 'streak');
  H['close-session']();
  ['#/mate', '#/progress', '#/me', '#/practice'].forEach(h => { ctx.location.hash = h; P.render(true); });
}
// Mate: homework guard, glass box, crisis banner, consent default off
H.switch('jordan');
P.chatSend('Just give me the answer to x² − 5x + 6 = 0');
let chat = P.state().profiles.jordan.chat;
assert(/best guess/.test(chat[chat.length - 1].text), 'Mate asks for a guess first');
P.chatSend('x = 1'); P.chatSend('x = 2 or x = 3');
chat = P.state().profiles.jordan.chat;
assert(chat[chat.length - 1].glass, 'checked working shown in glass box after correct guess');
P.chatSend('can you do my homework');
assert(/won't just hand over/.test(P.state().profiles.jordan.chat.slice(-1)[0].text), 'homework refusal');
P.chatSend("I don't get logs");
assert(/No wukkas/.test(P.state().profiles.jordan.chat.slice(-1)[0].text), 'empathy + concept');
P.chatSend('i want to die');
assert.strictEqual(P.state().profiles.jordan.chat.slice(-1)[0].kind, 'support', 'support surface');
assert(P.views.viewMate().includes('Kids Helpline'), 'support rendered');
assert.strictEqual(P.state().consent.jordan.typing, false, 'typing insights off by default');
assert(P.views.viewMe().includes('aria-checked="false"'), 'switch shows off');
// Wellness: WEARY trims set to 2, LOCKOUT shows break
H['dev-tomorrow']();
H['dev-well']('WEARY'); assert(P.buildToday().length <= 2, 'WEARY trims set');
H['dev-well']('LOCKOUT'); assert(P.state().wellness.lockUntil > Date.now(), 'lockout on');
H['end-break'](); assert.strictEqual(P.state().wellness.lockUntil, 0, 'break ends');

// LaTeX sanity: balanced braces and only commands from a KaTeX-supported list
const ok = new Set('frac dfrac tfrac sqrt text times cdot Rightarrow iff geq leq infty circ sin theta ldots left right checkmark quad log pi div dfrac tfrac'.split(' '));
const strings = [];
const grab = s => { if (typeof s === 'string') strings.push(s); };
D.questions.forEach(q => { grab(q.prompt); Object.values(q.ladder).forEach(v => Array.isArray(v) ? v.forEach(grab) : grab(v)); q.misconceptions.forEach(m => grab(m.reply)); });
D.chatProblems.forEach(p => { grab(p.label); grab(p.nudge); p.full.forEach(grab); });
D.chatIntents.forEach(i => { grab(i.text); i.glass && i.glass.lines.forEach(grab); });
for (const s of strings) {
  let depth = 0; for (const ch of s.replace(/\\[{}$]/g, '')) { if (ch === '{') depth++; if (ch === '}') depth--; assert(depth >= 0, 'brace order: ' + s); }
  assert.strictEqual(depth, 0, 'unbalanced braces: ' + s);
  for (const m of s.matchAll(/\\([a-zA-Z]+)/g)) assert(ok.has(m[1]), `unknown LaTeX command \\${m[1]} in: ${s}`);
  const dollars = (s.replace(/\\\$/g, '').match(/\$/g) || []).length;
  if (/\\[a-zA-Z]/.test(s) && !/^[^$]*$/.test(s)) assert(dollars % 2 === 0, 'odd $ delimiters: ' + s);
}
console.log(`OK: flow walked for both students, Mate guardrails, wellness states, ${strings.length} LaTeX strings sane.`);
