// Node harness: loads data.js + app.js with a stub DOM and checks logic + HTML output.
const fs = require('fs'), vm = require('vm');
const dir = process.argv[2] || require('path').join(__dirname, '..');
const store = {};
const noop = () => {};
const fakeEl = () => ({ innerHTML: '', addEventListener: noop, setAttribute: noop, getAttribute: () => null, querySelector: () => null, querySelectorAll: () => [], focus: noop, classList: { add: noop, toggle: noop } });
const ctx = {
  console, setTimeout, clearTimeout, setInterval, clearInterval, URLSearchParams, JSON, Math, Date,
  localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => delete store[k] },
  location: { hash: '#/today' }, history: { replaceState: (a, b, h) => { ctx.location.hash = h; } },
  CSS: { escape: s => s }, navigator: {},
  document: { addEventListener: noop, querySelector: () => fakeEl(), querySelectorAll: () => [], activeElement: { getAttribute: () => null, tagName: 'BODY' }, createElement: fakeEl, contains: () => false, body: fakeEl() },
};
ctx.window = ctx; ctx.window.addEventListener = noop;
vm.createContext(ctx);
for (const f of ['data.js', 'app.js']) vm.runInContext(fs.readFileSync(`${dir}/${f}`, 'utf8'), ctx, { filename: f });
const T = ctx.__MAIT_TEACHER__, D = ctx.MAIT_DATA;
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else console.log('ok  ', m); };

