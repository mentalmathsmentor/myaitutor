/*
 * MAIT Tutor V1 prototype — UI layer (vanilla JS, hash routing, state in memory + localStorage).
 * Logic lives in mastery.js (state machine) and engine.js (deck / extraction / commit / report).
 * Routes:
 *   #/                       roster
 *   #/s/:id/brief            pre-session brief (zero typing)
 *   #/s/:id/session          in-session mode (full screen)
 *   #/s/:id/post             post-session dump → review → commit
 *   #/s/:id/map              traffic-light syllabus map
 *   #/s/:id/memory           Tier 1 profile + Tier 2 episodic timeline
 *   #/s/:id/report[/:sess]   parent report preview
 */
(function () {
  'use strict';
  const M = window.MAITMastery, E = window.MAITEngine, D = window.MAITData;
  const LS_KEY = 'mait-tutor-proto-v3';
  const OUT = {
    nailed: { g: '✓', name: 'Nailed', key: '1' },
    struggled: { g: '~', name: 'Struggled', key: '2' },
    bombed: { g: '✗', name: 'Bombed', key: '3' },
    skipped: { g: '→', name: 'Skip', key: '4' },
  };
  const ST_LABEL = { unseen: 'Unseen', introduced: 'Introduced', shaky: 'Shaky', solid: 'Solid', mastered: 'Mastered' };

  // ------------------------------------------------------------ state
  let S = load();
  const U = { reveal: false, pop: null, logOpen: false, mapTopic: null, open: {}, memQ: '', memType: 'all', reportEdit: false, pseudo: true, cmdBusy: false, extracting: null, settings: false, help: false, savedAt: 0 };

  function load() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const st = JSON.parse(raw);
        if (st && st.version === 3) { E.bind(D); return st; }
      }
    } catch (e) { /* ignore */ }
    return E.seedState(D);
  }
  let saveT;
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(() => { try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) { toast('Could not save to this browser (storage full or blocked).'); } }, 120);
  }
  function resetDemo() {
    localStorage.removeItem(LS_KEY);
    S = E.seedState(D);
    Object.assign(U, { reveal: false, pop: null, logOpen: false, mapTopic: null, open: {}, extracting: null, settings: false });
    toast('Demo data reset');
    location.hash = '#/';
    render();
  }

  // ------------------------------------------------------------ helpers
  const $ = (sel, root) => (root || document).querySelector(sel);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (iso) => (iso ? E.fmtDate(iso) : '—');
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const FULL_DOW = { Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' };
  function dow(iso) { const [y, m, d] = iso.split('-').map(Number); return DOW[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]; }
  function relDay(iso) {
    const n = M.daysBetween(S.today, iso);
    if (n === 0) return 'Today';
    if (n === 1) return 'Tomorrow';
    return `${dow(iso)} ${fmt(iso).slice(0, 5)}`;
  }
  const initials = (n) => n.split(' ').map((x) => x[0]).join('').slice(0, 2);
  const pill = (status) => (status == null ? '<span class="st st-null">blank</span>' : `<span class="st st-${status}">${ST_LABEL[status]}</span>`);
  const ladder = (status) => `<span class="ladder l${Math.max(0, M.levelIndex(status || 'unseen'))}" title="${ST_LABEL[status || 'unseen']}"><i></i><i></i><i></i><i></i></span>`;
  const lvl = (n) => `<span class="lvl v${n}" title="Level ${n}"><i></i><i></i><i></i></span>`;
  const plainTex = (s) => E.stripTex(s);
  function snippet(latex, n) {
    const t = plainTex(String(latex).replace(/<[^>]+>/g, '').replace(/\\\[|\\\]/g, ' ').replace(/\\(dfrac|frac)/g, ''));
    return t.length > n ? t.slice(0, n - 1) + '…' : t;
  }
  function toast(msg) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = msg;
    $('#toast').appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }
  function flash(colour) {
    const el = document.createElement('div');
    el.className = 'flash';
    el.style.background = `radial-gradient(circle at 50% 100%, ${colour}, transparent 70%)`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 400);
  }
  function typeset(root) {
    if (!window.renderMathInElement) return;
    window.renderMathInElement(root || document.body, {
      delimiters: [{ left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }],
      throwOnError: false,
    });
  }
  const student = (id) => E.student(S, id);
  const sessionById = (id) => S.sessions.find((s) => s.id === id);
  const course = (s) => D.COURSES[s.course];
  const yearCourse = (s) => `Year ${s.year_level} · ${s.course}`;

  // ------------------------------------------------------------ routing
  function route() {
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    if (parts[0] === 's' && parts[1] && student(parts[1])) return { view: parts[2] || 'brief', sid: parts[1], arg: parts[3] || null };
    return { view: 'roster' };
  }
  window.addEventListener('hashchange', () => { U.reveal = false; U.pop = null; U.reportEdit = false; render(); window.scrollTo(0, 0); });

  let timerI = null;
  function render() {
    const r = route();
    $('#clock').textContent = `${dow(S.today)} ${fmt(S.today)}`;
    document.body.classList.toggle('in-session', r.view === 'session');
    clearInterval(timerI);
    let html = '';
    if (r.view === 'roster') html = viewRoster();
    else {
      const s = student(r.sid);
      if (r.view === 'session') html = viewSession(s);
      else {
        const body = { brief: viewBrief, post: viewPost, map: viewMap, memory: viewMemory, report: viewReport }[r.view];
        html = `<div class="wrap">${studentHead(s, r.view)}${body ? body(s, r.arg) : '<p>Not found</p>'}</div>`;
      }
    }
    $('#view').innerHTML = html;
    $('#crumbs').innerHTML = crumbs(r);
    renderOverlay();
    typeset($('#view'));
    if (r.view === 'session') {
      timerI = setInterval(tickTimer, 1000);
      tickTimer();
    }
  }
  function crumbs(r) {
    if (r.view === 'roster') return '<span>Roster</span>';
    const s = student(r.sid);
    const names = { brief: 'Pre-session brief', session: 'Session', post: 'Post-session', map: 'Syllabus map', memory: 'Memory', report: 'Parent report' };
    return `<a href="#/">Roster</a><span>/</span><a href="#/s/${s.id}/brief">${esc(s.name)}</a><span>/</span><span>${names[r.view] || ''}</span>`;
  }

  // ------------------------------------------------------------ roster
  function viewRoster() {
    const rows = S.students.map((s) => ({ s, next: E.nextSession(S, s.id) })).sort((a, b) => ((a.next && a.next.date + a.next.time) || '9').localeCompare((b.next && b.next.date + b.next.time) || '9'));
    const today = rows.filter((x) => x.next && x.next.date === S.today);
    const agenda = rows.filter((x) => x.next).slice(0, 5).map(({ s, next }) => `
      <div class="agenda-row"><span class="t ${next.date === S.today ? '' : 'later'}">${next.date === S.today ? E.to12h(next.time) : relDay(next.date)}</span>
        <span><b>${esc(s.name.split(' ')[0])}</b> <span class="dim">· ${esc(next.planned_topic)}</span></span>
        <a class="btn sm ${next.date === S.today ? 'primary' : 'ghost'}" href="#/s/${s.id}/brief">Brief</a></div>`).join('');
    const cards = rows.map(({ s, next }, i) => {
      const b = E.brief(S, s.id);
      const strip = course(s).topics.map((t) => `<i class="${E.masteryFor(S, s.id, t).status}" title="${esc(t)}"></i>`).join('');
      const state = next && next.status === 'in_progress' ? ['Resume session', `#/s/${s.id}/session`] : next && next.status === 'ended' ? ['Review dump', `#/s/${s.id}/post`] : ['Open brief', `#/s/${s.id}/brief`];
      return `<article class="scard" style="--accent:${s.colour};animation-delay:${i * 50}ms">
        <div class="scard-top"><div class="avatar">${initials(s.name)}</div><div><h2>${esc(s.name)}</h2><div class="course">${esc(yearCourse(s))}</div></div></div>
        <div class="next">${next ? `<span class="when ${next.date === S.today ? '' : 'later'}">${relDay(next.date)} · ${E.to12h(next.time)}</span><span class="topic">${esc(next.planned_topic)}</span>` : '<span class="dim">No session planned</span>'}</div>
        <div class="oneliner">${esc(s.oneliner)}</div>
        <div class="strip" title="Syllabus map">${strip}</div>
        <div class="scard-foot">
          <span class="chip cyan">${b.due.length} due</span><span class="chip mars">${b.friction.length} friction</span>
          <a class="btn sm ghost" href="#/s/${s.id}/map">Map</a><a class="btn sm ghost" href="#/s/${s.id}/memory">Memory</a>
          <a class="btn sm primary" href="${state[1]}">${state[0]}</a>
        </div></article>`;
    }).join('');
    return `<div class="wrap">
      <div class="roster-head">
        <div><div class="eyebrow">Mental Maths Mentor · 1-1 tutoring</div>
          <h1>${FULL_DOW[dow(S.today)]} <em>${fmt(S.today)}</em></h1>
          <p class="muted">${today.length} session${today.length === 1 ? '' : 's'} today · ${rows.filter((x) => x.next).length} this week. Every brief and deck is already built — nothing to type before you sit down.</p></div>
        <div class="agenda"><div class="eyebrow" style="margin-bottom:6px">Up next</div>${agenda}</div>
      </div>
      <div class="cards">${cards}</div>
    </div>`;
  }

  function studentHead(s, view) {
    const next = E.nextSession(S, s.id);
    const pend = next && next.status === 'ended';
    const tabs = [['brief', 'Brief'], ['session', next && next.status === 'in_progress' ? 'Resume' : 'Session'], ['post', 'Post-session'], ['map', 'Map'], ['memory', 'Memory'], ['report', 'Report']]
      .map(([k, n]) => `<a href="#/s/${s.id}/${k}" class="${view === k ? 'on' : ''}">${n}${k === 'post' && pend ? '<span class="dot"></span>' : ''}</a>`).join('');
    return `<div class="stu-head" style="--accent:${s.colour}">
      <div class="avatar" style="background:${s.colour}">${initials(s.name)}</div>
      <div><h1>${esc(s.name)}</h1><div class="meta">${esc(yearCourse(s))} · ${esc(s.pronouns)}${next ? ` · next: <b class="mono" style="color:var(--cyan);font-weight:500">${relDay(next.date)} ${E.to12h(next.time)}</b>` : ''}</div></div>
      <nav class="tabs">${tabs}</nav></div>
      ${pend && view !== 'post' ? `<div class="banner">⚑ Session ended — the brain-dump and review haven't been committed yet.<a class="btn sm" href="#/s/${s.id}/post">Finish post-session</a></div>` : ''}`;
  }

  // ------------------------------------------------------------ brief
  function viewBrief(s) {
    const b = E.brief(S, s.id);
    const sess = b.session;
    if (!sess) return `<div class="panel"><div class="panel-b">No planned session. Commit a post-session to plan the next one.</div></div>`;
    if (!sess.deck) { sess.deck = E.buildDeck(S, s.id); save(); }
    const deck = sess.deck;
    const locked = sess.status !== 'planned';
    const order = ['mastered', 'solid', 'shaky', 'introduced', 'unseen'];
    const colours = { unseen: 'var(--st-unseen)', introduced: 'var(--st-introduced)', shaky: 'var(--st-shaky)', solid: 'var(--st-solid)', mastered: 'var(--st-mastered)' };
    const bar = order.map((k) => b.counts[k] ? `<span style="flex:${b.counts[k]};background:${colours[k]}" title="${ST_LABEL[k]}: ${b.counts[k]}"></span>` : '').join('');
    const leg = order.map((k) => `<div><span class="sw" style="background:${colours[k]}"></span>${ST_LABEL[k]}<b>${b.counts[k]}</b></div>`).join('');
    const lastRows = b.last ? (b.last.transitions || []).map((t) => `<div class="delta-row"><span class="tp">${esc(t.topic)}</span>${pill(t.from)}<span class="arrow">→</span>${pill(t.to)}</div>`).join('') : '';
    const lastCounts = Object.keys(OUT).map((o) => `<span class="o ${o}">${OUT[o].g}${b.lastLog.filter((q) => q.outcome === o).length}</span>`).join(' ');
    const fric = b.friction.slice(0, 5).map((v) => `<div class="fric"><div class="lb">${esc(v.label)}</div><span class="hits" title="times seen">×${v.hits}</span>
      <div class="mt"><span class="chip">${esc(v.error_class)}</span><span>${esc(v.topic)}</span><span>· last ${fmt(v.last_seen)}</span></div></div>`).join('') || '<div class="dim">Nothing active in the vault.</div>';
    const dueRows = b.due.slice(0, 8).map((i, n) => `<tr class="${i.has_bank ? '' : 'nobank'}"><td class="rank">${String(n + 1).padStart(2, '0')}</td><td>${esc(i.topic)}${i.reinforce ? ' <span class="chip mars">reinforce</span>' : ''}${i.status === 'mastered' ? ' <span class="chip aurora">mastered · check</span>' : ''}</td><td>${pill(i.status)}</td><td class="n">${fmt(M.addDays(b.now, -i.days_since_seen))}</td><td class="n"><span class="od ${i.overdue_days > 20 ? 'hot' : i.overdue_days > 7 ? 'warm' : ''}">+${i.overdue_days}d</span></td></tr>`).join('');
    const topicOpts = course(s).strands.map(([strand, ts]) => `<optgroup label="${esc(strand)}">${ts.map((t) => {
      const rec = E.masteryFor(S, s.id, t);
      return `<option value="${esc(t)}" ${t === deck.planned ? 'selected' : ''}>${esc(t)} — ${ST_LABEL[rec.status].toLowerCase()}${rec.status === 'mastered' ? ' (check only)' : ''}</option>`;
    }).join('')}</optgroup>`).join('');
    const lane = (key, title, sub) => `<div><div class="lane-h"><h4>${title}</h4><span class="eyebrow">${sub}</span></div>${deck[key].map((c) => miniCard(c)).join('') || '<div class="dim">—</div>'}</div>`;
    const p = b.profile;
    return `<div class="brief">
      <div class="stack">
        <section class="panel"><div class="panel-h"><h3>Mastery snapshot</h3><span class="eyebrow">${b.total} corpus topics</span></div>
          <div class="panel-b"><div class="snapbar">${bar}</div><div class="snapleg">${leg}</div>
          <div style="margin-top:10px"><a class="btn sm ghost" href="#/s/${s.id}/map">Open syllabus map →</a></div></div></section>
        <section class="panel"><div class="panel-h"><h3>Last session</h3><span class="eyebrow">${b.last ? fmt(b.last.date) : '—'}</span></div>
          <div class="panel-b">${b.last ? `<div class="muted" style="font-size:12.5px;margin-bottom:8px">${esc(b.last.summary || '')}</div>${lastRows || '<div class="dim">No status changes.</div>'}<div class="mono dim" style="font-size:11px;margin-top:8px">taps: ${lastCounts}</div>` : '<div class="dim">First session.</div>'}</div></section>
        <section class="panel"><div class="panel-h"><h3>Active friction</h3><span class="eyebrow">Mistake Vault</span></div><div class="panel-b">${fric}</div></section>
        <section class="panel"><div class="panel-h"><h3>Profile</h3><span class="eyebrow">Tier 1</span></div>
          <div class="panel-b profile-peek"><div>${esc(p.summary)}</div><dl><dt>Watch for</dt><dd>${esc(p.fields['Watch for'] || '')}</dd><dt>Context</dt><dd>${esc(p.fields.Context || '')}</dd></dl>
          <a class="btn sm ghost" href="#/s/${s.id}/memory" style="margin-top:8px">Edit memory →</a></div></section>
      </div>
      <div class="stack">
        <section class="panel"><div class="sessbar">
          <div style="flex:1;min-width:0"><div class="eyebrow">${relDay(sess.date)} · ${E.to12h(sess.time)} · planned topic</div>
            <div style="display:flex;gap:10px;align-items:center;margin-top:6px;flex-wrap:wrap">
              <select class="sel" data-act="planned" ${locked ? 'disabled' : ''}>${topicOpts}</select>
              ${pill(deck.plannedStatus)} ${locked ? '<span class="chip solar">deck locked — session started</span>' : '<span class="chip">changing it rebuilds the deck</span>'}</div></div>
          <a class="btn lg primary" href="#/s/${s.id}/session" data-act="start">${sess.status === 'in_progress' ? 'Resume session' : sess.status === 'ended' ? 'Session ended' : 'Start session'} <kbd>↵</kbd></a></div>
          ${deck.suppressed ? `<div class="warn">✦ <span><b>${esc(deck.planned)}</b> is mastered, so it's suppressed from new teaching. The main set is a check-up instead (harder questions, no re-teaching). It still feeds retrieval when overdue — never hard-blocked.</span></div>` : ''}
        </section>
        <section class="panel"><div class="panel-h"><h3>Due retrievals</h3><span class="eyebrow">ranked by overdue · as at ${fmt(b.now)}</span></div>
          <div class="panel-b" style="padding-top:6px">${dueRows ? `<table class="due"><thead><tr><th>#</th><th>Topic</th><th>Status</th><th style="text-align:right">Last seen</th><th style="text-align:right">Overdue</th></tr></thead><tbody>${dueRows}</tbody></table><div class="dim" style="font-size:11px;margin-top:8px">Faded rows have no questions in the sample bank (production generates them). Intervals: shaky → next session · solid → 2–3 weeks · mastered → 6 weeks.</div>` : '<div class="dim">Nothing due. Nice.</div>'}</div></section>
        <section class="panel"><div class="panel-h"><h3>Pre-generated deck</h3><span class="ai-mark">AI draft — tutor to review</span><span class="eyebrow">${deck.warmup.length + deck.main.length + deck.reserve.length} cards · built ${fmt(deck.generated_at)}</span></div>
          <div class="panel-b"><div class="lanes">${lane('warmup', 'Warm-up', 'trap + retrieval')}${lane('main', deck.suppressed ? 'Check set' : 'Main set', deck.planned)}${lane('reserve', 'Challenge reserve', 'pull when flying')}</div></div></section>
      </div></div>`;
  }
  function miniCard(c) {
    const q = E.question(S, c.qid) || c.question;
    const open = U.open[c.cid];
    return `<div class="mini" data-act="toggle-mini" data-cid="${c.cid}">
      <div class="mini-top"><span class="lbl ${c.label}">${c.label}</span><span class="tp">${esc(q.topic)}</span>${lvl(q.level)}</div>
      <div class="q">${q.question_latex}</div>
      ${c.why ? `<div class="why">${c.why}</div>` : ''}
      ${open ? `<div class="ans">${q.teacher_answer_latex}</div>` : ''}</div>`;
  }

  // ------------------------------------------------------------ session
  function ensureQueue(sess) {
    if (!sess.queue) {
      sess.queue = sess.deck.warmup.concat(sess.deck.main).map((c) => ({ cid: c.cid, qid: c.qid, section: c.section, label: c.label, why: c.why || null, outcome: null, qlog_id: null }));
      sess.reserveLeft = sess.deck.reserve.map((c) => ({ cid: c.cid, qid: c.qid, section: 'reserve', label: 'Challenge', why: c.why || null, outcome: null, qlog_id: null }));
      sess.cursor = 0;
    }
  }
  function currentSession(sid) {
    const sess = E.nextSession(S, sid);
    return sess && (sess.status === 'in_progress' || sess.status === 'planned' || sess.status === 'ended') ? sess : null;
  }
  function viewSession(s) {
    let sess = currentSession(s.id);
    if (!sess) return `<div class="sess"><div class="done-panel"><h2>No session to run</h2><a class="btn" href="#/s/${s.id}/brief">Back to brief</a></div></div>`;
    if (sess.status === 'ended') return `<div class="sess"><div></div><div></div><div class="done-panel"><h2>This session has ended</h2><p class="muted">Finish the post-session dump to commit it.</p><div class="row"><a class="btn primary" href="#/s/${s.id}/post">Post-session</a></div></div></div>`;
    if (sess.status === 'planned') {
      if (!sess.deck) { sess.deck = E.buildDeck(S, s.id); save(); }
      const d = sess.deck;
      return `<div class="sess" style="--accent:${s.colour}"><div class="sess-top"><a class="btn sm ghost" href="#/s/${s.id}/brief">← Brief</a></div><div></div>
        <div class="stage"><div class="qcard done-panel" style="max-width:640px"><div class="eyebrow">${relDay(sess.date)} · ${E.to12h(sess.time)} · deck pre-generated</div>
          <h2>Ready when ${esc(s.name.split(' ')[0])} is.</h2>
          <p class="muted">${esc(d.planned)} · ${d.warmup.length} warm-up · ${d.main.length} ${d.suppressed ? 'check' : 'main'} · ${d.reserve.length} in reserve</p>
          <p class="dim" style="font-size:12.5px">Every tap from here writes question_log. Hold ~ or ✗ to tag a misconception. Press <kbd>?</kbd> for shortcuts.</p>
          <div class="row"><a class="btn" href="#/s/${s.id}/brief">Back to brief</a><button class="btn primary lg" data-act="begin">Begin session <kbd>↵</kbd></button></div></div></div><div></div></div>`;
    }
    ensureQueue(sess);
    const q = sess.queue;
    const cur = q[sess.cursor];
    const sections = [];
    let lastSec = null;
    q.forEach((c, i) => {
      const secName = c.section === 'warmup' ? 'Warm-up' : c.section === 'main' ? 'Main' : 'Challenge';
      if (secName !== lastSec && !c.inserted) { sections.push(`<span class="sec">${secName}</span>`); lastSec = secName; }
      sections.push(`<button class="pd ${c.outcome || ''} ${i === sess.cursor ? 'cur' : ''} ${c.inserted ? 'ins' : ''}" data-act="goto" data-i="${i}" title="${esc(c.label)} · ${esc((E.question(S, c.qid) || {}).topic || '')}"></button>`);
    });
    const done = !cur;
    const stage = done ? `<div class="qcard done-panel"><div class="eyebrow">deck complete</div><h2>That's the deck.</h2>
        <p class="muted">${S.question_log.filter((r) => r.session_id === sess.id).length} taps logged. ${sess.reserveLeft.length} challenge card${sess.reserveLeft.length === 1 ? '' : 's'} still in reserve.</p>
        <div class="row"><button class="btn violet" data-act="challenge" ${sess.reserveLeft.length ? '' : 'disabled'}>Pull a challenge <kbd>C</kbd></button><button class="btn" data-act="focus-cmd">Ask for a card <kbd>/</kbd></button><button class="btn primary" data-act="end">End session → dump</button></div></div>`
      : qcard(s, sess, cur);
    const elapsed = sess.started_at ? Math.floor((Date.now() - Date.parse(sess.started_at)) / 1000) : 0;
    return `<div class="sess" style="--accent:${s.colour}">
      <div class="sess-top">
        <a class="btn sm ghost" href="#/s/${s.id}/brief" title="Back to brief (session keeps running)">← Brief</a>
        <div class="who"><div class="avatar" style="background:${s.colour}">${initials(s.name)}</div><div style="min-width:0"><b>${esc(s.name.split(' ')[0])}</b><br><span>${esc(sess.planned_topic)}</span></div></div>
        <form class="cmd ${U.cmdBusy ? 'busy' : ''}" data-act="cmd"><span class="ic">⌘</span><input id="cmd" autocomplete="off" placeholder="Ask for a card — “give me a curveball on chain rule”" ${U.cmdBusy ? 'disabled' : ''}/><span class="hint"><kbd>/</kbd> to focus</span></form>
        <span class="timer" id="timer" data-start="${esc(sess.started_at || '')}">${fmtElapsed(elapsed)}</span>
        <button class="btn sm ghost" data-act="log">Log <kbd>L</kbd></button>
        <button class="btn sm" data-act="end">End session</button>
      </div>
      <div class="prog">${sections.join('')}</div>
      <div class="sess-body">
        <div class="stage">${stage}</div>
        <aside class="mods">
          <button class="mod" data-act="mod" data-mod="more" ${done ? 'disabled' : ''}><b>More like this</b><span><kbd>M</kbd> same level</span></button>
          <button class="mod" data-act="mod" data-mod="down" ${done ? 'disabled' : ''}><b>Step down</b><span><kbd>D</kbd> easier</span></button>
          <button class="mod" data-act="mod" data-mod="up" ${done ? 'disabled' : ''}><b>Step up</b><span><kbd>U</kbd> harder</span></button>
          <div class="sep"></div>
          <button class="mod ch" data-act="challenge" ${sess.reserveLeft.length ? '' : 'disabled'}><b>Challenge</b><span><kbd>C</kbd> ${sess.reserveLeft.length} in reserve</span></button>
          <button class="mod" data-act="undo"><b>Undo tap</b><span><kbd>Z</kbd> last outcome</span></button>
        </aside>
      </div>
      <div class="outcomes" id="outcomes">${Object.entries(OUT).map(([k, o]) => `<button class="ob ${k} ${cur && cur.outcome === k ? 'chosen' : ''}" data-outcome="${k}" ${done ? 'disabled' : ''}><span class="g">${o.g}</span>${o.name}<kbd>${o.key}</kbd>${k === 'struggled' || k === 'bombed' ? '<small>hold · right-click · shift+' + o.key + ' → misconception</small>' : ''}</button>`).join('')}${U.pop ? popover(s, sess, cur) : ''}</div>
      ${U.logOpen ? logDrawer(sess) : ''}
    </div>`;
  }
  function fmtElapsed(sec) { const m = Math.floor(sec / 60), s2 = sec % 60; return `${String(m).padStart(2, '0')}:${String(s2).padStart(2, '0')}`; }
  function tickTimer() { const el = $('#timer'); if (!el || !el.dataset.start) return; el.textContent = fmtElapsed(Math.floor((Date.now() - Date.parse(el.dataset.start)) / 1000)); }
  function qcard(s, sess, c) {
    const q = E.question(S, c.qid);
    const secName = c.section === 'warmup' ? 'Warm-up' : c.section === 'main' ? (sess.deck.suppressed ? 'Check set' : 'Main set') : c.section === 'reserve' ? 'Challenge reserve' : 'Inserted';
    const idx = sess.cursor + 1;
    const rec = E.masteryFor(S, s.id, q.topic);
    return `<article class="qcard" data-cid="${c.cid}">
      <div class="qcard-h"><span class="lbl ${c.label.replace(' ', '-')}">${esc(c.label)}</span><span class="eyebrow">${secName}</span><span class="tp">· ${esc(q.topic)}</span>${lvl(q.level)}${ladder(rec.status)}<span class="count">${idx} / ${sess.queue.length}</span></div>
      ${c.why ? `<div class="why">${c.why}</div>` : ''}${c.cmd ? `<div class="why">⌘ “${esc(c.cmd)}”</div>` : ''}
      <div class="qtext">${q.question_latex}</div>
      ${U.reveal ? `<div class="answer"><span class="eyebrow">Worked solution</span>${q.teacher_answer_latex}</div>` : `<button class="reveal" data-act="reveal">Tap to reveal the worked answer <kbd>Space</kbd></button>`}
      <div class="qfoot"><span class="ai-mark">AI draft — tutor to review</span>${q.trap ? `<span class="chip mars">trap: ${esc(D.FAILURE_MODES[q.trap].error_class)}</span>` : ''}${q.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}<span class="src" style="margin-left:auto">${esc(q.id)} · ← → to move</span></div>
    </article>`;
  }
  function popover(s, sess, c) {
    if (!c) return '';
    const q = E.question(S, c.qid);
    const chips = E.chipsFor(S, s.id, q.topic);
    const btns = { struggled: 'calc(25% + 60px)', bombed: 'calc(55% + 10px)' };
    return `<div class="pop" style="left:${btns[U.pop.outcome] || '18px'}" data-stop>
      <h5><span class="o ${U.pop.outcome}">${OUT[U.pop.outcome].g}</span> ${OUT[U.pop.outcome].name} — what went wrong?</h5>
      <div class="chips">${chips.map((ch, i) => `<button class="mc" data-act="chip" data-fm="${esc(ch.failure_mode || 'label:' + ch.label)}">${i < 9 ? `<kbd>${i + 1}</kbd>` : ''}<span>${esc(ch.label)}</span><span class="src ${ch.from === 'vault' ? 'v' : ''}">${ch.from === 'vault' ? 'vault ×' + ch.hits : ch.from === 'vault-other' ? 'vault · other topic' : 'common'}</span></button>`).join('')}</div>
      <form class="new" data-act="newtag"><input id="newtag" placeholder="New tag (paraphrase, not verbatim)…" autocomplete="off"/><button class="btn sm">Tag</button></form>
      <div style="display:flex;gap:6px;margin-top:8px"><button class="btn sm ghost" data-act="chip" data-fm="">Log without a tag <kbd>↵</kbd></button><button class="btn sm ghost" data-act="pop-close" style="margin-left:auto">Cancel <kbd>Esc</kbd></button></div>
    </div>`;
  }
  function logDrawer(sess) {
    const rows = S.question_log.filter((r) => r.session_id === sess.id).slice().reverse();
    return `<aside class="log-drawer"><header><h3>question_log</h3><span class="chip">${rows.length} rows</span><button class="btn sm ghost" data-act="log" style="margin-left:auto">Close</button></header>
      <div class="log-list">${rows.map((r) => logRow(r)).join('') || '<div class="dim" style="padding:10px 0">No taps yet. Each outcome tap writes one row.</div>'}</div></aside>`;
  }
  function logRow(r) {
    const q = E.question(S, r.question_id);
    const txt = q ? snippet(q.question_latex, 70) : r.source === 'observed' ? 'Observed work (tutor assertion)' : r.question_id;
    return `<div class="lrow"><span class="o ${r.outcome}">${OUT[r.outcome].g}</span><div><div>${esc(txt)}</div><div class="sub">${esc(r.topic)}${r.modifier ? ' · ' + esc(r.modifier) : ''}${r.source === 'observed' ? ' · observed' : ''}</div>${r.misconception ? `<div style="margin-top:3px"><span class="chip mars" style="white-space:normal;height:auto;padding:2px 8px">${esc(r.misconception.label)}</span></div>` : ''}</div><span class="sub">${esc(r.id.slice(-5))}</span></div>`;
  }

  function sessCtx() {
    const r = route();
    if (r.view !== 'session') return null;
    const s = student(r.sid);
    const sess = currentSession(s.id);
    if (!sess || !sess.queue) return null;
    return { s, sess, cur: sess.queue[sess.cursor] };
  }
  function recordOutcome(outcome, misconception) {
    const x = sessCtx();
    if (!x || !x.cur) return;
    const { sess, cur } = x;
    if (cur.qlog_id) { // re-tap replaces the previous row for this card
      const i = S.question_log.findIndex((r) => r.id === cur.qlog_id);
      if (i >= 0) S.question_log.splice(i, 1);
    }
    const q = E.question(S, cur.qid);
    const row = E.logOutcome(S, sess.id, q, outcome, misconception || null, { modifier: cur.inserted || null, card_id: cur.cid });
    cur.outcome = outcome;
    cur.qlog_id = row.id;
    flash({ nailed: 'rgba(23,195,160,.5)', struggled: 'rgba(255,197,61,.45)', bombed: 'rgba(240,100,60,.5)', skipped: 'rgba(120,130,160,.3)' }[outcome]);
    U.pop = null;
    U.reveal = false;
    sess.cursor = Math.min(sess.cursor + 1, sess.queue.length);
    save();
    render();
    if (misconception) toast(`Logged ${OUT[outcome].g} with tag: ${esc(plainTex(misconception.label))}`);
  }
  function insertCard(qq, label, extra) {
    const x = sessCtx();
    if (!x) return;
    const { sess } = x;
    const at = Math.min(sess.cursor + 1, sess.queue.length);
    const c = Object.assign({ cid: 'card_' + Math.random().toString(36).slice(2, 8), qid: qq.id, section: 'inserted', label, outcome: null, qlog_id: null }, extra || {});
    sess.reserveLeft = sess.reserveLeft.filter((r) => r.qid !== qq.id); // a variant pulled from the reserve leaves the reserve
    sess.queue.splice(sess.cursor < sess.queue.length ? at : sess.queue.length, 0, c);
    sess.cursor = sess.cursor < sess.queue.length - 1 ? at : sess.queue.length - 1;
    U.reveal = false;
    save();
    render();
  }
  function doModifier(mod) {
    const x = sessCtx();
    if (!x || !x.cur) return;
    const base = E.question(S, x.cur.qid);
    const v = E.modify(S, x.s.id, base, mod, x.sess.queue.map((c) => c.qid));
    if (!v) { toast('No variant left in the sample bank for this topic — production generates one here.'); return; }
    const label = { more: 'More', down: 'Step-down', up: 'Step-up' }[mod];
    insertCard(v, label, { inserted: mod, why: `${label.replace('-', ' ')} from ${base.id}` });
  }
  function pullChallenge() {
    const x = sessCtx();
    if (!x || !x.sess.reserveLeft.length) return;
    const c = x.sess.reserveLeft.shift();
    insertCard(E.question(S, c.qid), 'Challenge', { inserted: 'challenge', why: c.why || 'from challenge reserve', section: 'reserve' });
  }
  function runCommand(text) {
    const x = sessCtx();
    if (!x || !text.trim()) return;
    U.cmdBusy = true;
    render();
    setTimeout(() => {
      U.cmdBusy = false;
      const out = E.commandBar(S, x.s.id, text, x.sess.queue.map((c) => c.qid));
      if (!out.question) { render(); toast(esc(out.note)); return; }
      insertCard(out.question, 'Command', { inserted: 'command', cmd: text, why: out.note });
    }, 650);
  }
  function endSession() {
    const x = sessCtx();
    if (!x) return;
    x.sess.status = 'ended';
    x.sess.ended_at = new Date().toISOString();
    save();
    location.hash = `#/s/${x.s.id}/post`;
  }

  // ------------------------------------------------------------ post-session
  function viewPost(s) {
    const sess = E.nextSession(S, s.id);
    const last = E.lastCommitted(S, s.id);
    if (!sess || sess.status === 'planned') {
      const justDone = last && last.applied;
      return `<div class="panel"><div class="panel-b" style="padding:28px">${justDone ? committedPanel(s, last) : `<h3 style="font-family:var(--f-display);margin:0 0 6px">No session to wrap up yet</h3><p class="muted">Run a session first — every outcome tap becomes evidence for the review.</p><a class="btn primary" href="#/s/${s.id}/brief">Go to brief</a>`}</div></div>`;
    }
    const log = S.question_log.filter((r) => r.session_id === sess.id);
    const k = (o) => log.filter((r) => r.outcome === o).length;
    const phase = sess.proposals ? 'review' : 'dump';
    const steps = `<div class="steps"><span class="step ${phase === 'dump' ? 'on' : 'done'}"><i>1</i>Brain-dump</span><span class="step-line"></span><span class="step ${phase === 'review' ? 'on' : ''}"><i>2</i>Review deltas</span><span class="step-line"></span><span class="step"><i>3</i>Commit + parent report</span></div>`;
    const receipt = `<section class="panel receipt"><div class="panel-h"><h3>Session receipt</h3><span class="eyebrow">${fmt(sess.date)} · ${sess.status.replace('_', ' ')}</span></div>
      <div class="panel-b"><div class="kpis">${['nailed', 'struggled', 'bombed', 'skipped'].map((o) => `<div class="kpi"><b class="o ${o}">${k(o)}</b><span>${OUT[o].name}</span></div>`).join('')}</div>
      ${sess.status === 'in_progress' ? `<div class="banner" style="margin:0 0 10px">Session still running.<button class="btn sm" data-act="end-from-post">End it now</button></div>` : ''}
      <div class="log-list" style="padding:0;max-height:520px">${log.slice().reverse().map(logRow).join('') || '<div class="dim">No taps logged — the review will have no evidence, so nothing can change status.</div>'}</div></div></section>`;
    let right;
    if (U.extracting === sess.id) right = `<section class="panel"><div class="extracting"><div class="eyebrow" id="xpass">Flash-Lite pass 1/2 · pulling claims from your dump…</div><div class="bar"><i></i></div><div class="dim" style="font-size:12px">Simulated — no API call. Pass 2 joins every claim to question_log evidence.</div></div></section>`;
    else if (phase === 'dump') right = `<section class="panel"><div class="panel-h"><h3>Brain-dump</h3><span class="eyebrow">one box · type it how it comes out</span></div>
        <div class="panel-b"><textarea class="dump" id="dump" placeholder="e.g. chain rule clicked after the 2nd one, still slips the sign on (5-x)… mum wants an update… next week tangents">${esc(sess.dumpDraft || '')}</textarea>
        <div style="display:flex;gap:8px;margin-top:10px;align-items:center"><button class="btn ghost" data-act="sample-dump">Use sample dump</button><span class="dim" style="font-size:12px">Names you type are pseudonymised before extraction when R2 is on.</span>
        <button class="btn primary" data-act="extract" style="margin-left:auto">Extract deltas →</button></div></div></section>`;
    else right = reviewUI(s, sess);
    return `${steps}<div class="post">${receipt}<div>${right}</div></div>`;
  }

  function evChips(ids) {
    if (!ids.length) return '<span class="none">evidence: blank</span>';
    return ids.map((id) => { const r = S.question_log.find((x) => x.id === id); return r ? `<span class="e"><span class="o ${r.outcome}">${OUT[r.outcome].g}</span>${esc(r.source === 'observed' ? 'observed' : r.question_id)}</span>` : ''; }).join('');
  }
  const seg = (pid, dec, opts) => `<div class="seg" data-pid="${pid}">${(opts || ['accept', 'reject']).map((d) => `<button class="${d} ${dec === d ? 'on' : ''}" data-act="decide" data-d="${d}">${d === 'accept' ? 'Accept' : d === 'reject' ? 'Reject' : 'Hold'}</button>`).join('')}</div>`;

  function reviewUI(s, sess) {
    const p = sess.proposals;
    const backed = p.mastery.filter((m) => m.evidence.length);
    const blank = p.mastery.filter((m) => !m.evidence.length);
    const statusOpts = (m) => M.STATUSES.map((st) => `<option value="${st}" ${m.to === st ? 'selected' : ''}>${ST_LABEL[st]}${st === m.proposed_to ? ' (computed)' : ''}</option>`).join('');
    const mRow = (m) => `<div class="prop ${m.decision === 'reject' ? 'rejected' : ''}">
      <div><div class="ttl">${esc(m.topic)} ${pill(m.from)}<span class="arrow">→</span><select class="sel" style="height:26px;font-size:12px" data-act="override" data-pid="${m.pid}">${statusOpts(m)}</select>${m.to !== m.proposed_to ? '<span class="chip violet">tutor override</span>' : ''}${m.reinforce ? '<span class="chip mars">reinforce next session</span>' : ''}${m.source === 'observed' ? '<span class="chip cyan">observed work</span>' : ''}</div>
        <div class="events">${m.events.map((e) => `<span class="${e.kind}">${esc(e.kind)}${e.kind === 'streak' ? '' : ''}: ${esc(e.from)}→${esc(e.to)}</span>`).join('')}</div>
        ${m.quote ? `<div class="quote">“${esc(m.quote)}”</div>` : ''}
        <div class="ev">${evChips(m.evidence)}</div></div>
      ${seg(m.pid, m.decision)}</div>`;
    const bRow = (m) => `<div class="prop blank ${m.decision === 'reject' ? 'rejected' : ''}">
      <div><div class="ttl">${esc(m.topic)} ${pill(m.from)}<span class="arrow">→</span>${pill(null)}<span class="chip">dump ${esc(m.claim || '')}</span></div>
        <div class="quote">“${esc(m.quote)}”</div>
        <div class="note">⊘ ${esc(m.note)}</div>
        <div style="display:flex;gap:6px;margin-top:8px;align-items:center;flex-wrap:wrap"><span class="dim" style="font-size:12px">Log observed work:</span>${['nailed', 'struggled', 'bombed'].map((o) => `<button class="btn sm" data-act="observe" data-pid="${m.pid}" data-o="${o}"><span class="o ${o}">${OUT[o].g}</span> ${OUT[o].name}</button>`).join('')}</div></div>
      ${seg(m.pid, m.decision, ['pending', 'reject'])}</div>`;
    const vRow = (v) => {
      const cands = S.question_log.filter((r) => r.session_id === sess.id && r.topic === v.topic);
      return `<div class="prop ${v.evidence.length ? '' : 'blank'} ${v.decision === 'reject' ? 'rejected' : ''}">
      <div><div class="ttl">${esc(v.label)}<span class="chip ${v.action === 'new' ? 'violet' : 'mars'}">${v.action === 'new' ? 'new entry' : 'hit on existing'}</span><span class="chip">${esc(v.error_class)}</span></div>
        <div class="sub">${esc(v.topic)} · source: ${v.source === 'chip' ? 'misconception chip' : 'dump'}</div>
        ${v.quote ? `<div class="quote">“${esc(v.quote)}”</div><div class="sub">${S.settings.r3_vault_policy === 'verbatim' ? 'R3 = verbatim: this quote will be stored with the entry.' : 'R3 = paraphrase-only: the quote is discarded; only the failure-mode label is stored.'}</div>` : ''}
        ${v.note ? `<div class="note">${v.evidence.length ? '↳' : '⊘'} ${esc(v.note)}</div>` : ''}
        <div class="ev">${evChips(v.evidence)}${!v.evidence.length && cands.length ? `<select class="sel" style="height:24px;font-size:11px" data-act="attach" data-pid="${v.pid}"><option value="">attach a tap from this session…</option>${cands.map((r) => `<option value="${r.id}">${OUT[r.outcome].g} ${esc(r.question_id)}</option>`).join('')}</select>` : ''}${!v.evidence.length ? `<button class="btn sm" data-act="observe-vault" data-pid="${v.pid}" data-o="struggled">Log observed ~</button><button class="btn sm" data-act="observe-vault" data-pid="${v.pid}" data-o="bombed">Log observed ✗</button>` : ''}</div></div>
      ${seg(v.pid, v.decision, v.evidence.length ? ['accept', 'reject'] : ['pending', 'reject'])}</div>`;
    };
    const epTypes = ['breakthrough', 'struggle', 'personal', 'affect', 'logistics', 'goal'];
    const eRow = (e) => `<div class="prop ${e.decision === 'reject' ? 'rejected' : ''}"><div style="display:grid;grid-template-columns:130px 1fr;gap:8px"><select class="sel" style="height:32px;font-size:12px" data-act="ep-type" data-pid="${e.pid}">${epTypes.map((t) => `<option ${t === e.type ? 'selected' : ''}>${t}</option>`).join('')}</select><input type="text" value="${esc(e.text)}" data-act="ep-text" data-pid="${e.pid}"/></div>${seg(e.pid, e.decision)}</div>`;
    const sum = p.summary;
    const over = sum.text.length > D.PROFILE_MAX_CHARS;
    const topicOpts = course(s).topics.map((t) => `<option ${t === p.plan.planned_topic ? 'selected' : ''}>${esc(t)}</option>`).join('');
    const nAccept = [...p.mastery, ...p.vault, ...p.episodes].filter((x) => x.decision === 'accept' && (x.kind !== 'mastery' || x.evidence.length) && (x.kind !== 'vault' || x.evidence.length)).length + (sum.decision === 'accept' ? 1 : 0) + (p.plan.decision === 'accept' ? 1 : 0);
    const nBlank = blank.filter((m) => m.decision !== 'reject').length + p.vault.filter((v) => !v.evidence.length && v.decision !== 'reject').length;
    const outbound = p.outbound_preview ? `<details class="panel prop-sec"><summary class="panel-h" style="cursor:pointer;list-style:none"><h3>What would leave the app</h3><span class="chip ${S.settings.r2_pseudonymise ? 'cyan' : 'mars'}">R2 ${S.settings.r2_pseudonymise ? 'on · pseudonymised' : 'off · real names'}</span><span class="eyebrow">tap to view</span></summary><div class="panel-b"><pre class="ctx">${esc(p.outbound_preview).replace(/⟦([^⟧]+)⟧/g, '<span class="slug">⟦$1⟧</span>')}</pre><div class="dim" style="font-size:11.5px;margin-top:6px">Simulated: nothing is actually sent. In production this is the dump text in the Flash-Lite request.</div></div></details>` : '';
    return `${outbound}
      <section class="panel prop-sec"><div class="panel-h"><h3>Mastery transitions</h3><span class="chip aurora">backed by taps</span><span class="eyebrow">${backed.length}</span></div>
        ${backed.map(mRow).join('') || '<div class="panel-b dim">No taps this session, so no status can change.</div>'}</section>
      ${blank.length ? `<section class="panel prop-sec"><div class="panel-h"><h3>Unverified claims</h3><span class="chip">left blank</span><span class="eyebrow">explicit-assertion rule</span></div>${blank.map(bRow).join('')}</section>` : ''}
      <section class="panel prop-sec"><div class="panel-h"><h3>Mistake Vault</h3><span class="eyebrow">${p.vault.length} proposed · R3: ${S.settings.r3_vault_policy}</span></div>${p.vault.map(vRow).join('') || '<div class="panel-b dim">No misconceptions tagged or mentioned.</div>'}</section>
      <section class="panel prop-sec"><div class="panel-h"><h3>Rolling profile update</h3><span class="eyebrow">Tier 1 · ${sum.text.length}/${D.PROFILE_MAX_CHARS} chars</span></div>
        <div class="prop ${sum.decision === 'reject' ? 'rejected' : ''}"><div><textarea data-act="sum-text">${esc(sum.text)}</textarea><div class="meter ${over ? 'over' : ''}"><i style="width:${Math.min(100, (sum.text.length / D.PROFILE_MAX_CHARS) * 100)}%"></i></div>${over ? '<div class="note" style="color:#FF9A7A">Over budget — will be cut to the limit on commit. Trim the oldest lines.</div>' : ''}</div>${seg(sum.pid, sum.decision)}</div></section>
      <section class="panel prop-sec"><div class="panel-h"><h3>Episodic memories</h3><span class="eyebrow">Tier 2 · ${p.episodes.length}</span></div>${p.episodes.map(eRow).join('') || '<div class="panel-b dim">Nothing personal or notable picked up.</div>'}</section>
      <section class="panel prop-sec"><div class="panel-h"><h3>Next session</h3><span class="eyebrow">${fmt(M.addDays(sess.date, 7))} · ${E.to12h(sess.time)}</span></div>
        <div class="prop"><div><select class="sel" data-act="plan-topic">${topicOpts}</select>${p.plan.quote ? `<div class="quote">“${esc(p.plan.quote)}”</div>` : ''}</div>${seg(p.plan.pid, p.plan.decision)}</div></section>
      <div class="commitbar"><span class="sum"><b>${nAccept}</b> to write · <b>${nBlank}</b> blank (won't be written) · nothing commits without evidence</span>
        <button class="btn ghost" data-act="redo-dump">← Edit dump</button><button class="btn primary" data-act="commit">Commit to ${esc(s.name.split(' ')[0])}'s record</button></div>`;
  }

  function committedPanel(s, sess) {
    const a = sess.applied;
    return `<div class="eyebrow">committed ${fmt(sess.date)}</div><h2 style="font-family:var(--f-display);font-size:28px;letter-spacing:-.02em;margin:6px 0 12px">Saved to ${esc(s.name.split(' ')[0])}'s record.</h2>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px">
        <div class="kpi"><b>${a.mastery.filter((m) => m.from !== m.to).length}</b><span>status moves</span></div><div class="kpi"><b>${a.vault.length}</b><span>vault writes</span></div>
        <div class="kpi"><b>${a.episodes.length}</b><span>memories</span></div><div class="kpi"><b>${a.refused.length}</b><span>refused · no evidence</span></div></div>
      ${a.mastery.map((m) => `<div class="delta-row"><span class="tp">${esc(m.topic)}</span>${pill(m.from)}<span class="arrow">→</span>${pill(m.to)}${m.tutor_override ? '<span class="chip violet">override</span>' : ''}<span class="mono dim" style="font-size:11px">${m.evidence.length} ev</span></div>`).join('')}
      <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap"><a class="btn primary" href="#/s/${s.id}/report/${sess.id}">Generate parent report →</a><a class="btn" href="#/s/${s.id}/map">See the map</a><a class="btn" href="#/s/${s.id}/brief">Next brief (${a.plan ? fmt(a.plan.date) : '—'})</a><a class="btn ghost" href="#/">Roster</a></div>`;
  }
  function findProp(p, pid) {
    return [...p.mastery, ...p.vault, ...p.episodes, p.summary, p.plan].find((x) => x.pid === pid);
  }
  function postSess() { const r = route(); return E.nextSession(S, r.sid); }

  // ------------------------------------------------------------ map
  function viewMap(s) {
    const rows = E.masteryRows(S, s.id);
    const now = (E.nextSession(S, s.id) || {}).date || S.today;
    const vault = E.vaultFor(S, s.id);
    const counts = Object.fromEntries(M.STATUSES.map((k) => [k, 0]));
    course(s).topics.forEach((t) => counts[E.masteryFor(S, s.id, t).status]++);
    let n = 0;
    const strands = course(s).strands.map(([name, topics]) => `<div class="strand"><h4>${esc(name)}</h4><div class="tiles">${topics.map((t) => {
      const rec = E.masteryFor(S, s.id, t);
      const info = M.retrievalInfo(rec, now);
      const v = vault.filter((x) => x.topic === t).length;
      return `<button class="tile ${rec.status} ${U.mapTopic === t ? 'sel' : ''}" data-act="tile" data-topic="${esc(t)}" style="animation-delay:${n++ * 18}ms">
        <span class="flag">${info.due ? `<i class="due">${info.reinforce ? 'reinforce' : 'due +' + info.overdue_days + 'd'}</i>` : ''}${v ? `<i class="v">⚑${v}</i>` : ''}</span>
        <span class="nm">${esc(t)}</span><span class="ft">${ladder(rec.status)} ${ST_LABEL[rec.status].toLowerCase()}${rec.last_seen ? ' · ' + fmt(rec.last_seen) : ''}</span></button>`;
    }).join('')}</div></div>`).join('');
    const sw = { unseen: 'var(--st-unseen)', introduced: 'var(--st-introduced)', shaky: 'var(--st-shaky)', solid: 'var(--st-solid)', mastered: 'var(--st-mastered)' };
    const legend = M.STATUSES.map((k) => `<span><span class="sw" style="background:${sw[k]}"></span>${ST_LABEL[k]} <b>${counts[k]}</b></span>`).join('');
    return `<div class="map-legend">${legend}<span class="dim" style="margin-left:auto">grey unseen · red introduced · amber shaky · green solid · teal ✦ mastered · as at ${fmt(now)}</span></div>
      <div class="map-wrap"><div>${strands}</div><aside class="drawer">${mapDrawer(s, now)}</aside></div>`;
  }
  function mapDrawer(s, now) {
    const t = U.mapTopic;
    if (!t) return `<div class="panel"><div class="panel-b"><div class="eyebrow">topic detail</div><p class="muted" style="margin:8px 0 0">Tap a tile to see its record, the taps behind it and any vault entries. Dot-point drill-down is Phase 2.</p></div></div>`;
    const rec = E.masteryFor(S, s.id, t);
    const info = M.retrievalInfo(rec, now);
    const log = S.question_log.filter((r) => r.student_id === s.id && r.topic === t).slice().reverse();
    const vault = E.vaultFor(S, s.id).filter((v) => v.topic === t);
    const next = E.nextSession(S, s.id);
    const bankN = E.bankFor(S, s.id).filter((q) => q.topic === t).length;
    return `<div class="panel"><div class="panel-h"><h3>${esc(t)}</h3></div><div class="panel-b">
      <dl class="kv"><dt>Status</dt><dd>${pill(rec.status)} ${ladder(rec.status)}</dd><dt>Streak</dt><dd class="mono">${rec.streak}/${M.RULES.PROMOTE_STREAK}${rec.streak_sessions && rec.streak_sessions.length ? ` · ${rec.streak_sessions.length} session${rec.streak_sessions.length > 1 ? 's' : ''}` : ''}</dd>
      <dt>Last seen</dt><dd>${fmt(rec.last_seen)}</dd><dt>Last ✓</dt><dd>${fmt(rec.last_succeeded)}</dd>
      <dt>Retrieval</dt><dd>${info.due ? `<span class="chip cyan">due${info.overdue_days ? ' +' + info.overdue_days + 'd' : ''}</span>` : info.due_on ? 'next due ' + fmt(info.due_on) : rec.status === 'introduced' ? 'in new teaching' : '—'}${rec.reinforce_next_session ? ' <span class="chip mars">reinforce</span>' : ''}</dd>
      <dt>Generation</dt><dd>${M.generationRole(rec, now).replace('-', ' ')}${rec.status === 'mastered' ? ' <span class="dim">(suppressed from new teaching)</span>' : ''}</dd><dt>Bank</dt><dd>${bankN} sample question${bankN === 1 ? '' : 's'}</dd></dl>
      ${vault.length ? `<div class="eyebrow" style="margin:14px 0 4px">Vault</div>${vault.map((v) => `<div class="fric"><div class="lb">${esc(v.label)}</div><span class="hits">×${v.hits}</span></div>`).join('')}` : ''}
      <div class="eyebrow" style="margin:14px 0 4px">question_log · ${log.length}</div><div class="log-list" style="padding:0;max-height:260px">${log.map(logRow).join('') || '<div class="dim">No taps yet.</div>'}</div>
      ${next && next.status === 'planned' ? `<button class="btn sm" data-act="plan-from-map" data-topic="${esc(t)}" style="margin-top:12px">Plan ${fmt(next.date)} session on this topic</button>` : ''}
    </div></div>`;
  }

  // ------------------------------------------------------------ memory
  function viewMemory(s) {
    const p = S.profiles[s.id];
    const len = p.summary.length;
    const ctx = E.studentContext(S, s.id, U.pseudo && S.settings.r2_pseudonymise);
    const ctxHtml = esc(ctx).replace(/⟦([^⟧]+)⟧/g, '<span class="slug">⟦$1⟧</span>');
    const types = ['all', 'breakthrough', 'struggle', 'personal', 'affect', 'logistics', 'goal'];
    let eps = E.recall(S, s.id, U.memQ);
    if (U.memType !== 'all') eps = eps.filter((x) => x.e.type === U.memType);
    return `<div class="mem">
      <section class="panel"><div class="panel-h"><h3>Tier 1 · rolling profile</h3><span class="saved ${U.savedAt && Date.now() - U.savedAt < 3000 ? 'on' : ''}" id="saved">${U.savedAt ? 'saved' : 'auto-saves 2s after you stop typing'}</span></div>
        <div class="panel-b">
          <div class="field"><label>Running summary <span style="margin-left:auto" id="sumcount">${len}/${D.PROFILE_MAX_CHARS}</span></label><textarea class="big" data-act="prof" data-k="summary" maxlength="${D.PROFILE_MAX_CHARS}">${esc(p.summary)}</textarea><div class="meter" id="summeter"><i style="width:${Math.min(100, (len / D.PROFILE_MAX_CHARS) * 100)}%"></i></div></div>
          ${Object.entries(p.fields).map(([k, v]) => `<div class="field"><label>${esc(k)}</label><input data-act="prof" data-k="${esc(k)}" value="${esc(v)}"/></div>`).join('')}
          <div class="field" style="margin-top:16px"><label>Injected into every prompt as <code style="color:var(--cyan)">{student_context}</code>
            <span style="margin-left:auto;display:flex;gap:6px;align-items:center;text-transform:none;letter-spacing:0">R2 pseudonymised view <button class="switch ${U.pseudo && S.settings.r2_pseudonymise ? 'on' : ''}" data-act="pseudo" ${S.settings.r2_pseudonymise ? '' : 'disabled title="R2 is off in Rulings"'}></button></span></label>
            <pre class="ctx">${ctxHtml}</pre><div class="dim" style="font-size:11.5px;margin-top:6px">${S.settings.r2_pseudonymise ? 'Names are swapped for slugs before any external API call and rehydrated for display.' : 'R2 is off: real names would leave the app in prompts.'}</div></div>
        </div></section>
      <section class="panel"><div class="panel-h"><h3>Tier 2 · episodic timeline</h3><span class="eyebrow">store: ${S.settings.r4_memory_store === 'memory_chunks' ? 'memory_chunks (sibling table)' : 'vector_chunks + type tag'}</span></div>
        <div class="panel-b">
          <input class="search" data-act="memq" placeholder="Recall… e.g. “what stresses her out” or “sign errors” (simulated semantic search)" value="${esc(U.memQ)}"/>
          <div class="filters">${types.map((t) => `<button class="${U.memType === t ? 'on' : ''}" data-act="memtype" data-t="${t}">${t}</button>`).join('')}</div>
          <div class="tl">${eps.map(({ e, score }) => `<div class="ep ${e.type}"><div class="hd"><span>${fmt(e.date)}</span><span class="chip" style="height:18px">${esc(e.type)}</span>${score != null ? `<span class="score">${Math.round(score * 100)}% match</span>` : ''}<span>${esc(e.source)}</span><button class="x" data-act="ep-del" data-id="${e.id}" title="Forget this">✕</button></div><div class="tx">${esc(e.text)}</div></div>`).join('') || '<div class="dim" style="padding:8px 0">Nothing matches.</div>'}</div>
          <form data-act="ep-add" style="display:flex;gap:6px;margin-top:10px"><input class="search" id="epnew" placeholder="Add a memory by hand…"/><button class="btn">Add</button></form>
        </div></section></div>`;
  }

  // ------------------------------------------------------------ report
  function md(src) {
    const inline = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>');
    const out = [];
    let list = false;
    for (const line of src.split('\n')) {
      if (/^- /.test(line)) { if (!list) { out.push('<ul>'); list = true; } out.push(`<li>${inline(line.slice(2))}</li>`); continue; }
      if (list) { out.push('</ul>'); list = false; }
      if (/^# /.test(line)) out.push(`<h1>${inline(line.slice(2))}</h1>`);
      else if (/^## /.test(line)) out.push(`<h2>${inline(line.slice(3))}</h2>`);
      else if (/^> /.test(line)) out.push(`<blockquote>${inline(line.slice(2))}</blockquote>`);
      else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
    }
    if (list) out.push('</ul>');
    return out.join('');
  }
  function viewReport(s, arg) {
    const committed = E.sessionsFor(S, s.id).filter((x) => x.status === 'committed').reverse();
    if (!committed.length) return '<div class="panel"><div class="panel-b">No committed sessions yet.</div></div>';
    const sess = (arg && committed.find((x) => x.id === arg)) || committed[0];
    const text = sess.report_draft || E.parentReport(S, sess.id);
    const list = committed.map((x) => `<a class="item ${x.id === sess.id ? 'on' : ''}" href="#/s/${s.id}/report/${x.id}"><span class="mono" style="font-size:11.5px">${fmt(x.date)}</span><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.planned_topic)}</span>${x.applied ? '<span class="chip cyan" style="height:18px">new</span>' : ''}</a>`).join('');
    return `<div class="report-wrap">
      <aside class="stack"><section class="panel"><div class="panel-h"><h3>Committed sessions</h3></div><div class="panel-b sesslist">${list}</div></section>
        <section class="panel"><div class="panel-b" style="font-size:12.5px;color:var(--tx2)"><div class="eyebrow" style="margin-bottom:6px">How this is built</div>Only committed rows feed it: the session's question_log, approved status moves, vault entries touched that day and the next planned session. No raw dump text, no internal labels. To <b>${esc(s.parent.name)}</b> &lt;${esc(s.parent.email)}&gt; — sending is manual in V1.</div></section></aside>
      <div>
        <div style="display:flex;gap:8px;margin-bottom:12px;align-items:center"><span class="ai-mark">AI draft — tutor to review</span>${sess.report_draft ? '<span class="chip violet">edited by you</span>' : ''}<span style="flex:1"></span>
          <button class="btn sm" data-act="report-edit">${U.reportEdit ? 'Done editing' : 'Edit draft'}</button>${sess.report_draft ? '<button class="btn sm ghost" data-act="report-reset">Regenerate</button>' : ''}<button class="btn sm primary" data-act="report-copy">Copy as Markdown</button></div>
        <div class="paper"><span class="stamp">AI draft · review</span>${U.reportEdit ? `<textarea data-act="report-text" data-sess="${sess.id}">${esc(text)}</textarea>` : md(text)}</div>
      </div></div>`;
  }

  // ------------------------------------------------------------ overlays: settings + help
  function renderOverlay() {
    const o = $('#overlay');
    let html = '';
    if (U.settings) {
      const st = S.settings;
      html += `<div class="sheet" data-stop><h4>Open rulings (prototype defaults)</h4><div class="dim" style="font-size:12px">Toggle to feel each option. Darra rules; these are proposals.</div>
        <div class="opt"><div class="row"><b>R2 · Pseudonymisation</b><button class="switch ${st.r2_pseudonymise ? 'on' : ''}" data-act="set-r2" style="margin-left:auto"></button></div><p>Real names → slugs before any external call, rehydrated for display. Proposed: <b>on in V1</b>.</p></div>
        <div class="opt"><div class="row"><b>R3 · Vault verbatim</b><select class="sel" data-act="set-r3" style="margin-left:auto;height:28px;font-size:12px"><option value="paraphrase" ${st.r3_vault_policy === 'paraphrase' ? 'selected' : ''}>paraphrase only</option><option value="verbatim" ${st.r3_vault_policy === 'verbatim' ? 'selected' : ''}>store verbatim</option></select></div><p>Proposed: <b>paraphrase only</b> — store the failure-mode label, discard the quote.</p></div>
        <div class="opt"><div class="row"><b>R4 · Episodic store</b><select class="sel" data-act="set-r4" style="margin-left:auto;height:28px;font-size:12px"><option value="memory_chunks" ${st.r4_memory_store === 'memory_chunks' ? 'selected' : ''}>memory_chunks (sibling)</option><option value="vector_chunks" ${st.r4_memory_store === 'vector_chunks' ? 'selected' : ''}>vector_chunks + type tag</option></select></div><p>Display-only here. Proposed: <b>sibling memory_chunks table</b> — keeps the locked corpus pure.</p></div>
        <div class="opt"><div class="row"><a class="btn sm" href="tests.html" target="_blank">Run state-machine tests</a><button class="btn sm ghost" data-act="reset" style="margin-left:auto">Reset demo data</button></div></div></div>`;
    }
    if (U.help) {
      html += `<div class="help" data-act="help"><div class="box" data-stop><h4 style="margin:0;font-family:var(--f-display);font-size:18px">Session shortcuts</h4><div class="grid">
        <kbd>1</kbd><span>✓ Nailed</span><kbd>2</kbd><span>~ Struggled</span><kbd>3</kbd><span>✗ Bombed</span><kbd>4</kbd><span>Skip</span>
        <kbd>⇧2 / ⇧3</kbd><span>Outcome + misconception chips (or hold / right-click the button)</span><kbd>Space</kbd><span>Reveal worked answer</span>
        <kbd>← →</kbd><span>Previous / next card</span><kbd>M D U</kbd><span>More like this · Step down · Step up</span><kbd>C</kbd><span>Pull a challenge card</span>
        <kbd>/</kbd><span>Command bar</span><kbd>Z</kbd><span>Undo last tap</span><kbd>L</kbd><span>question_log drawer</span><kbd>Esc</kbd><span>Close popovers</span></div>
        <button class="btn sm" data-act="help" style="margin-top:14px">Close</button></div></div>`;
    }
    o.innerHTML = html;
  }

  // ------------------------------------------------------------ events
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-act]');
    if (U.settings && !ev.target.closest('[data-stop]') && !(t && t.dataset.act === 'settings')) { U.settings = false; renderOverlay(); }
    if (!t) return;
    const stop = ev.target.closest('[data-stop]');
    if (stop && !stop.contains(t)) return; // clicks inside a sheet/box never hit the backdrop's action
    const act = t.dataset.act;
    const r = route();
    const s = r.sid ? student(r.sid) : null;
    switch (act) {
      case 'settings': U.settings = !U.settings; renderOverlay(); break;
      case 'help': U.help = !U.help; renderOverlay(); break;
      case 'reset': if (confirm('Reset all demo data? Local changes will be lost.')) resetDemo(); break;
      case 'set-r2': S.settings.r2_pseudonymise = !S.settings.r2_pseudonymise; save(); renderOverlay(); render(); break;
      case 'toggle-mini': U.open[t.dataset.cid] = !U.open[t.dataset.cid]; render(); break;
      case 'start': break; // plain link
      case 'reveal': U.reveal = true; render(); break;
      case 'begin': { const sess = E.startSession(S, s.id); ensureQueue(sess); save(); render(); break; }
      case 'goto': { const x = sessCtx(); if (x) { x.sess.cursor = +t.dataset.i; U.reveal = false; save(); render(); } break; }
      case 'mod': doModifier(t.dataset.mod); break;
      case 'challenge': pullChallenge(); break;
      case 'undo': undo(); break;
      case 'log': U.logOpen = !U.logOpen; render(); break;
      case 'end': if (confirm('End the session and go to the brain-dump?')) endSession(); break;
      case 'end-from-post': { const sess = postSess(); sess.status = 'ended'; save(); render(); break; }
      case 'focus-cmd': $('#cmd') && $('#cmd').focus(); break;
      case 'chip': {
        const fm = t.dataset.fm;
        if (fm.startsWith('label:')) recordOutcome(U.pop.outcome, { failure_mode: null, label: fm.slice(6) });
        else recordOutcome(U.pop.outcome, fm ? { failure_mode: fm, label: (D.FAILURE_MODES[fm] || {}).label || fm } : null);
        break;
      }
      case 'pop-close': U.pop = null; render(); break;
      case 'sample-dump': { const ta = $('#dump'); ta.value = D.SAMPLE_DUMPS[s.id]; postSess().dumpDraft = ta.value; save(); break; }
      case 'extract': {
        const sess = postSess();
        const text = ($('#dump') || {}).value || '';
        if (!text.trim()) { toast('Type a quick dump first (or use the sample).'); break; }
        sess.dumpDraft = text;
        if (sess.status === 'in_progress') sess.status = 'ended';
        U.extracting = sess.id;
        render();
        setTimeout(() => { const el = $('#xpass'); if (el) el.textContent = 'Flash-Lite pass 2/2 · joining claims to question_log evidence…'; }, 700);
        setTimeout(() => {
          const outbound = S.settings.r2_pseudonymise ? E.pseudonymise(S, text) : text; // what would leave the app
          const p = E.extract(S, sess.id, text);
          p.outbound_preview = outbound;
          sess.proposals = p;
          U.extracting = null;
          save();
          render();
        }, 1500);
        break;
      }
      case 'redo-dump': { const sess = postSess(); delete sess.proposals; save(); render(); break; }
      case 'decide': {
        const sess = postSess();
        const pid = t.closest('.seg').dataset.pid;
        const p = findProp(sess.proposals, pid);
        p.decision = t.dataset.d;
        save(); render(); break;
      }
      case 'observe': {
        const sess = postSess();
        const m = findProp(sess.proposals, t.dataset.pid);
        E.logObserved(S, sess.id, m.topic, t.dataset.o);
        E.refreshMastery(S, sess.id, sess.proposals, m.topic);
        save(); render(); toast(`Observed ${OUT[t.dataset.o].g} logged as evidence for ${esc(m.topic)}`); break;
      }
      case 'observe-vault': {
        const sess = postSess();
        const v = findProp(sess.proposals, t.dataset.pid);
        const row = E.logObserved(S, sess.id, v.topic, t.dataset.o);
        row.misconception = v.failure_mode ? { failure_mode: v.failure_mode, label: v.label } : null;
        v.evidence = [row.id];
        v.decision = 'accept';
        v.note = 'Backed by observed work you just logged.';
        E.refreshMastery(S, sess.id, sess.proposals, v.topic);
        save(); render(); break;
      }
      case 'commit': {
        const sess = postSess();
        const applied = E.commit(S, sess.id, sess.proposals);
        save();
        toast(`Committed · ${applied.mastery.length} mastery · ${applied.vault.length} vault · ${applied.refused.length} refused (no evidence)`);
        render();
        break;
      }
      case 'tile': U.mapTopic = U.mapTopic === t.dataset.topic ? null : t.dataset.topic; render(); break;
      case 'plan-from-map': { E.regenerateDeck(S, s.id, t.dataset.topic); save(); location.hash = `#/s/${s.id}/brief`; toast('Deck rebuilt for ' + esc(t.dataset.topic)); break; }
      case 'pseudo': U.pseudo = !U.pseudo; render(); break;
      case 'memtype': U.memType = t.dataset.t; render(); break;
      case 'ep-del': S.timeline = S.timeline.filter((e) => e.id !== t.dataset.id); save(); render(); break;
      case 'report-edit': U.reportEdit = !U.reportEdit; render(); break;
      case 'report-reset': { const sess = sessionById(r.arg) || E.sessionsFor(S, s.id).filter((x) => x.status === 'committed').pop(); delete sess.report_draft; save(); render(); break; }
      case 'report-copy': {
        const committed = E.sessionsFor(S, s.id).filter((x) => x.status === 'committed').reverse();
        const sess = (r.arg && committed.find((x) => x.id === r.arg)) || committed[0];
        const text = sess.report_draft || E.parentReport(S, sess.id);
        (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast('Copied — paste it into your own email after reviewing.'), () => toast('Clipboard blocked — use Edit draft and copy by hand.'));
        break;
      }
    }
  });

  document.addEventListener('change', (ev) => {
    const t = ev.target;
    const act = t.dataset && t.dataset.act;
    if (!act) return;
    const r = route();
    const s = r.sid ? student(r.sid) : null;
    if (act === 'planned') { E.regenerateDeck(S, s.id, t.value); U.open = {}; save(); render(); toast('Deck rebuilt — still zero typing.'); }
    if (act === 'set-r3') { S.settings.r3_vault_policy = t.value; save(); render(); }
    if (act === 'set-r4') { S.settings.r4_memory_store = t.value; save(); render(); }
    if (act === 'override') { const p = postSess().proposals; const m = findProp(p, t.dataset.pid); m.to = t.value; save(); render(); }
    if (act === 'attach') { const p = postSess().proposals; const v = findProp(p, t.dataset.pid); if (t.value) { v.evidence = [t.value]; v.decision = 'accept'; v.note = 'You attached a tap from this session as evidence.'; } save(); render(); }
    if (act === 'ep-type') { const p = postSess().proposals; findProp(p, t.dataset.pid).type = t.value; save(); }
    if (act === 'plan-topic') { const p = postSess().proposals; p.plan.planned_topic = t.value; save(); }
  });

  let profT;
  document.addEventListener('input', (ev) => {
    const t = ev.target;
    const act = t.dataset && t.dataset.act;
    if (t.id === 'dump') { const sess = postSess(); if (sess) { sess.dumpDraft = t.value; save(); } return; }
    if (!act) return;
    const r = route();
    if (act === 'sum-text') { const p = postSess().proposals; p.summary.text = t.value; save(); return; }
    if (act === 'ep-text') { const p = postSess().proposals; findProp(p, t.dataset.pid).text = t.value; save(); return; }
    if (act === 'report-text') { sessionById(t.dataset.sess).report_draft = t.value; save(); return; }
    if (act === 'memq') { U.memQ = t.value; const pos = t.selectionStart; render(); const el = $('[data-act="memq"]'); el.focus(); el.setSelectionRange(pos, pos); return; }
    if (act === 'prof') {
      const p = S.profiles[r.sid];
      if (t.dataset.k === 'summary') {
        p.summary = t.value.slice(0, D.PROFILE_MAX_CHARS);
        $('#sumcount').textContent = `${p.summary.length}/${D.PROFILE_MAX_CHARS}`;
        $('#summeter i').style.width = Math.min(100, (p.summary.length / D.PROFILE_MAX_CHARS) * 100) + '%';
      } else p.fields[t.dataset.k] = t.value;
      const el = $('#saved'); if (el) { el.textContent = 'editing…'; el.classList.remove('on'); }
      clearTimeout(profT);
      profT = setTimeout(() => { save(); U.savedAt = Date.now(); const e2 = $('#saved'); if (e2) { e2.textContent = 'saved'; e2.classList.add('on'); } const pre = $('pre.ctx'); if (pre) pre.innerHTML = esc(E.studentContext(S, r.sid, U.pseudo && S.settings.r2_pseudonymise)).replace(/⟦([^⟧]+)⟧/g, '<span class="slug">⟦$1⟧</span>'); }, 2000); // canon: 2-second idle debounce
    }
  });

  document.addEventListener('submit', (ev) => {
    const t = ev.target;
    const act = t.dataset && t.dataset.act;
    if (!act) return;
    ev.preventDefault();
    const r = route();
    if (act === 'cmd') { const v = $('#cmd').value; runCommand(v); }
    if (act === 'newtag') { const v = $('#newtag').value.trim(); if (v) recordOutcome(U.pop.outcome, { failure_mode: null, label: v }); }
    if (act === 'ep-add') { const v = $('#epnew').value.trim(); if (v) { S.timeline.push({ id: 'ep_' + Date.now().toString(36), student_id: r.sid, date: S.today, type: 'personal', text: v, session_id: null, source: 'tutor' }); save(); render(); } }
  });

  // long-press / right-click on outcome buttons
  let pressT = null, pressBtn = null, longFired = false;
  document.addEventListener('pointerdown', (ev) => {
    const b = ev.target.closest('.ob[data-outcome]');
    if (!b || ev.button === 2) return;
    pressBtn = b; longFired = false;
    const o = b.dataset.outcome;
    if (o === 'struggled' || o === 'bombed') {
      b.classList.add('pressing');
      pressT = setTimeout(() => { longFired = true; b.classList.remove('pressing'); U.pop = { outcome: o }; render(); }, 450);
    }
  });
  document.addEventListener('pointerup', (ev) => {
    if (!pressBtn) return;
    const b = pressBtn; pressBtn = null;
    clearTimeout(pressT); b.classList.remove('pressing');
    if (!longFired && ev.target.closest('.ob') === b) recordOutcome(b.dataset.outcome);
  });
  document.addEventListener('pointercancel', () => { if (pressBtn) pressBtn.classList.remove('pressing'); clearTimeout(pressT); pressBtn = null; });
  document.addEventListener('contextmenu', (ev) => {
    const b = ev.target.closest('.ob[data-outcome]');
    if (!b) return;
    ev.preventDefault();
    const o = b.dataset.outcome;
    if (o === 'struggled' || o === 'bombed') { U.pop = { outcome: o }; render(); }
  });
  // keyboard activation of outcome buttons (Enter/Space on focused button → click with detail 0)
  document.addEventListener('click', (ev) => { const b = ev.target.closest('.ob[data-outcome]'); if (b && ev.detail === 0) recordOutcome(b.dataset.outcome); });

  function undo() {
    const x = sessCtx();
    if (!x) return;
    const row = E.undoLast(S, x.sess.id);
    if (!row) { toast('Nothing to undo'); return; }
    const i = x.sess.queue.findIndex((c) => c.qlog_id === row.id);
    if (i >= 0) { x.sess.queue[i].outcome = null; x.sess.queue[i].qlog_id = null; x.sess.cursor = i; }
    U.reveal = false; save(); render(); toast('Undid ' + OUT[row.outcome].g);
  }

  document.addEventListener('keydown', (ev) => {
    const r = route();
    const inField = /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
    if (ev.key === 'Escape') {
      if (U.help || U.settings) { U.help = U.settings = false; renderOverlay(); return; }
      if (U.pop) { U.pop = null; render(); return; }
      if (inField) { document.activeElement.blur(); return; }
      if (U.logOpen) { U.logOpen = false; render(); return; }
    }
    if (inField) return;
    if (ev.key === '?') { U.help = !U.help; renderOverlay(); return; }
    if (r.view === 'brief' && ev.key === 'Enter') { const a = $('[data-act="start"]'); if (a) location.hash = a.getAttribute('href'); return; }
    if (r.view !== 'session') return;
    if (ev.key === 'Enter') { const b = $('[data-act="begin"]'); if (b && document.contains && document.contains(b)) { b.click(); return; } }
    const x = sessCtx();
    if (!x) return;
    if (U.pop) {
      if (/^[1-9]$/.test(ev.key)) { const chips = document.querySelectorAll('.pop .mc'); const c = chips[+ev.key - 1]; if (c) c.click(); ev.preventDefault(); }
      if (ev.key === 'Enter') { recordOutcome(U.pop.outcome); ev.preventDefault(); }
      return;
    }
    const k = ev.key.toLowerCase();
    if (ev.shiftKey && (ev.code === 'Digit2' || ev.code === 'Digit3')) { U.pop = { outcome: ev.code === 'Digit2' ? 'struggled' : 'bombed' }; render(); ev.preventDefault(); return; }
    if (['1', '2', '3', '4'].includes(ev.key)) { recordOutcome(['nailed', 'struggled', 'bombed', 'skipped'][+ev.key - 1]); ev.preventDefault(); return; }
    if (ev.key === ' ') { ev.preventDefault(); if (x.cur) { U.reveal = !U.reveal; render(); } return; }
    if (ev.key === 'ArrowRight') { x.sess.cursor = Math.min(x.sess.cursor + 1, x.sess.queue.length); U.reveal = false; save(); render(); return; }
    if (ev.key === 'ArrowLeft') { x.sess.cursor = Math.max(x.sess.cursor - 1, 0); U.reveal = false; save(); render(); return; }
    if (k === 'm') return doModifier('more');
    if (k === 'd') return doModifier('down');
    if (k === 'u') return doModifier('up');
    if (k === 'c') return pullChallenge();
    if (k === 'z') return undo();
    if (k === 'l') { U.logOpen = !U.logOpen; render(); return; }
    if (ev.key === '/') { ev.preventDefault(); $('#cmd') && $('#cmd').focus(); }
  });

  // KaTeX loads with `defer`; re-typeset once it's ready.
  window.addEventListener('load', () => typeset($('#view')));
  render();

  // expose for console poking during review
  window.MAIT = { get state() { return S; }, E, M, D, reset: resetDemo };
})();
