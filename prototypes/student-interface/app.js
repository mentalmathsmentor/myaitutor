/* MAIT student interface prototype — app logic.
 * Vanilla JS, hash routing, state in memory + localStorage. No network calls, no API keys.
 * Mate's replies are canned; the "checked solution" boxes come from data.js.
 */
(function () {
  'use strict';
  const D = window.MAIT_DATA;
  const LS_KEY = 'mait_student_proto_v1';
  const DAY = 864e5;
  const view = document.getElementById('view');
  const overlay = document.getElementById('overlay');

  // ================= utils =================
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const fmtDate = t => { const d = new Date(t); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
  const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const keyToTime = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
  const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const daysBetween = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / DAY);
  const near = (a, b, t) => Math.abs(a - b) <= (t || 0.01);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function tex(src, display) {
    if (window.katex) {
      try { return window.katex.renderToString(src, { displayMode: !!display, throwOnError: false, output: 'html' }); } catch (e) { /* fall through */ }
    }
    return `<code>${esc(src)}</code>`;
  }
  // Text with $inline$ / $$display$$ maths. "\$" is a literal dollar sign.
  function rich(s) {
    const SENT = '\u0001';
    s = String(s).replace(/\\\$/g, SENT);
    const txt = t => esc(t.split(SENT).join('$')).replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    const re = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g;
    let out = '', last = 0, m;
    while ((m = re.exec(s))) {
      out += txt(s.slice(last, m.index));
      out += tex((m[1] || m[2]).split(SENT).join('\\$'), !!m[1]);
      last = re.lastIndex;
    }
    return out + txt(s.slice(last));
  }

  // Student's rough typed maths -> LaTeX for the live preview ("MathInput-ish").
  function guessToTex(g) {
    let s = g.trim();
    if (!s) return '';
    s = s.replace(/[\\{}$%&#_]/g, c => (c === '\\' ? '' : '\\' + c));
    s = s.replace(/²/g, '^2').replace(/³/g, '^3').replace(/⁴/g, '^4')
      .replace(/(?:sqrt|√)\s*\(([^()]*)\)/gi, '\\sqrt{$1}')
      .replace(/(?:sqrt|√)\s*([0-9a-z]+)/gi, '\\sqrt{$1}')
      .replace(/\^\s*\(([^()]*)\)/g, '^{$1}')
      .replace(/\^\s*(-?[0-9a-z.]+)/gi, '^{$1}')
      .replace(/>=|≥/g, '\\geq ').replace(/<=|≤/g, '\\leq ')
      .replace(/\*|×/g, '\\times ').replace(/\bpi\b|π/g, '\\pi ')
      .replace(/θ|\btheta\b/g, '\\theta ').replace(/°/g, '^\\circ ')
      .replace(/\binf(inity)?\b|∞/g, '\\infty ');
    s = s.replace(/(\d+|\([^()]*\)|\\sqrt\{[^}]*\})\s*\/\s*(\d+|\([^()]*\))/g, '\\frac{$1}{$2}');
    return s;
  }

  function normalise(g) {
    return g.toLowerCase()
      .replace(/[−–—]/g, '-').replace(/²/g, '^2').replace(/³/g, '^3').replace(/⁴/g, '^4')
      .replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/∞/g, 'inf').replace(/√/g, 'sqrt')
      .replace(/\\sqrt\{([^}]*)\}/g, 'sqrt($1)')
      .replace(/\s+/g, '')
      .replace(/°|degrees?|deg/g, '')
      .replace(/^(f'\(x\)|f'|dy\/dx|y'|y)=/, '')
      .replace(/[×·*]/g, '')
      .replace(/\.$/, '');
  }
  function numbers(raw) {
    let s = raw.replace(/[−–—]/g, '-');
    const out = [];
    s = s.replace(/(-?\d+)\s+(\d+)\s*\/\s*(\d+)/g, (m, a, b, c) => {
      const v = Math.abs(+a) + (+b) / (+c); out.push(+a < 0 ? -v : v); return ' ';
    });
    s.replace(/-?\d*\.?\d+(?:\s*\/\s*\d*\.?\d+)?/g, m => {
      const parts = m.split('/');
      const v = parts.length > 1 ? parseFloat(parts[0]) / parseFloat(parts[1]) : parseFloat(parts[0]);
      if (isFinite(v)) out.push(v);
      return m;
    });
    return out;
  }
  function parsePair(raw) {
    const s = raw.toLowerCase();
    const num = t => { const p = t.split('/'); return p.length > 1 ? +p[0] / +p[1] : +p[0]; };
    const x = s.match(/x\s*=\s*(-?\d*\.?\d+(?:\/\d+)?)/), y = s.match(/y\s*=\s*(-?\d*\.?\d+(?:\/\d+)?)/);
    if (x && y) return { x: num(x[1]), y: num(y[1]) };
    const n = numbers(raw);
    return n.length === 2 ? { x: n[0], y: n[1] } : null;
  }
  // Stands in for "compare the guess against the checked solution" (canon: maths truth never comes from the chatty layer).
  function checkAnswer(q, raw) {
    const g = normalise(raw);
    const all = numbers(raw);
    const ck = q.check;
    let ok = false, n = all, pair = null;
    if (ck.type === 'num') { n = all.length ? [all[all.length - 1]] : []; ok = n.length > 0 && near(n[0], ck.value, ck.tol || 0.01); }
    else if (ck.type === 'expr') { ok = ck.accept.some(a => normalise(a) === g); }
    else if (ck.type === 'set') {
      const uniq = [...new Set(all.map(v => Math.round(v * 1000) / 1000))].sort((a, b) => a - b);
      const want = ck.values.slice().sort((a, b) => a - b);
      ok = uniq.length === want.length && uniq.every((v, i) => near(v, want[i]));
    } else if (ck.type === 'pair') { pair = parsePair(raw); ok = !!pair && near(pair.x, ck.values.x) && near(pair.y, ck.values.y); }
    let mis = null;
    if (!ok && q.misconceptions) mis = q.misconceptions.find(m => { try { return m.test(g, n, pair); } catch (e) { return false; } }) || null;
    const unitMissing = ok && q.unitRe ? !q.unitRe.test(raw) : false;
    return { ok, mis, unitMissing, g };
  }

  // ================= state =================
  function seedProfile(s, now) {
    const topics = {};
    s.topics.forEach(t => {
      const seen = t.lastSeen == null ? null : now - t.lastSeen * DAY;
      topics[t.id] = { status: t.status, lastSeen: seen, lastSucceeded: (t.status === 'solid' || t.status === 'mastered') ? seen : null, bloom: t.bloom, streak: 0, nailedDays: [] };
    });
    return {
      topics,
      vault: s.vault.map((v, i) => ({ id: s.id + '-v' + i, topicId: v.topicId, fm: v.fm, ec: v.ec, count: v.count, firstSeen: now - v.firstSeen * DAY, beaten: v.beaten == null ? null : now - v.beaten * DAY })),
      wins: s.wins.map(w => ({ t: now - w.daysAgo * DAY, text: w.text })),
      streakDays: s.streakDaysAgo.map(d => dayKey(now - d * DAY)),
      log: [], grit: s.id === 'jordan' ? 4 : 1,
      chat: [], chatPending: null, session: null
    };
  }
  function freshState() {
    const now = Date.now();
    return {
      v: 1, active: 'jordan',
      profiles: { jordan: seedProfile(D.students.jordan, now), ari: seedProfile(D.students.ari, now) },
      wellness: { score: 14, override: null, lockUntil: 0, lastAt: now, voluntary: false, shortTimer: false, notes: [] },
      consent: { jordan: { typing: false, share: false, parentOk: false }, ari: { typing: false, share: false, parentOk: false } },
      prefs: { rm: false, big: false }
    };
  }
  function load() {
    try { const raw = localStorage.getItem(LS_KEY); if (raw) { const s = JSON.parse(raw); if (s && s.v === 1) return s; } } catch (e) { /* storage blocked */ }
    return freshState();
  }
  let S = load();
  const save = () => { try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } };
  // Typing-insight numbers live in memory only. Never saved, never sent.
  const KS = { keys: 0, backspaces: 0, pauses: 0, chars: 0, startedAt: 0, lastKey: 0, retypes: 0 };

  const stu = () => D.students[S.active];
  const prof = () => S.profiles[S.active];
  const consent = () => S.consent[S.active];
  const topicMeta = id => stu().topics.find(t => t.id === id);
  const strandOf = id => stu().strands.find(s => s.id === topicMeta(id).strand);
  const qById = id => D.questions.find(q => q.id === id);
  const qsFor = topicId => D.questions.filter(q => q.topicId === topicId);

  // ================= mastery (canon §7 constants) =================
  const LEVELS = ['unseen', 'introduced', 'shaky', 'solid', 'mastered'];
  const INTERVAL = { introduced: 1, shaky: 1, solid: 14, mastered: 42 };
  const STATUS = {
    unseen: { label: 'Not started', icon: '○', line: "You haven't met this one yet. It turns up when your class gets there." },
    introduced: { label: 'Just started', icon: '!', line: "You've met it. It comes back next session so it sticks." },
    shaky: { label: 'Getting there', icon: '~', line: 'You can do it some of the time. Two clean goes in a row levels it up.' },
    solid: { label: 'Solid', icon: '✓', line: 'You know this. It pops back every 2–3 weeks so it stays that way.' },
    mastered: { label: 'Mastered', icon: '★', line: 'Locked in. It comes back as a throwback challenge about every 6 weeks.' }
  };
  const REASON = {
    introduced: { cls: 'fix', text: 'Lock it in' },
    shaky: { cls: 'lock', text: 'Firm it up' },
    solid: { cls: 'fresh', text: 'Keep it fresh' },
    mastered: { cls: 'throw', text: 'Throwback' },
    unseen: { cls: 'new', text: 'New' }
  };
  function dueInfo(id) {
    const t = prof().topics[id];
    if (t.status === 'unseen' || t.lastSeen == null) return { due: false };
    const days = daysBetween(t.lastSeen, Date.now());
    const iv = INTERVAL[t.status];
    return { due: days >= iv, days, iv, ratio: days / iv, next: startOfDay(t.lastSeen) + iv * DAY };
  }
  function applyOutcome(topicId, q, outcome) {
    const t = prof().topics[topicId];
    const before = t.status; const now = Date.now();
    let msg = null;
    if (outcome === 'skipped') return { before, after: before, msg: 'Skipped. No change.' };
    t.lastSeen = now;
    if (t.status === 'unseen') t.status = 'introduced';
    if (outcome === 'nailed') {
      t.streak++; t.lastSucceeded = now; t.nailedDays.push(dayKey(now));
      if (q && q.bloom >= t.bloom && t.bloom < 5) { t.bloom++; msg = `Up a rung: ${D.bloom[t.bloom].label}`; }
      if (t.status !== 'mastered') {
        if (t.streak >= 2) {
          const lastTwo = new Set(t.nailedDays.slice(-2));
          if (t.status === 'solid' && lastTwo.size < 2) msg = 'One more clean one on another day locks in mastered.';
          else { t.status = LEVELS[LEVELS.indexOf(t.status) + 1]; t.streak = 0; }
        } else msg = msg || '1 more clean one in a row to level up.';
      }
    } else if (outcome === 'struggled') {
      t.streak = 0; msg = 'Got there. Counts as practice, no level change.';
    } else if (outcome === 'bombed') {
      t.streak = 0;
      const i = LEVELS.indexOf(t.status);
      if (i > 1) t.status = LEVELS[i - 1];
      msg = "It'll come back next session so you can win it back.";
    }
    return { before, after: t.status, msg };
  }

  function buildToday() {
    const cands = stu().topics
      .map(t => ({ t, d: dueInfo(t.id), s: prof().topics[t.id].status }))
      .filter(x => x.d.due && qsFor(x.t.id).length);
    const byRatio = (a, b) => b.d.ratio - a.d.ratio;
    const low = cands.filter(x => x.s === 'introduced' || x.s === 'shaky').sort(byRatio).slice(0, 3);
    const solid = cands.filter(x => x.s === 'solid').sort(byRatio).slice(0, 1);
    const mast = cands.filter(x => x.s === 'mastered').sort(byRatio).slice(0, 1);
    let picks = [...low, ...solid, ...mast];
    if (wellState() === 'WEARY') picks = picks.slice(0, 2);
    return picks.map(x => ({ qid: pickQ(x.t.id), topicId: x.t.id, reason: x.s }));
  }
  function pickQ(topicId) {
    const today = dayKey(Date.now());
    const done = new Set(prof().log.filter(l => dayKey(l.t) === today).map(l => l.qid));
    const list = qsFor(topicId);
    return (list.find(q => !done.has(q.id)) || list[0]).id;
  }
  function streakCount() {
    const days = new Set(prof().streakDays);
    let n = 0, t = Date.now();
    if (!days.has(dayKey(t))) t -= DAY;
    while (days.has(dayKey(t))) { n++; t -= DAY; }
    return n;
  }

  // ================= wellness (legacy thresholds: WEARY 60, LOCKOUT 100, decay 2/min) =================
  function decay() {
    const w = S.wellness, now = Date.now();
    w.score = Math.max(0, w.score - ((now - w.lastAt) / 60000) * 2);
    w.lastAt = now;
  }
  function wellState() {
    const w = S.wellness;
    if (w.lockUntil > Date.now()) return 'LOCKOUT';
    if (w.override) return w.override;
    return w.score >= 60 ? 'WEARY' : 'FRESH';
  }
  function bumpFatigue(n) {
    decay();
    const prev = wellState();
    S.wellness.score = Math.min(100, S.wellness.score + n);
    if (S.wellness.score >= 100 && !S.wellness.override && prev !== 'LOCKOUT') startBreak(false);
    else if (prev === 'FRESH' && wellState() === 'WEARY') toast('🔋', "You've done a solid stretch. Things will slow down a little, and a breather's always an option.");
  }
  function startBreak(voluntary) {
    const w = S.wellness;
    w.lockUntil = Date.now() + (w.shortTimer ? 10 : 120) * 1000;
    w.voluntary = !!voluntary;
    commit();
  }
  function endBreak(early) {
    const w = S.wellness;
    w.lockUntil = 0; w.score = Math.min(w.score, 25); w.lastAt = Date.now();
    if (w.override === 'LOCKOUT' || w.override === 'WEARY') w.override = null;
    if (w.notes.length) {
      const p = prof();
      p.chat.push({ who: 'm', born: Date.now(), text: "Welcome back! You parked these during your break. Want to start with one?\n" + w.notes.map(n => '• ' + n).join('\n') });
      w.notes = [];
    }
    commit();
    toast('✨', early ? 'Back in. Go easy.' : 'Break done. Fresh brain loaded.');
  }
  const mateDelay = () => (wellState() === 'WEARY' ? 1800 : 700);
  const shorten = text => {
    // WEARY = shorter replies. Never cut text that contains maths.
    if (wellState() !== 'WEARY' || /\$/.test(text)) return text;
    const parts = text.match(/[^.!?]+[.!?]*\s*/g) || [text];
    return parts.slice(0, 2).join('').trim();
  };

  // ================= toasts / confetti =================
  function toast(icon, text) {
    const box = document.getElementById('toasts');
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span aria-hidden="true">${icon}</span><span>${rich(text)}</span>`;
    box.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 350); }, 3600);
  }
  function confetti() {
    if (S.prefs.rm || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
    const cols = ['var(--cyan)', 'var(--violet)', 'var(--solar)', 'var(--aurora)'];
    for (let i = 0; i < 46; i++) {
      const c = document.createElement('i');
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = cols[i % 4];
      c.style.setProperty('--dx', (Math.random() * 30 - 15) + 'vw');
      c.style.animationDelay = Math.random() * 0.5 + 's';
      box.appendChild(c);
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 3200);
  }

  // ================= shared fragments =================
  const glassbox = (lines, title) => `
    <div class="glassbox" role="note" aria-label="Checked solution">
      <div class="gb-h"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="m8 12 3 3 5-6"/></svg>${esc(title || 'Checked solution')}<b>VERIFIED</b></div>
      ${lines.map(l => `<div class="ln">${tex(l, true)}</div>`).join('')}
      <div class="foot">This box comes straight from the worked-solution bank. Mate's chat can't change it.</div>
    </div>`;
  const isNew = born => born && Date.now() - born < 700 ? ' new' : '';
  function mateBubble(msg) {
    if (msg.typing) return `<div class="mate"><div class="face" aria-hidden="true">M</div><div class="bubble m typing new" aria-label="Mate is typing"><i></i><i></i><i></i></div></div>`;
    return `<div class="mate"><div class="face" aria-hidden="true">M</div><div class="bubble m${isNew(msg.born)}">${rich(msg.text).replace(/\n/g, '<br>')}${msg.glass ? glassbox(msg.glass.lines, msg.glass.title) : ''}${msg.extra || ''}</div></div>`;
  }
  function glassInfoHTML() {
    const c = consent();
    return `
      <div class="seecols">
        <div><h3 style="color:var(--aurora)">Mate can see</h3><ul>
          <li>Your course and year (${esc(stu().courseLabel)})</li>
          <li>Your topic colours and recent practice</li>
          <li>Mistakes in your vault</li>
          <li>This chat</li></ul></div>
        <div><h3 style="color:var(--mars)">Mate can't see</h3><ul>
          <li>Other apps, tabs or your camera</li>
          <li>Your typing patterns${c.typing ? ' <b class="small" style="color:var(--solar)">(ON: you turned this on)</b>' : ' (off, see Privacy)'}</li>
          <li>Your real name. It's swapped for a code before anything leaves MAIT (planned)</li></ul></div>
      </div>
      <p><b>Where the maths comes from:</b> answers and working come from a <b>checked solution</b>, shown in a glass box like the one below. Mate's chat bubbles are the friendly bit. If they ever disagree, trust the box.</p>
      <p><b>Homework rule:</b> Mate won't just hand over answers. Have a go first, even a rough one, and Mate will check it.</p>`;
  }

  // ================= views =================
  function greeting() { const h = new Date().getHours(); return h < 12 ? 'Morning' : h < 17 ? 'Arvo' : 'Evening'; }
  function wearyBanner() {
    if (wellState() !== 'WEARY') return '';
    return `<div class="weary rise" role="status"><span class="ic" aria-hidden="true">🫁</span><div style="flex:1"><b>You've been going a while.</b><div class="small ink2">Brains get foggy. A 2-minute breather actually helps stuff stick. Today's set is trimmed to the essentials.</div></div><button class="btn sm solar" data-action="take-break">Breather</button></div>`;
  }

  function viewHome() {
    const s = stu(), p = prof();
    const today = buildToday();
    const doneToday = p.streakDays.includes(dayKey(Date.now()));
    const sc = streakCount();
    const now = new Date();
    const weekDays = [];
    for (let i = 6; i >= 0; i--) { const t = Date.now() - i * DAY; weekDays.push({ k: dayKey(t), d: WEEKDAYS[new Date(t).getDay()][0], today: i === 0 }); }
    const sess = p.session && !p.session.finished ? p.session : null;
    let todayCard;
    if (sess) {
      todayCard = `<div class="card glow today rise"><div class="eyebrow">In progress</div><h2 style="margin-top:6px">You're ${sess.idx} of ${sess.items.length} cards in</h2><p class="ink2">Pick up where you left off.</p><a class="btn primary block" href="#/practice" style="margin-top:12px">Keep going →</a></div>`;
    } else if (today.length) {
      const mins = today.length * 2;
      todayCard = `
      <div class="card glow today rise">
        <div class="row between"><div class="eyebrow">Today's ${mins} minutes</div><span class="chip solar">${today.length} cards</span></div>
        <div class="deck" aria-hidden="true">${today.slice(0, 4).map(it => `<div class="mini"><div class="row between small"><span class="muted">${esc(topicMeta(it.topicId).name)}</span><span class="tag ${REASON[it.reason].cls} mono small">${REASON[it.reason].text}</span></div><div class="q">${rich(qById(it.qid).title || qById(it.qid).prompt)}</div></div>`).join('')}</div>
        <ul class="reasons">${today.map(it => { const d = dueInfo(it.topicId); return `<li><span class="tag ${REASON[it.reason].cls}">${REASON[it.reason].text}</span><span>${esc(topicMeta(it.topicId).name)}</span><span class="muted small" style="margin-left:auto">last ${fmtDate(prof().topics[it.topicId].lastSeen)}</span></li>`; }).join('')}</ul>
        <button class="btn primary block" data-action="start-today">Start my ${mins} minutes</button>
        <p class="note" style="margin-top:10px">Picked from topics that are due back. Spaced practice: shaky stuff next session, solid every 2–3 weeks, mastered every 6.</p>
      </div>`;
    } else {
      todayCard = `<div class="card glow today rise"><div class="eyebrow">Today's set</div><h2 style="margin-top:6px">${doneToday ? 'Done for today ✓' : 'Nothing due right now'}</h2><p class="ink2">${doneToday ? 'That\'s the important bit banked. Want a bonus round? Tap any topic on your map.' : 'Everything is fresh. Tap a topic on your map to practise anyway.'}</p><p class="note">Tip: the dev panel has "Jump to tomorrow" to see spaced practice bring topics back.</p></div>`;
    }
    const legend = `<div class="legend"><span><i class="sw" style="background:var(--st-unseen)"></i>○ Not started</span><span><i class="sw" style="background:var(--st-red)"></i>! Just started</span><span><i class="sw" style="background:var(--st-amber)"></i>~ Getting there</span><span><i class="sw" style="background:var(--st-green)"></i>✓ Solid / ★ Mastered</span></div>`;
    const map = s.strands.map(st => {
      const ts = s.topics.filter(t => t.strand === st.id);
      return `<div class="strand"><div class="strand-h"><h3>${esc(st.name)}</h3><span class="chip mono">${esc(st.code)}</span></div>
        <div class="tiles">${ts.map(t => { const ps = p.topics[t.id]; const due = dueInfo(t.id).due; return `<button class="tile s-${ps.status} ${ps.status === 'unseen' ? 'unseen' : ''} ${due ? 'due' : ''}" data-action="go" data-arg="#/topic/${t.id}" aria-label="${esc(t.name)}: ${STATUS[ps.status].label}${due ? ', due' : ''}"><span class="nm">${esc(t.name)}</span><span class="st"><span>${STATUS[ps.status].icon} ${STATUS[ps.status].label}</span></span></button>`; }).join('')}</div></div>`;
    }).join('');
    return `<section class="stack">
      <div class="hello rise"><div><div class="eyebrow">${WEEKDAYS[now.getDay()]} ${fmtDate(now)}</div><h1>${greeting()}, <em>${esc(s.name)}</em></h1><div class="muted">${esc(s.courseLabel)}</div></div></div>
      ${wearyBanner()}
      ${todayCard}
      <div class="card rise"><div class="streak"><div class="ring" style="--p:${Math.min(100, sc / 7 * 100)}"><b>${sc}<small>day${sc === 1 ? '' : 's'}</small></b></div>
        <div style="flex:1"><h2>${sc ? `${sc}-day streak` : 'Start a streak today'}</h2><p class="small ink2">${doneToday ? 'Today counted. Nice.' : 'Finish today\'s set to keep it going.'} Missing a day is fine; streaks restart, progress doesn't.</p>
        <div class="week" aria-label="Last 7 days">${weekDays.map(w => `<span class="${p.streakDays.includes(w.k) ? 'on' : ''} ${w.today ? 'today' : ''}"><i>${p.streakDays.includes(w.k) ? '✓' : ''}</i>${w.d}</span>`).join('')}</div></div></div></div>
      <div class="card rise"><div class="row between wrap"><h2>Your syllabus map</h2><span class="muted small">Tap a topic</span></div><div style="margin-top:10px">${legend}</div>${map}</div>
    </section>`;
  }

  function bloomLadder(level) {
    return `<div class="bl-steps" role="img" aria-label="Level: ${D.bloom[level].label}">${D.bloom.map((b, i) => `<i class="${i < level ? 'on' : ''} ${i === level ? 'cur' : ''}">${i + 1}</i>`).join('')}</div>
      <div class="bl-names">${D.bloom.map(b => `<span>${esc(b.label)}</span>`).join('')}</div>`;
  }

  function viewTopic(id) {
    const t = topicMeta(id);
    if (!t) return `<p>Topic not found. <a href="#/home">Home</a></p>`;
    const ps = prof().topics[id], d = dueInfo(id), st = STATUS[ps.status];
    const qs = qsFor(id);
    const vault = prof().vault.filter(v => v.topicId === id);
    return `<section class="stack">
      <a class="linkbtn rise" href="#/home">← Back to map</a>
      <div class="card glow rise s-${ps.status}">
        <div class="eyebrow">${esc(strandOf(id).name)} · ${esc(strandOf(id).code)}</div>
        <h1 style="margin:8px 0 10px">${esc(t.name)}</h1>
        <span class="chip" style="color:var(--c);border-color:var(--c)">${st.icon} ${st.label}</span>
        <p class="ink2" style="margin-top:10px">${st.line}</p>
        <div class="stats" style="margin-top:12px">
          <div class="stat"><b class="small" style="font-size:15px">${ps.lastSeen ? fmtDate(ps.lastSeen) : '—'}</b><span>Last practised</span></div>
          <div class="stat"><b class="small" style="font-size:15px">${d.next ? (d.due ? 'Now' : fmtDate(d.next)) : '—'}</b><span>Due back</span></div>
          <div class="stat"><b>${ps.streak}</b><span>Clean in a row</span></div>
        </div>
      </div>
      <div class="card rise"><h2>Thinking level</h2><p class="small ink2">${esc(D.bloom[ps.bloom].tip)}</p>${bloomLadder(ps.bloom)}</div>
      ${vault.length ? `<div class="card rise"><h2>Mistakes in this topic</h2><div class="vault" style="margin-top:10px">${vault.map(vaultItem).join('')}</div></div>` : ''}
      <div class="row wrap rise">
        ${qs.length ? `<button class="btn primary" data-action="start-topic" data-arg="${id}">Practise this (${Math.min(3, qs.length)} card${qs.length > 1 ? 's' : ''})</button>` : `<span class="note">No cards for this topic in the prototype yet.</span>`}
        <button class="btn" data-action="ask-about" data-arg="${id}">Ask Mate about it</button>
      </div>
    </section>`;
  }

  // ----- practice -----
  const RUNGS = [
    { k: 'nudge', t: 'Nudge', d: 'A question to get you moving' },
    { k: 'method', t: 'Method', d: 'Which tool fits' },
    { k: 'step', t: 'Worked step', d: 'The first move, done for you' },
    { k: 'full', t: 'Full solution', d: 'Checked working, start to finish' }
  ];
  const newCard = () => ({ guesses: [], hints: 0, solved: false, revealed: false, stuck: false, skipped: false, mate: [], rating: null, outcome: null, draft: '', ksBack: 0, siteD: 5.1, rungAt: 0, stampAt: 0 });
  function startSession(kind, items) {
    if (!items.length) { toast('🤔', 'Nothing to practise there yet.'); return; }
    prof().session = { kind, items, idx: 0, results: [], card: newCard(), startedAt: Date.now(), finished: false, deltas: [] };
    commit();
    if (location.hash !== '#/practice') location.hash = '#/practice'; else render(true);
  }
  const sess = () => prof().session;
  const card = () => sess().card;
  const curItem = () => sess().items[sess().idx];
  const curQ = () => qById(curItem().qid);
  const resolved = c => c.solved || c.revealed || c.skipped;

  function viewPracticeStart() {
    const today = buildToday();
    return `<section class="stack">
      <div class="rise"><div class="eyebrow">Practise</div><h1 style="margin-top:6px">Guess first. Then hints.</h1>
      <p class="ink2">Every card works the same way: you commit a rough answer (or say you're stuck) <b>before</b> any help shows up. That bit of effort is what makes it stick.</p></div>
      ${wearyBanner()}
      <div class="card rise"><ol class="small ink2" style="margin:0;padding-left:18px;display:grid;gap:6px">
        <li><b>Have a go.</b> Rough is fine. "I'm stuck" is a real answer too.</li>
        <li><b>Climb the hint ladder</b> only as far as you need: nudge → method → worked step → full solution.</li>
        <li><b>Rate it.</b> Mate uses what you actually did, plus how it felt, to plan what comes back.</li></ol></div>
      ${today.length ? `<button class="btn primary block rise" data-action="start-today">Start today's ${today.length} cards</button>` : `<div class="card rise"><b>Today's set is done.</b> <span class="ink2">Pick a topic from your map for a bonus round.</span> <a href="#/home">Open map</a></div>`}
    </section>`;
  }

  function siteToy(c) {
    const d = c.siteD;
    const cosC = (9 + 16 - d * d) / 24;
    const C = Math.acos(Math.max(-1, Math.min(1, cosC)));
    const deg = C * 180 / Math.PI;
    const k = 38, ox = 22, oy = 170;
    const px = ox + 4 * k, py = oy;
    const qx = ox + 3 * k * Math.cos(C), qy = oy - 3 * k * Math.sin(C);
    const ok = Math.abs(deg - 90) < 0.35;
    const col = ok ? 'var(--aurora)' : 'var(--mars)';
    const verdict = ok ? 'Square ✓ Sam can screw it down.' : deg > 90 ? 'Too open: the corner is wider than 90°. Push the joists in.' : 'Too tight: the corner is under 90°. Ease the joists out.';
    return `<div class="card rise" id="site">
      <div class="row between"><div class="eyebrow">On site</div><span class="chip solar">Real world</span></div>
      <h3 style="margin:6px 0 10px">Sam measured 5.1 m. Square or not?</h3>
      <div class="site">
        <svg viewBox="0 0 200 190" aria-hidden="true">
          <line x1="${ox}" y1="${oy}" x2="${px}" y2="${py}" stroke="var(--solar)" stroke-width="7" stroke-linecap="round"/>
          <line x1="${ox}" y1="${oy}" x2="${qx.toFixed(1)}" y2="${qy.toFixed(1)}" stroke="var(--solar)" stroke-width="7" stroke-linecap="round"/>
          <line id="diag" x1="${px}" y1="${py}" x2="${qx.toFixed(1)}" y2="${qy.toFixed(1)}" stroke="${col}" stroke-width="2.5" stroke-dasharray="6 5"/>
          <text x="${ox + 2 * k}" y="${oy + 16}" fill="var(--ink-2)" font-size="11" text-anchor="middle" font-family="JetBrains Mono">4 m</text>
          <text x="${(ox + qx) / 2 - 14}" y="${(oy + qy) / 2}" fill="var(--ink-2)" font-size="11" text-anchor="end" font-family="JetBrains Mono">3 m</text>
          <path d="M ${ox + 16} ${oy} A 16 16 0 0 0 ${(ox + 16 * Math.cos(C)).toFixed(1)} ${(oy - 16 * Math.sin(C)).toFixed(1)}" fill="none" stroke="${col}" stroke-width="2"/>
        </svg>
        <div>
          <label for="siteR" class="small ink2">Diagonal on the tape: <b class="readout" id="siteD">${d.toFixed(2)} m</b></label>
          <input id="siteR" type="range" min="4.80" max="5.20" step="0.01" value="${d}" data-input="site">
          <div class="row between small"><span class="muted">Corner angle</span><span class="mono" id="siteA" style="color:${col}">${deg.toFixed(1)}°</span></div>
          <p class="verdict" id="siteV" style="color:${col}">${verdict}</p>
          <p class="small ink2">3² + 4² = 5², so a dead-square corner gives exactly 5 m. Slide to 5.00 to fix Sam's deck.</p>
        </div>
      </div>
    </div>`;
  }

  function viewPractice() {
    const p = prof();
    if (!p.session) return viewPracticeStart();
    if (p.session.finished) return viewSummary();
    const s = sess(), c = card(), q = curQ(), it = curItem(), tm = topicMeta(q.topicId);
    const res = resolved(c);
    const tries = c.guesses.filter(g => !g.stuck).length;
    const pips = s.items.map((x, i) => { const r = s.results[i]; return `<i class="${r ? 'done ' + r.outcome : ''} ${i === s.idx ? 'now' : ''}"></i>`; }).join('');
    const canType = !res && wellState() !== 'LOCKOUT';
    const guessBox = canType ? `
      <div class="guess">
        <label for="guess">${c.guesses.length ? 'Have another go' : 'Your guess or first step'}</label>
        <div class="hint">${c.guesses.length ? 'Use the hints below if you want them.' : 'Hints unlock after you commit something. A rough guess counts.'}</div>
        <input id="guess" class="mathin" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="text" placeholder="e.g. ${esc(q.check.type === 'pair' ? 'x = 2, y = 5' : q.check.type === 'set' ? '45, 135' : q.check.type === 'expr' ? '6x^2 + 1' : '7')}" value="${esc(c.draft)}" data-input="guess" aria-describedby="pv">
        <div class="keys" role="group" aria-label="Maths keys">${['√(', '^', '²', '/', 'π', 'θ', '°', '≥', '(', ')'].map(k => `<button type="button" data-action="key" data-arg="${esc(k)}" aria-label="Insert ${esc(k)}">${esc(k)}</button>`).join('')}</div>
        <div class="preview" id="pv" aria-live="polite"><span class="lbl">PREVIEW</span><span id="pvm">${c.draft ? tex(guessToTex(c.draft)) : '<span class="muted small">Type and it shows up as maths</span>'}</span></div>
        <div class="row wrap"><button class="btn solar" data-action="commit" ${c.draft.trim() ? '' : 'disabled'} id="commitBtn">Lock in my guess</button>
        <button class="btn ghost" data-action="stuck">I'm stuck</button>
        <button class="linkbtn" data-action="skip" style="margin-left:auto">Skip card</button></div>
      </div>` : '';
    const glines = c.guesses.length ? `<div class="guesses">${c.guesses.map(g => `<div class="gline"><span class="muted small">${g.stuck ? '—' : 'you'}</span><span>${g.stuck ? "I'm stuck" : esc(g.raw)}</span><span class="v ${g.stuck ? 'stuck' : g.ok ? 'ok' : 'no'}">${g.stuck ? 'honest' : g.ok ? 'checked ✓' : 'not yet'}</span></div>`).join('')}</div>` : '';
    const stamp = c.solved ? `<div class="stampbox${isNew(c.stampAt)}" aria-hidden="true">${tries === 1 && !c.stuck ? 'FIRST GO' : 'GOT IT'}</div>` : (c.guesses.length ? `<div class="stampbox lock${isNew(c.stampAt)}" aria-hidden="true">LOCKED IN</div>` : '');
    const ladder = RUNGS.map((r, i) => {
      const unlocked = c.guesses.length > 0;
      const open = i < c.hints;
      const ready = unlocked && !open && (i === c.hints || c.solved);
      const cls = open ? 'open' : ready ? 'ready' : 'locked';
      const body = open ? (r.k === 'full' ? glassbox(q.ladder.full, 'Checked solution') : `<div>${rich(q.ladder[r.k])}</div>`) : '';
      return `<div class="rung ${cls}"><button data-action="rung" data-arg="${i}" ${cls === 'locked' ? 'aria-disabled="true"' : ''} aria-expanded="${open}">
        <span class="n">${i + 1}</span><span><span class="t">${r.t}</span><br><span class="d">${cls === 'locked' && !unlocked ? 'Locked until you have a go' : r.d}</span></span>
        <span class="ic" aria-hidden="true">${open ? '▾' : ready ? '→' : '🔒'}</span></button>
        ${open ? `<div class="body${i === c.hints - 1 && isNew(c.rungAt) ? ' new' : ''}">${body}</div>` : ''}</div>`;
    }).join('');
    const rateBlock = res && !c.skipped ? (c.rating ? `
      <div class="card rise"><div class="row between"><b>Banked.</b><span class="chip ${c.outcome === 'nailed' ? 'cyan' : c.outcome === 'struggled' ? 'solar' : ''}">${{ nailed: 'Nailed it', struggled: 'Got there', bombed: 'Learning moment' }[c.outcome]}</span></div>
      <p class="small ink2">${esc(c.deltaMsg || '')}</p>
      <button class="btn primary block" data-action="next" style="margin-top:8px">${s.idx + 1 < s.items.length ? 'Next card →' : 'See how you went →'}</button></div>`
      : `<div class="card rise"><b>How did that feel?</b><p class="small muted">Honest answers help Mate plan what comes back.</p>
      <div class="rate" style="margin-top:8px">${[['easy', '💪', 'Easy'], ['ok', '🙂', 'Got there'], ['lost', '😵‍💫', 'Lost me']].map(([k, e, l]) => `<button data-action="rate" data-arg="${k}"><span aria-hidden="true">${e}</span>${l}</button>`).join('')}</div></div>`) : '';
    return `<section class="stack">
      <div class="row between"><span class="muted small mono">CARD ${s.idx + 1} / ${s.items.length}</span><button class="linkbtn" data-action="end-session">End session</button></div>
      <div class="pips" aria-hidden="true">${pips}</div>
      ${wearyBanner()}
      <article class="card glow qcard rise${c.guesses.length ? ' stamped' : ''}" aria-labelledby="qt">
        ${stamp}
        <div class="row wrap"><span class="chip cyan">${esc(tm.name)}</span><span class="chip violet">${esc(D.bloom[q.bloom].label)}</span>${it.reason ? `<span class="tag ${REASON[it.reason].cls}">${REASON[it.reason].text}</span>` : ''}</div>
        ${q.title ? `<h2 style="margin-top:14px">${esc(q.title)}</h2>` : ''}
        <div class="qtext" id="qt">${rich(q.prompt)}</div>
        ${q.realWorld === 'tradie' ? `<div class="realworld"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="var(--solar)" stroke-width="1.8" stroke-linecap="round"><path d="M3 21V9h4v12M3 13h4M3 17h4"/><path d="M7 21h14v-4H11"/><path d="M14 3l7 7-2 2-7-7z"/></svg><span>This is how builders check a corner is square without a giant set square. Real maths, real decks.</span></div>` : ''}
        ${glines}
        ${guessBox}
      </article>
      ${c.mate.length ? `<div class="stack" style="gap:10px" aria-live="polite">${c.mate.map(mateBubble).join('')}</div>` : ''}
      <div><div class="row between" style="margin-bottom:8px"><h2>Hint ladder</h2><span class="muted small">${c.hints}/4 used</span></div><div class="ladder">${ladder}</div></div>
      ${res && q.realWorld === 'tradie' ? siteToy(c) : ''}
      ${res && q.resource ? `<div class="callout rise"><b>${esc(q.resource.label)}</b><br><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(q.resource.query)}" target="_blank" rel="noopener">Search YouTube for "${esc(q.resource.query)}"</a><div class="note">A search, not a pick. Your teacher can choose the best video.</div></div>` : ''}
      ${rateBlock}
    </section>`;
  }

  function viewSummary() {
    const s = sess(), r = s.results;
    const nailed = r.filter(x => x.outcome === 'nailed').length;
    const hints = r.reduce((a, x) => a + x.hints, 0);
    const beaten = s.beaten || [];
    return `<section class="stack">
      <div class="card glow rise" style="text-align:center;padding:28px 18px">
        <div class="eyebrow">Session done</div>
        <div class="big" style="margin:12px 0 6px">${nailed}/${r.length}</div>
        <div class="ink2">first-go nails</div>
        <p style="margin-top:12px">${nailed === r.length && r.length ? 'Clean sweep. Absolute weapon.' : nailed ? 'Solid work. The wobbly ones come back soon so you can win them.' : 'Every card you fought through still counts. They come back next session.'}</p>
      </div>
      <div class="stats rise"><div class="stat"><b>${r.length}</b><span>Cards</span></div><div class="stat"><b>${hints}</b><span>Hints used</span></div><div class="stat"><b>${streakCount()}</b><span>Day streak</span></div></div>
      ${s.deltas.length ? `<div class="card rise"><h2>What changed</h2><div class="stack" style="gap:8px;margin-top:10px">${s.deltas.map(d => `<div class="delta"><span class="chip s-${d.before}" style="color:var(--c)">${STATUS[d.before].icon}</span>${d.before !== d.after ? `→ <span class="chip s-${d.after}" style="color:var(--c)">${STATUS[d.after].icon} ${STATUS[d.after].label}</span>` : ''}<span style="flex:1"><b>${esc(topicMeta(d.topicId).name)}</b><br><span class="small muted">${esc(d.msg || '')}</span></span></div>`).join('')}</div></div>` : ''}
      ${beaten.length ? `<div class="card rise"><h2>Mistakes beaten 🏆</h2>${beaten.map(b => `<div class="win"><span class="star">★</span>${esc(b)}</div>`).join('')}</div>` : ''}
      <div class="row wrap rise"><a class="btn primary" href="#/home" data-action="close-session">Back home</a><a class="btn" href="#/progress" data-action="close-session">See progress</a></div>
    </section>`;
  }

  // ----- Ask Mate -----
  function suggestions() {
    return S.active === 'jordan'
      ? ['Just give me the answer to x² − 5x + 6 = 0', 'Why does the chain rule work?', "I don't get logs 😩", 'What can you see about me?', 'I need a break']
      : ['Just tell me the hypotenuse with sides 5 and 12', 'Why do tradies use 3-4-5?', 'I hate fractions', 'What can you see about me?', 'I need a break'];
  }
  function viewMate() {
    const p = prof();
    if (!p.chat.length) p.chat.push({ who: 'm', born: Date.now(), text: `Hey ${stu().name}, I'm Mate. Ask me anything maths. One rule: if it's homework, you have a go first and I'll check it against a worked solution. Deal?` });
    const locked = wellState() === 'LOCKOUT';
    const thread = p.chat.map(m => {
      if (m.who === 'u') return `<div class="bubble u${isNew(m.born)}">${rich(m.text)}</div>`;
      let extra = '';
      if (m.kind === 'support') extra = supportHTML();
      if (m.kind === 'glassinfo') extra = `<div style="margin-top:8px">${glassInfoHTML()}</div>`;
      if (m.kind === 'offer-break' && !m.answered) extra = `<div class="row wrap" style="margin-top:10px"><button class="btn sm solar" data-action="take-break" data-arg="${m.born}">Start a 2-min break</button><button class="btn sm" data-action="decline-break" data-arg="${m.born}">Nah, keep going</button></div>`;
      return mateBubble(Object.assign({}, m, { extra }));
    }).join('');
    return `<section class="chatwrap">
      <details class="gbnotice rise" ${p.seenGlass ? '' : 'open'}>
        <summary data-action="glass-seen"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--cyan)" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="3.5"/></svg><span>Glass Box: what Mate can see</span><span class="chev" aria-hidden="true">▾</span></summary>
        <div class="inner">${glassInfoHTML()}</div>
      </details>
      <div class="thread" id="thread" aria-live="polite">${thread}</div>
      ${locked ? `<div class="unavailable">🌙 Reply unavailable — taking a break</div>` : `
      <div class="suggest" role="group" aria-label="Suggestions">${suggestions().map(t => `<button data-action="suggest" data-arg="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <form class="composer" data-form="chat"><label class="sr" for="chatIn">Message Mate</label><textarea id="chatIn" rows="1" placeholder="Ask Mate… (have a guess ready)" data-input="chat">${esc(p.chatDraft || '')}</textarea><button class="btn primary" type="submit" aria-label="Send">Send</button></form>`}
    </section>`;
  }
  function supportHTML() {
    return `<div class="support" style="margin-top:10px"><b>Talk to someone now</b><div class="small ink2">Support provided by these services, not MAIT. Texting's fine if calling feels like a lot.</div>
      ${D.support.map(s => `<div class="svc"><div style="flex:1;min-width:160px"><b>${esc(s.name)}</b><div class="small muted">${esc(s.who)}</div></div><span class="small">${esc(s.text)}</span>${s.call ? `<a class="btn sm" href="tel:${s.call.replace(/\s/g, '')}">Call ${esc(s.call)}</a>` : ''}<a class="btn sm ghost" href="${s.url}" target="_blank" rel="noopener">Website</a></div>`).join('')}
      <div class="note">If you're in danger right now, call 000.</div></div>`;
  }
  function mateChat(msg) {
    const p = prof();
    const placeholder = { who: 'm', typing: true, born: Date.now() };
    p.chat.push(placeholder);
    commit();
    scrollThread();
    setTimeout(() => {
      const i = p.chat.indexOf(placeholder);
      const m = Object.assign({ who: 'm', born: Date.now() }, msg);
      m.text = shorten(m.text);
      if (i >= 0) p.chat.splice(i, 1, m); else p.chat.push(m);
      commit();
      scrollThread();
    }, mateDelay());
  }
  function scrollThread() {
    if (!location.hash.startsWith('#/mate')) return;
    requestAnimationFrame(() => window.scrollTo({ top: document.body.scrollHeight, behavior: S.prefs.rm ? 'auto' : 'smooth' }));
  }
  function chatSend(text) {
    text = (text || '').trim();
    if (!text) return;
    const p = prof();
    p.chat.push({ who: 'u', text, born: Date.now() });
    p.chatDraft = '';
    bumpFatigue(4);
    if (D.crisisRe.test(text)) {
      mateChat({ text: "I'm really glad you told me. That sounds heavy, and you deserve to talk to a real person about it, ideally right now. These people are good at exactly this:", kind: 'support' });
      return;
    }
    if (p.chatPending) {
      const prob = D.chatProblems.find(x => x.id === p.chatPending.id);
      if (/show me|i give up|give up|full (working|solution)|just tell/i.test(text) && p.chatPending.tries >= 1) {
        p.chatPending = null;
        mateChat({ text: 'No stress, you had a real crack at it. Here\'s the checked working. Read it line by line and see which step you\'d have missed:', glass: { title: 'Checked solution', lines: prob.full } });
        return;
      }
      if (/stuck|no idea|dunno|idk|not sure/i.test(text)) {
        p.chatPending.tries++;
        mateChat({ text: "Stuck counts as a go. Here's a nudge: " + prob.nudge });
        return;
      }
      const r = checkAnswer({ check: prob.check }, text);
      if (r.ok) {
        p.chatPending = null;
        mateChat({ text: "Yes! That's right, you did that yourself. Here's the checked working so you can see the full shape of it:", glass: { title: 'Checked solution', lines: prob.full } });
      } else {
        p.chatPending.tries++;
        mateChat({ text: p.chatPending.tries >= 2 ? 'Not quite yet. Want the worked solution? Say "show me" and I\'ll put it up. No shame after two real goes.' : 'Not quite, but good on you for committing. ' + prob.nudge });
      }
      return;
    }
    const prob = D.chatProblems.find(x => x.re.test(text));
    if (prob) {
      p.chatPending = { id: prob.id, tries: 0 };
      mateChat({ text: `Happy to help with ${prob.label}. Before I show anything: what's your best guess, or your first step? Rough is fine. I'll check it against the worked solution.` });
      return;
    }
    if (D.homeworkRe.test(text)) {
      mateChat({ text: "Keen to help, but I won't just hand over the answer. That skips the bit where your brain actually learns it. Paste the question plus your best guess (even half a step) and I'll check it against a worked solution." });
      return;
    }
    const fits = x => (!x.course || x.course === S.active) && x.re.test(text);
    const GENERAL = ['break', 'frustrated', 'meta', 'hello', 'thanks'];
    const topical = D.chatIntents.find(x => !GENERAL.includes(x.id) && fits(x));
    const frustrated = D.chatIntents.find(x => x.id === 'frustrated' && fits(x));
    if (frustrated && topical) {
      mateChat({ text: "No wukkas, you're definitely not the only one. " + topical.text, glass: topical.glass });
      return;
    }
    const intent = D.chatIntents.find(fits);
    if (intent) {
      if (intent.action === 'glassbox') { mateChat({ text: "Good question to ask. Here's exactly what I can and can't see:", kind: 'glassinfo' }); return; }
      mateChat({ text: intent.text, glass: intent.glass, kind: intent.action === 'offer-break' ? 'offer-break' : undefined });
      return;
    }
    const names = stu().topics.filter(t => p.topics[t.id].status !== 'unseen').slice(0, 3).map(t => t.name.toLowerCase()).join(', ');
    mateChat({ text: `I'm a prototype, so my brain's a bit small right now 😅 Try asking about ${names}, or tap a suggestion below.` });
  }

  // ----- Progress -----
  function vaultItem(v) {
    const tn = topicMeta(v.topicId) ? topicMeta(v.topicId).name : v.topicId;
    return `<div class="vitem ${v.beaten ? 'beaten' : 'live'}"><div class="badge" aria-hidden="true">${v.beaten ? '🏆' : '🎯'}</div><div style="flex:1"><div class="fm">${esc(v.fm)}</div>
      <div class="small muted">${esc(tn)} · <span class="mono">${esc(v.ec)}</span> · seen ${v.count}×</div>
      <div class="small ${v.beaten ? '' : 'ink2'}" style="${v.beaten ? 'color:var(--aurora)' : ''}">${v.beaten ? `Beaten on ${fmtDate(v.beaten)}` : 'On your radar. A clean first go in this topic beats it.'}</div></div></div>`;
  }
  function viewProgress() {
    const p = prof(), s = stu();
    const seen = s.topics.filter(t => p.topics[t.id].status !== 'unseen');
    const green = s.topics.filter(t => ['solid', 'mastered'].includes(p.topics[t.id].status)).length;
    const weekLog = p.log.filter(l => Date.now() - l.t < 7 * DAY).length;
    const wins = p.wins.slice().sort((a, b) => b.t - a.t).slice(0, 6);
    const beaten = p.vault.filter(v => v.beaten).sort((a, b) => b.beaten - a.beaten);
    const live = p.vault.filter(v => !v.beaten);
    return `<section class="stack">
      <div class="rise"><div class="eyebrow">Progress</div><h1 style="margin-top:6px">Look how far you've come</h1></div>
      <div class="stats rise"><div class="stat"><b>${green}/${s.topics.length}</b><span>Topics green</span></div><div class="stat"><b>${streakCount()}</b><span>Day streak</span></div><div class="stat"><b>${p.grit}</b><span>Self-fixes 💪</span></div></div>
      <div class="card rise"><h2>Recent wins</h2><div style="margin-top:6px">${wins.length ? wins.map(w => `<div class="win"><span class="star" aria-hidden="true">★</span><span style="flex:1">${esc(w.text)}</span><span class="muted small">${fmtDate(w.t)}</span></div>`).join('') : '<p class="muted">Your wins land here.</p>'}</div>
        ${weekLog ? `<p class="note">${weekLog} card${weekLog > 1 ? 's' : ''} practised in this prototype so far this week.</p>` : ''}</div>
      <div class="card rise"><h2>Mistakes I've beaten</h2><p class="small ink2">Every mistake here was a real one you made, and then fixed. That's the whole game.</p>
        <div class="vault" style="margin-top:10px">${beaten.map(vaultItem).join('') || '<p class="muted">None yet. Give it time.</p>'}</div>
        ${live.length ? `<h3 style="margin-top:16px">Still on my radar</h3><div class="vault" style="margin-top:8px">${live.map(vaultItem).join('')}</div>` : ''}</div>
      <div class="card rise"><h2>Thinking ladder</h2><p class="small ink2">Not just "can you do it" but how deep. Recall → explain → use → pull apart → judge → build your own.</p>
        <div class="blooms" style="margin-top:12px">${seen.map(t => { const ps = p.topics[t.id]; return `<button class="bl" data-action="go" data-arg="#/topic/${t.id}" style="text-align:left;cursor:pointer;width:100%"><div class="row between"><b>${esc(t.name)}</b><span class="chip s-${ps.status}" style="color:var(--c)">${STATUS[ps.status].icon} ${STATUS[ps.status].label}</span></div>${bloomLadder(ps.bloom)}</button>`; }).join('')}</div></div>
    </section>`;
  }

  // ----- Privacy / me -----
  function sw(action, on, label, disabled) {
    return `<button class="switch" role="switch" aria-checked="${!!on}" aria-label="${esc(label)}" data-action="${action}" ${disabled ? 'disabled' : ''}></button>`;
  }
  function viewMe() {
    const s = stu(), c = consent(), junior = s.year < 11;
    const ksOn = c.typing && (!junior || c.parentOk);
    const cpm = KS.startedAt && KS.chars ? Math.round(KS.chars / Math.max(1, (KS.lastKey - KS.startedAt) / 60000)) : 0;
    return `<section class="stack">
      <div class="rise"><div class="eyebrow">Privacy & settings</div><h1 style="margin-top:6px">You're in charge</h1><p class="ink2">Plain English, no fine print.</p></div>
      <div class="card rise"><div class="row"><div class="avatar" aria-hidden="true">${esc(s.initial)}</div><div style="flex:1"><b>${esc(s.name)}</b><div class="small muted">${esc(s.courseLabel)} · ${esc(s.school)}</div></div><button class="btn sm" data-action="open-switch">Switch</button></div></div>

      <div class="card glow rise">
        <div class="setting"><div><div class="eyebrow">Off by default</div><h2 style="margin-top:6px">Typing insights</h2></div>${sw('toggle-typing', ksOn, 'Typing insights', junior && !c.parentOk)}</div>
        <p class="ink2">If you switch this on, MAIT looks at <b>how</b> you type in the answer box (not <b>what</b> you type) to spot when you're stuck or tired, and to notice when you fix your own mistakes.</p>
        <div class="seecols"><div><h3 style="color:var(--aurora)">It would look at</h3><ul class="small"><li>Long pauses (over 2 seconds)</li><li>How often you delete and retype</li><li>Rough typing speed</li></ul></div>
        <div><h3 style="color:var(--mars)">It never looks at</h3><ul class="small"><li>Anything outside MAIT</li><li>Your passwords or other apps</li><li>Your words, for this feature</li></ul></div></div>
        <p class="small ink2"><b>Who sees it:</b> just you, unless you also turn on sharing below. <b>What happens:</b> Mate might slow down, offer a hint, or say "you fixed that yourself 💪". It never marks you down.</p>
        ${junior ? `<div class="callout solar" style="margin-top:10px"><label class="row" style="align-items:flex-start;cursor:pointer"><input type="checkbox" data-action="parent-ok" ${c.parentOk ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--solar);margin-top:2px"><span><b>Because you're in Year 8, a parent or carer needs to say yes too.</b><br><span class="small ink2">Prototype: tick to pretend they've agreed. The real app would send them a request.</span></span></label></div>` : ''}
        ${ksOn ? `<div style="margin-top:14px"><b>Try it</b><p class="small muted">Type in here. These numbers live in this page's memory only: nothing is saved or sent.</p>
          <textarea class="ksdemo" data-input="ksdemo" data-ks="1" placeholder="Type a sentence, pause, delete a word, retype it…"></textarea>
          <div class="metrics" id="ksm">${ksMetrics(cpm)}</div>
          <div class="divider" style="margin:14px 0"></div>
          <div class="setting"><div><b>Share patterns with my tutor</b><div class="small ink2">Only weekly patterns (e.g. "often stuck after 9 pm"), never raw typing. Off by default.</div></div>${sw('toggle-share', c.share, 'Share patterns with my tutor')}</div>
          <button class="btn sm" data-action="ks-clear" style="margin-top:12px">Clear my typing numbers</button></div>` : ''}
      </div>

      <div class="card rise"><h2>What Mate can see</h2>${glassInfoHTML()}</div>

      <div class="card rise"><h2>Comfort</h2>
        <div class="setting" style="margin-top:10px"><div><b>Calm motion</b><div class="small ink2">Turns off animations. Also follows your device setting.</div></div>${sw('toggle-rm', S.prefs.rm, 'Calm motion')}</div>
        <div class="divider" style="margin:12px 0"></div>
        <div class="setting"><div><b>Bigger text</b><div class="small ink2">Easier on tired eyes.</div></div>${sw('toggle-big', S.prefs.big, 'Bigger text')}</div>
      </div>

      <div class="card rise"><h2>Your data</h2><p class="small ink2">In this prototype everything lives in your browser only.</p>
        <div class="row wrap" style="margin-top:8px"><button class="btn sm" data-action="download">Download my data</button><button class="btn sm ghost" data-action="reset">Reset prototype</button></div></div>
      <p class="proto">Prototype · sample data · no real student information</p>
    </section>`;
  }
  function ksMetrics(cpm) {
    const pauseNote = KS.pauses ? 'Thinking time. Totally normal.' : '—';
    const backNote = KS.retypes >= 2 ? 'Fixing as you go = metacognition 💪' : '—';
    return `<div class="metric"><b>${KS.keys}</b><span>Keys pressed</span></div>
      <div class="metric"><b>${KS.backspaces}</b><span>Deletes · ${backNote}</span></div>
      <div class="metric"><b>${KS.pauses}</b><span>Pauses &gt;2s · ${pauseNote}</span></div>
      <div class="metric"><b>${cpm}</b><span>Characters / min</span></div>`;
  }

  // ----- overlay: lockout / sheets -----
  let tick = null;
  function renderOverlay() {
    const st = wellState();
    if (st === 'LOCKOUT') {
      if (!overlay.querySelector('.lockout')) {
        const w = S.wellness;
        const last = prof().log.slice(-1)[0];
        const lastTopic = last ? topicMeta(last.topicId) : null;
        overlay.innerHTML = `<div class="lockout" role="dialog" aria-modal="true" aria-labelledby="lk-h"><div class="panel">
          <div class="eyebrow">${w.voluntary ? 'Breather' : 'Break time'}</div>
          <h1 id="lk-h">${w.voluntary ? 'Good call.' : "Mate's taking five too."}</h1>
          <p class="ink2">${w.voluntary ? 'Two minutes off the screen. Look at something far away, roll your shoulders, have some water.' : "You've been going hard. This isn't a punishment. Your brain files away what you just learnt while you rest."}</p>
          <div class="breath" aria-hidden="true"><div class="rim"></div><div class="orb"></div><div class="cue" id="cue">Breathe in</div></div>
          <div class="timer" id="lk-t" aria-live="off">2:00</div>
          <div class="unavailable" style="border-style:solid">🌙 Reply unavailable — taking a break</div>
          <div class="reflect"><b>While you wait, think about:</b><ul class="small ink2" style="margin:6px 0 0;padding-left:18px">
            ${lastTopic ? `<li>How would you explain ${esc(lastTopic.name.toLowerCase())} to a Year 7?</li>` : ''}
            <li>What's one thing that clicked today, and why did it work?</li>
            <li>Which hint would you skip next time?</li></ul></div>
          <div class="notepad"><label for="park"><b>Park a question for later</b></label><div class="small muted" style="margin-bottom:6px">Mate's chat is closed, but your thoughts aren't. Jot it down and it'll be waiting.</div>
            <textarea id="park" placeholder="e.g. why does the chain rule multiply?"></textarea>
            <div class="row" style="margin-top:8px"><button class="btn sm" data-action="park">Park it</button></div>
            <ul class="parked" id="parked">${w.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>
          ${w.voluntary ? `<button class="btn ghost" data-action="end-break">I'm good, back in</button>` : ''}
          <button class="linkbtn" data-action="support">Feeling rough, not just tired? Talk to someone</button>
          <button class="linkbtn proto" data-action="end-break">dev: end break now</button>
        </div></div>`;
      }
      if (!tick) tick = setInterval(updateTimer, 250);
      updateTimer();
    } else {
      if (overlay.querySelector('.lockout')) overlay.innerHTML = '';
      if (tick) { clearInterval(tick); tick = null; }
    }
  }
  function updateTimer() {
    const left = Math.max(0, S.wellness.lockUntil - Date.now());
    const el = document.getElementById('lk-t');
    if (el) el.textContent = `${Math.floor(left / 60000)}:${pad(Math.floor(left / 1000) % 60)}`;
    const cue = document.getElementById('cue');
    if (cue) cue.textContent = Math.floor(Date.now() / 4000) % 2 ? 'Breathe out' : 'Breathe in';
    if (left <= 0 && S.wellness.lockUntil) endBreak(false);
  }
  function openSheet(html, cls) {
    closeSheet();
    const bg = document.createElement('div');
    bg.className = 'sheet-bg'; bg.id = 'sheet';
    bg.innerHTML = `<div class="sheet ${cls || ''}" role="dialog" aria-modal="true"><div class="grab"></div>${html}<button class="btn ghost" data-action="close-sheet">Close</button></div>`;
    bg.addEventListener('click', e => { if (e.target === bg) closeSheet(); });
    document.body.appendChild(bg);
    const f = bg.querySelector('button, [tabindex]');
    if (f) f.focus();
  }
  function closeSheet() { const s = document.getElementById('sheet'); if (s) s.remove(); }
  function switchSheet() {
    openSheet(`<h2>Who's practising?</h2><p class="small muted">Sample students (fictional) for the prototype.</p>
      ${Object.values(D.students).map(s => `<button class="prof" data-action="switch" data-arg="${s.id}" aria-pressed="${S.active === s.id}"><span class="avatar" aria-hidden="true">${esc(s.initial)}</span><span><b>${esc(s.name)}</b><br><span class="small muted">${esc(s.courseLabel)}</span></span></button>`).join('')}`);
  }
  function wellnessSheet() {
    decay();
    const st = wellState(), sc = Math.round(S.wellness.score);
    openSheet(`<div class="eyebrow">Energy check</div><h2>${st === 'FRESH' ? 'Fresh and firing 🔋' : st === 'WEARY' ? 'Running a bit low 🪫' : 'On a break 🌙'}</h2>
      <div class="meter" aria-label="Tiredness ${sc} out of 100"><i style="width:${sc}%"></i></div>
      <p class="small ink2">MAIT keeps a rough tiredness score from how long and how hard you've been going, and it drops while you rest. When it's high, things slow down a little and Mate suggests a breather. It's never a punishment.</p>
      <button class="btn solar" data-action="take-break">Take a 2-minute breather</button>`);
  }
  function devSheet() {
    decay();
    const w = S.wellness, st = wellState();
    const mode = w.lockUntil > Date.now() ? 'LOCKOUT' : (w.override || 'AUTO');
    openSheet(`<div class="proto">Prototype controls · not in the real app</div><h2>Dev panel</h2>
      <div><b class="small">Wellness state</b> <span class="muted small">(now: ${st})</span>
        <div class="seg" style="margin-top:6px">${['AUTO', 'FRESH', 'WEARY', 'LOCKOUT'].map(m => `<button data-action="dev-well" data-arg="${m}" aria-pressed="${mode === m}">${m}</button>`).join('')}</div></div>
      <div><label for="fat" class="small"><b>Tiredness score</b> <span class="mono" id="fatv">${Math.round(w.score)}</span>/100 · WEARY ≥ 60, LOCKOUT at 100</label>
        <input id="fat" type="range" min="0" max="100" value="${Math.round(w.score)}" data-input="fatigue"></div>
      <label class="row small" style="cursor:pointer"><input type="checkbox" data-action="dev-short" ${w.shortTimer ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--solar)">Short break timer (10 s instead of 2 min)</label>
      <div class="divider"></div>
      <div class="row wrap"><button class="btn sm" data-action="dev-tomorrow">Jump to tomorrow</button><button class="btn sm" data-action="dev-support">Preview support banner</button><button class="btn sm" data-action="open-switch">Switch student</button></div>
      <button class="btn sm ghost" data-action="reset">Reset all prototype data</button>`, 'dev');
  }

  // ================= render / router =================
  function setChrome(tab) {
    document.documentElement.dataset.wellness = wellState();
    document.documentElement.dataset.rm = S.prefs.rm ? '1' : '0';
    document.documentElement.dataset.bigtext = S.prefs.big ? '1' : '0';
    document.getElementById('avatar').textContent = stu().initial;
    document.getElementById('wellchip-t').textContent = { FRESH: 'Fresh', WEARY: 'Low battery', LOCKOUT: 'On a break' }[wellState()];
    document.querySelectorAll('.tabbar a').forEach(a => { if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  }
  function render(fromRoute) {
    const h = location.hash.replace(/^#\/?/, '') || 'home';
    const [r, arg] = h.split('/');
    const active = document.activeElement;
    const focusId = active && active.id;
    const caret = active && typeof active.selectionStart === 'number' ? active.selectionStart : null;
    let html, tab = r;
    if (r === 'practice') html = viewPractice();
    else if (r === 'topic') { html = viewTopic(arg); tab = 'home'; }
    else if (r === 'mate') html = viewMate();
    else if (r === 'progress') html = viewProgress();
    else if (r === 'me') html = viewMe();
    else { html = viewHome(); tab = 'home'; }
    view.classList.toggle('anim', !!fromRoute);
    view.innerHTML = html;
    setChrome(tab);
    renderOverlay();
    if (focusId && !fromRoute) {
      const el = document.getElementById(focusId);
      if (el) { el.focus({ preventScroll: true }); if (caret != null && el.setSelectionRange) try { el.setSelectionRange(caret, caret); } catch (e) { /* */ } }
    }
  }
  function commit() { save(); render(false); }
  window.addEventListener('hashchange', () => { closeSheet(); render(true); window.scrollTo(0, 0); if (location.hash.startsWith('#/mate')) scrollThread(); });

  // ================= practice actions =================
  function mateCard(text) {
    const c = card();
    const ph = { typing: true, born: Date.now() };
    c.mate.push(ph);
    commit();
    setTimeout(() => {
      const i = c.mate.indexOf(ph);
      const m = { text: shorten(text), born: Date.now() };
      if (i >= 0) c.mate.splice(i, 1, m); else c.mate.push(m);
      commit();
    }, mateDelay());
  }
  const CORRECT = ["Yes! That's it. Checked against the worked solution ✓", 'Spot on. Clean as.', "That's the one. You didn't need me at all."];
  const WRONG = ["Not quite, but good on you for committing. That's the hard part. Want the nudge?", "Close-ish, not there yet. Have another crack or grab the first hint.", "Not yet. Every wrong guess tells us something. Try the nudge?"];
  function commitGuess() {
    const c = card(), q = curQ();
    const raw = (c.draft || '').trim();
    if (!raw) { const el = document.getElementById('guess'); if (el) { el.classList.remove('err'); void el.offsetWidth; el.classList.add('err'); } return; }
    const r = checkAnswer(q, raw);
    c.guesses.push({ raw, ok: r.ok, mis: r.mis ? r.mis.fm : null });
    c.draft = ''; c.stampAt = Date.now();
    bumpFatigue(6);
    const tries = c.guesses.filter(g => !g.stuck).length;
    if (r.ok) {
      c.solved = true;
      let msg = pick(CORRECT);
      if (r.unitMissing) msg = `Right number! But ${numbers(raw).slice(-1)[0]} what? ${numbers(raw).slice(-1)[0]} pink elephants? 🐘 Pop the units on (${q.unit}). On a real job, units are the difference between a deck and a disaster.`;
      if (tries > 1) msg = "There it is! You worked through that. That's the stuff that sticks.";
      const ksOn = consent().typing && (stu().year >= 11 || consent().parentOk);
      if (ksOn && c.ksBack >= 3) { msg += ' Also: you fixed that yourself before sending 💪'; prof().grit++; }
      mateCard(msg + (tries === 1 && !c.stuck ? ' The checked working is in the ladder if you want to see it.' : ''));
    } else if (r.mis) {
      addVault(q, r.mis);
      mateCard(r.mis.reply);
    } else {
      mateCard(pick(WRONG));
    }
    c.ksBack = 0;
  }
  function addVault(q, mis) {
    const v = prof().vault.find(x => x.topicId === q.topicId && x.fm === mis.fm);
    if (v) { v.count++; if (v.beaten) v.beaten = null; }
    else prof().vault.unshift({ id: 'v' + Date.now(), topicId: q.topicId, fm: mis.fm, ec: mis.ec, count: 1, firstSeen: Date.now(), beaten: null, evidence: q.id });
  }
  function outcomeOf(c) {
    if (c.skipped) return 'skipped';
    if (c.solved) { const first = c.guesses.find(g => !g.stuck); return !c.stuck && first && first.ok ? 'nailed' : 'struggled'; }
    return 'bombed';
  }
  function recordCard(conf) {
    const s = sess(), c = card(), q = curQ(), it = curItem();
    c.outcome = outcomeOf(c); c.rating = conf;
    const res = applyOutcome(it.topicId, q, c.outcome);
    const p = prof();
    p.log.push({ qid: q.id, topicId: it.topicId, outcome: c.outcome, confidence: conf, hints: c.hints, tries: c.guesses.length, t: Date.now() });
    s.results[s.idx] = { outcome: c.outcome, hints: c.hints };
    s.beaten = s.beaten || [];
    if (c.outcome === 'nailed') {
      p.wins.push({ t: Date.now(), text: `Nailed ${topicMeta(it.topicId).name.toLowerCase()} first go` });
      p.vault.filter(v => v.topicId === it.topicId && !v.beaten).forEach(v => { v.beaten = Date.now(); s.beaten.push(v.fm); p.wins.push({ t: Date.now(), text: `Beat a mistake: ${v.fm.toLowerCase()}` }); toast('🏆', `Mistake beaten: ${v.fm}`); });
    }
    if (res.before !== res.after && LEVELS.indexOf(res.after) > LEVELS.indexOf(res.before) && res.before !== 'unseen') {
      p.wins.push({ t: Date.now(), text: `${topicMeta(it.topicId).name}: ${STATUS[res.before].label} → ${STATUS[res.after].label}` });
      toast('⬆️', `${topicMeta(it.topicId).name} levelled up to ${STATUS[res.after].label}!`);
    }
    const ex = s.deltas.find(d => d.topicId === it.topicId);
    if (ex) { ex.after = res.after; ex.msg = res.msg; } else s.deltas.push({ topicId: it.topicId, before: res.before, after: res.after, msg: res.msg });
    const calib = conf === 'easy' && c.outcome !== 'nailed' ? 'You said easy but needed a couple of goes. Worth another look soon.' : conf === 'lost' && c.outcome === 'nailed' ? 'You got it first go even though it felt hard. Trust yourself a bit more!' : '';
    c.deltaMsg = [res.msg, calib].filter(Boolean).join(' ');
  }
  function nextCard() {
    const s = sess();
    if (s.idx + 1 < s.items.length) { s.idx++; s.card = newCard(); commit(); window.scrollTo({ top: 0, behavior: S.prefs.rm ? 'auto' : 'smooth' }); view.classList.add('anim'); }
    else finishSession();
  }
  function finishSession() {
    const s = sess(), p = prof();
    s.finished = true;
    const today = dayKey(Date.now());
    if (s.results.some(r => r && r.outcome !== 'skipped') && !p.streakDays.includes(today)) {
      p.streakDays.push(today);
      toast('🔥', `${streakCount()}-day streak!`);
    }
    commit(); view.classList.add('anim');
    window.scrollTo(0, 0);
    confetti();
  }

  // ================= event wiring =================
  const handlers = {
    go: arg => { location.hash = arg; },
    'start-today': () => startSession('today', buildToday()),
    'start-topic': id => startSession('topic', qsFor(id).slice(0, 3).map(q => ({ qid: q.id, topicId: id, reason: prof().topics[id].status }))),
    'ask-about': id => { prof().chatDraft = `Can you help me with ${topicMeta(id).name.toLowerCase()}?`; save(); location.hash = '#/mate'; },
    commit: () => commitGuess(),
    stuck: () => {
      const c = card();
      c.stuck = true; c.guesses.push({ stuck: true }); c.hints = Math.max(c.hints, 1); c.rungAt = Date.now(); c.stampAt = Date.now();
      bumpFatigue(4);
      mateCard("No wukkas. Stuck is a legit place to start, and saying so counts as a go. I've opened the nudge below. No answer yet, just a push.");
    },
    skip: () => { const c = card(); c.skipped = true; recordCard(null); nextCard(); },
    rung: (i, el) => {
      const c = card(); i = +i;
      if (el.getAttribute('aria-disabled') === 'true') { toast('🔒', c.guesses.length ? 'One rung at a time.' : 'Have a go first. Even "I\'m stuck" unlocks the first hint.'); return; }
      if (i < c.hints) return;
      c.hints = i + 1; c.rungAt = Date.now();
      if (i === 3 && !c.solved) c.revealed = true;
      bumpFatigue(2);
      commit();
    },
    rate: k => { recordCard(k); commit(); },
    next: () => nextCard(),
    'end-session': () => { const s = sess(); if (s.results.filter(Boolean).length) finishSession(); else { prof().session = null; commit(); location.hash = '#/home'; } },
    'close-session': () => { prof().session = null; save(); },
    key: k => {
      const el = document.getElementById('guess'); if (!el) return;
      const a = el.selectionStart || el.value.length, b = el.selectionEnd || el.value.length;
      el.value = el.value.slice(0, a) + k + el.value.slice(b);
      const pos = a + k.length; el.focus(); el.setSelectionRange(pos, pos);
      onGuessInput(el);
    },
    suggest: t => chatSend(t),
    'glass-seen': () => { prof().seenGlass = true; save(); },
    'take-break': (born) => { if (born) { const m = prof().chat.find(x => String(x.born) === String(born)); if (m) m.answered = true; } closeSheet(); startBreak(true); },
    'decline-break': born => { const m = prof().chat.find(x => String(x.born) === String(born)); if (m) m.answered = true; prof().chat.push({ who: 'm', born: Date.now(), text: "Sweet, we'll keep it light. Shout if you change your mind." }); commit(); },
    'end-break': () => endBreak(true),
    park: () => { const t = document.getElementById('park'); if (t && t.value.trim()) { S.wellness.notes.push(t.value.trim()); save(); document.getElementById('parked').innerHTML = S.wellness.notes.map(n => `<li>${esc(n)}</li>`).join(''); t.value = ''; } },
    support: () => openSheet(`<h2>You're not on your own</h2>${supportHTML()}`),
    'open-switch': () => switchSheet(),
    'open-wellness': () => wellnessSheet(),
    'open-dev': () => devSheet(),
    'close-sheet': () => closeSheet(),
    switch: id => { S.active = id; closeSheet(); save(); toast('👋', `Now viewing as ${D.students[id].name} (${D.students[id].courseLabel})`); if (location.hash.startsWith('#/topic')) location.hash = '#/home'; else render(true); },
    'toggle-typing': () => { const c = consent(); c.typing = !c.typing; if (!c.typing) { c.share = false; Object.keys(KS).forEach(k => { KS[k] = 0; }); } commit(); toast(c.typing ? '👀' : '🙈', c.typing ? 'Typing insights on. You can switch it off any time.' : 'Typing insights off. Nothing is tracked.'); },
    'toggle-share': () => { const c = consent(); c.share = !c.share; commit(); },
    'parent-ok': (a, el) => { const c = consent(); c.parentOk = el.checked; if (!c.parentOk) { c.typing = false; c.share = false; } commit(); },
    'ks-clear': () => { Object.keys(KS).forEach(k => { KS[k] = 0; }); commit(); toast('🧹', 'Cleared. (They were never saved anyway.)'); },
    'toggle-rm': () => { S.prefs.rm = !S.prefs.rm; commit(); },
    'toggle-big': () => { S.prefs.big = !S.prefs.big; commit(); },
    download: () => {
      const blob = new Blob([JSON.stringify({ exported: fmtDate(Date.now()), student: stu().name, profile: prof(), consent: consent() }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `mait-${S.active}-data.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    reset: () => { if (!confirm('Reset all prototype data for both sample students?')) return; S = freshState(); save(); closeSheet(); location.hash = '#/home'; render(true); toast('↺', 'Fresh start.'); },
    'dev-well': m => {
      const w = S.wellness;
      if (m === 'LOCKOUT') { w.override = null; closeSheet(); startBreak(false); return; }
      w.lockUntil = 0; w.override = m === 'AUTO' ? null : m;
      if (m === 'WEARY' && w.score < 60) w.score = 70;
      if (m === 'FRESH') w.score = Math.min(w.score, 20);
      commit(); devSheet();
    },
    'dev-short': (a, el) => { S.wellness.shortTimer = el.checked; save(); },
    'dev-tomorrow': () => { shiftDays(1); closeSheet(); commit(); toast('⏭️', 'Moved one day forward. Due topics are back.'); },
    'dev-support': () => openSheet(`<h2>Support banner preview</h2><p class="small muted">Shown when Mate hears distress language. Not a popup that blocks the chat.</p>${supportHTML()}`)
  };
  function shiftDays(n) {
    const d = n * DAY;
    Object.values(S.profiles).forEach(p => {
      Object.values(p.topics).forEach(t => { if (t.lastSeen) t.lastSeen -= d; if (t.lastSucceeded) t.lastSucceeded -= d; t.nailedDays = t.nailedDays.map(k => dayKey(keyToTime(k) - d)); });
      p.vault.forEach(v => { v.firstSeen -= d; if (v.beaten) v.beaten -= d; });
      p.wins.forEach(w => { w.t -= d; });
      p.log.forEach(l => { l.t -= d; });
      p.streakDays = p.streakDays.map(k => dayKey(keyToTime(k) - d));
      if (p.session && p.session.finished) p.session = null;
    });
  }

  document.addEventListener('click', e => {
    const a = e.target.closest('[data-action]');
    if (!a) return;
    const act = a.dataset.action;
    if (!handlers[act]) return;
    if (a.tagName === 'BUTTON' && a.type !== 'submit') e.preventDefault();
    if (act === 'glass-seen') { handlers[act](); return; } // let <details> toggle natively
    handlers[act](a.dataset.arg, a, e);
  });
  document.addEventListener('submit', e => {
    if (e.target.dataset.form === 'chat') { e.preventDefault(); const t = document.getElementById('chatIn'); chatSend(t.value); }
  });
  function onGuessInput(el) {
    const c = card(); c.draft = el.value;
    const pv = document.getElementById('pvm');
    if (pv) pv.innerHTML = el.value.trim() ? tex(guessToTex(el.value)) : '<span class="muted small">Type and it shows up as maths</span>';
    const b = document.getElementById('commitBtn'); if (b) b.disabled = !el.value.trim();
    save();
  }
  document.addEventListener('input', e => {
    const k = e.target.dataset.input;
    if (k === 'guess') onGuessInput(e.target);
    else if (k === 'chat') { prof().chatDraft = e.target.value; }
    else if (k === 'fatigue') {
      S.wellness.score = +e.target.value; S.wellness.lastAt = Date.now(); S.wellness.override = null;
      document.getElementById('fatv').textContent = e.target.value; save(); setChrome(document.querySelector('.tabbar a[aria-current]') ? document.querySelector('.tabbar a[aria-current]').dataset.tab : 'home');
      if (S.wellness.score >= 100) { closeSheet(); startBreak(false); }
    } else if (k === 'site') {
      const c = card(); c.siteD = +e.target.value; save();
      const box = document.getElementById('site');
      if (box) { const tmp = document.createElement('div'); tmp.innerHTML = siteToy(c); const nb = tmp.firstElementChild; nb.classList.remove('rise'); box.querySelector('svg').replaceWith(nb.querySelector('svg')); ['siteD', 'siteA', 'siteV'].forEach(id => { const o = document.getElementById(id), n = nb.querySelector('#' + id); o.textContent = n.textContent; o.style.color = n.style.color; }); }
    }
  });
  // Keystroke insights: only when consent is on. Counted in memory (KS), never stored or sent.
  document.addEventListener('keydown', e => {
    const t = e.target;
    if (t.id === 'chatIn' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); chatSend(t.value); return; }
    if (t.id === 'guess' && e.key === 'Enter') { e.preventDefault(); commitGuess(); return; }
    const isGuess = t.id === 'guess', isDemo = t.dataset && t.dataset.ks;
    if (!(isGuess || isDemo)) return;
    const c = consent();
    if (!c.typing || (stu().year < 11 && !c.parentOk)) return;
    const now = Date.now();
    if (!KS.startedAt) KS.startedAt = now;
    if (KS.lastKey && now - KS.lastKey > 2000) KS.pauses++;
    KS.keys++;
    if (e.key === 'Backspace' || e.key === 'Delete') { KS.backspaces++; if (isGuess) card().ksBack++; if (KS.lastWasChar) KS.retypes++; KS.lastWasChar = false; }
    else if (e.key.length === 1) { KS.chars++; KS.lastWasChar = true; }
    KS.lastKey = now;
    if (isDemo) {
      const m = document.getElementById('ksm');
      if (m) m.innerHTML = ksMetrics(KS.chars ? Math.round(KS.chars / Math.max(1, (KS.lastKey - KS.startedAt) / 60000)) : 0);
    }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

  // ================= boot =================
  decay();
  if (S.wellness.lockUntil && S.wellness.lockUntil < Date.now()) S.wellness.lockUntil = 0;
  if (!location.hash) location.hash = '#/home';
  render(true);
  setInterval(() => { decay(); const before = document.documentElement.dataset.wellness; if (before !== wellState()) render(false); }, 30000);
  // Exposed for the headless test (tests/run.js) and for poking around in devtools.
  window.MAIT_PROTO = { state: () => S, checkAnswer, buildToday, applyOutcome, normalise, numbers, handlers, render, chatSend, views: { viewHome, viewPractice, viewMate, viewProgress, viewMe, viewTopic }, setDraft: v => { card().draft = v; } };
})();