// 1. TeX sanity on every question/answer string
const texs = [];
Object.values(D.warmups).forEach(w => [...w.questions, ...w.pool].forEach(q => texs.push(q.q, q.a)));
Object.values(D.banks).forEach(b => ['f','c','s'].forEach(l => b[l].forEach(q => texs.push(q.q, q.a))));
let texBad = [];
for (const s of texs) {
  const opens = (s.match(/\\\(/g) || []).length, closes = (s.match(/\\\)/g) || []).length;
  if (opens !== closes) texBad.push('delims: ' + s);
  for (const m of s.match(/\\\(([\s\S]*?)\\\)/g) || []) {
    let d = 0; for (const ch of m.replace(/\\[{}]/g, '')) { if (ch === '{') d++; if (ch === '}') d--; if (d < 0) break; }
    if (d !== 0) texBad.push('braces: ' + m);
    if (/\$\{/.test(m)) texBad.push('interp: ' + m);
  }
  if (s.includes('${')) texBad.push('template leak: ' + s);
}
ok(texBad.length === 0, `TeX delimiters/braces balanced in ${texs.length} strings ${texBad.join(' | ')}`);
// 2. Every warm-up class has 3 questions of 3 kinds, plus ≥1 resource, search URLs only
for (const [cid, w] of Object.entries(D.warmups)) {
  ok(w.questions.length === 3 && new Set(w.questions.map(q => q.kind)).size === 3, `${cid}: 3 warm-ups, one of each kind`);
  ok(w.resources.every(r => r.query && !/https?:/.test(r.query)), `${cid}: resources are search queries, not invented URLs`);
}
// 3. Student copy never contains answers, for every bank/mix/solutions combination
let leaks = 0, combos = 0;
for (const [year, courses] of Object.entries(D.courses)) for (const course of courses) for (const topic of D.topics[course])
  for (const solutions of ['worked', 'answers']) for (const mix of [{f:3,c:3,s:3},{f:1,c:1,s:1},{f:0,c:3,s:0}]) {
    const cfg = { year: Number(year), course, topic, count: mix.f+mix.c+mix.s, mix, solutions, brief: '', title: '', classId: '' };
    const st = T.paperHTML(cfg, 'student'), te = T.paperHTML(cfg, 'teacher');
    combos++;
    if (/data-answer|class="key"|TEACHER COPY/.test(st)) leaks++;
    const qs = T.pickQuestions(cfg);
    if (qs.some(q => st.includes(q.a) && q.a.length > 12)) leaks++;
    if ((te.match(/data-answer/g) || []).length !== qs.length) leaks++;
    if (!st.includes('AI draft — teacher to review') || !te.includes('AI draft — teacher to review')) leaks++;
  }
ok(leaks === 0, `student/teacher separation + AI-draft mark across ${combos} configs (${leaks} problems)`);
// warm-up resource copies
const r3 = D.seedResources.find(r => r.id === 'r3');
ok(!/data-answer/.test(T.warmupPaperHTML(r3, r3.versions[1], 'student')) && (T.warmupPaperHTML(r3, r3.versions[1], 'teacher').match(/data-answer/g) || []).length === 3, 'warm-up student copy has 0 answers, teacher copy has 3');
// 4. Final-answers-only never empty
let empties = 0; Object.values(D.banks).forEach(b => ['f','c','s'].forEach(l => b[l].forEach(q => { if (!T.finalOnly(q.a).trim()) empties++; })));
ok(empties === 0, 'final-answer extraction non-empty for every bank question');
// 5. Prompt
const pr = T.buildPrompt(T.state().draft, false);
ok(/SEPARATE teacher key/.test(pr) && /No mark allocations/.test(pr) && !/<mark>/.test(pr), 'prompt: separate key, no marks, plain text has no HTML');
ok(/<mark>/.test(T.buildPrompt(T.state().draft, true)), 'prompt preview highlights variables');
// 6. Privacy heuristic
ok(T.privacyWarnings('Jordan Lee struggled').length === 1, 'flags a full name');
ok(T.privacyWarnings('Mixed ability Year 9 group, calculators allowed.').length === 0, 'no false alarm on a class-level brief');
ok(T.privacyWarnings('email kid@example.com').length >= 1, 'flags email');
// 7. Every view renders without throwing
const v = T.views;
const tryV = (n, f) => { try { const h = f(); ok(typeof h === 'string' && h.length > 200, `view ${n} renders (${h.length} chars)`); } catch (e) { ok(false, `view ${n}: ${e.stack}`); } };
tryV('today', v.viewToday); tryV('classes', v.viewClasses);
D.classes.forEach(c => tryV('class ' + c.id, () => v.viewClass(c.id)));
tryV('class missing', () => v.viewClass('nope'));
tryV('create', () => v.viewCreate({})); tryV('create prefill 8MAT1', () => v.viewCreate({ class: '8MAT1', topic: 'Finding the hypotenuse' }));
ok(T.state().draft.topic === "Pythagoras' Theorem", 'class prefill picks matching topic: ' + T.state().draft.topic);
tryV('create prefill 12STD2', () => v.viewCreate({ class: '12STD2' })); ok(T.state().draft.topic === 'Financial Mathematics', '12STD2 prefill topic: ' + T.state().draft.topic);
tryV('create prefill 9MAT3', () => v.viewCreate({ class: '9MAT3' })); console.log('     9MAT3 ->', T.state().draft.topic);
tryV('create prefill 7MAT2', () => v.viewCreate({ class: '7MAT2' })); console.log('     7MAT2 ->', T.state().draft.topic);
tryV('create prefill 11ADV', () => v.viewCreate({ class: '11ADV' })); console.log('     11ADV ->', T.state().draft.topic);
tryV('resources', () => v.viewResources(null, {}));
D.seedResources.forEach(r => r.versions.forEach(ver => tryV(`resource ${r.id} v${ver.v}`, () => v.viewResources(r.id, { v: String(ver.v) }))));
tryV('settings', v.viewSettings);
ok(/IB Mathematics/.test(v.viewSettings()) && /aria-disabled="true"/.test(v.viewSettings()), 'IB shown as disabled "coming soon"');
const today = v.viewToday();
ok((today.match(/class="lesson"/g) || []).length === 5, 'today shows 5 lessons');
ok(today.indexOf('8MAT1') < today.indexOf('11 Advanced') && today.indexOf('11 Advanced') < today.indexOf('7MAT2') && today.indexOf('7MAT2') < today.indexOf('12 Standard 2') && today.indexOf('12 Standard 2') < today.indexOf('9MAT3'), 'timetable order P1→P6');
ok(!/class="answer"/.test(today), 'answers hidden by default on Today');
ok((today.match(/youtube\.com\/results\?search_query=/g) || []).length === 5 && (today.match(/Not checked yet/g) || []).length === 5, 'each class has a YouTube *search* link marked not checked yet');
ok(T.effectiveSendTime() === '07:10', 'send time = set time when learning off');
T.state().settings.learn = true; ok(T.effectiveSendTime() === '07:09', 'learnt send time ~10 min before average open: ' + T.effectiveSendTime());
console.log(fail ? `\n${fail} FAILED` : '\nALL PASSED'); process.exit(fail ? 1 : 0);
