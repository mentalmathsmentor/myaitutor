/* MAIT Teacher Interface — prototype app (vanilla JS, no build step).
 * Hash routes: #/today  #/classes  #/classes/:id  #/create  #/resources  #/resources/:id?v=n  #/settings
 * State lives in memory and is mirrored to localStorage (this browser only). Nothing is sent anywhere.
 */
(function () {
  "use strict";
  const D = window.MAIT_DATA;
  const LS_KEY = "mait.teacher.proto.v1";
  const TAB_ID = Math.random().toString(36).slice(2);

  /* ─────────────────────────── helpers ─────────────────────────── */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const pad2 = (n) => String(n).padStart(2, "0");
  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const fmtDate = (d) => `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
  const fmtShort = (d) => `${WEEKDAYS[d.getDay()].slice(0, 3)} ${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`;
  const toMin = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
  const fromMin = (m) => `${pad2(Math.floor(m / 60))}:${pad2(Math.round(m % 60))}`;
  const fmt12 = (hhmm) => { let [h, m] = hhmm.split(":").map(Number); const ap = h >= 12 ? "pm" : "am"; h = h % 12 || 12; return `${h}:${pad2(m)} ${ap}`; };
  const nowHHMM = () => { const d = new Date(); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
  const classById = (id) => D.classes.find((c) => c.id === id);
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

  const Q = {}; // all warm-up questions by id
  Object.entries(D.warmups).forEach(([cid, w]) => [...w.questions, ...w.pool].forEach((q) => (Q[q.id] = { ...q, classId: cid })));

  const icon = {
    projector: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/></svg>',
    skip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 5l9 7-9 7zM18 5v14"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    play: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
    arrowR: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    arrowL: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3v12M6 11l6 6 6-6M4 21h16"/></svg>',
    print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="7"/></svg>',
    save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M7 3v6h8M7 21v-7h10v7"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/></svg>',
  };

  /* ─────────────────────────── state ─────────────────────────── */
  function defaultState() {
    return {
      rev: 0,
      warmups: Object.fromEntries(D.classes.map((c) => [c.id, { status: "pending", qids: D.warmups[c.id].questions.map((q) => q.id), resIdx: 0, resChecked: false, approvedAt: null }])),
      resources: clone(D.seedResources),
      settings: { briefTime: "07:10", learn: false, schoolDaysOnly: true, includeResource: true, framework: "nesa", warmupClasses: Object.fromEntries(D.classes.map((c) => [c.id, true])) },
      coverage: {},
      notes: {},
      draft: { classId: "11ADV", year: 11, course: "Mathematics Advanced", topic: "Calculus", title: "", count: 6, mix: { f: 2, c: 3, s: 1 }, solutions: "worked", format: "practice", brief: "Strong group, calculators away. Keep it to one page.", revising: null, updatedAt: null },
    };
  }
  let state = load() || defaultState();
  const ui = { revealed: {}, preview: null, previewCopy: "student", drafting: false, resFilter: "active", resType: "all", resQuery: "", resCopy: "student", projector: null, lastFocus: null, conflict: false, saveNote: "" };

  function load() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const base = defaultState();
      return { ...base, ...parsed.state, settings: { ...base.settings, ...(parsed.state.settings || {}) } };
    } catch (e) { return null; }
  }
  let saveTimer = null;
  function save(immediate) {
    clearTimeout(saveTimer);
    const write = () => {
      state.rev++;
      try { localStorage.setItem(LS_KEY, JSON.stringify({ tab: TAB_ID, at: Date.now(), state })); }
      catch (e) { toast("Couldn't save in this browser — use Download to keep a copy."); }
    };
    if (immediate) write(); else saveTimer = setTimeout(write, 300);
  }
  // Two-tab safety: never silently overwrite. Tell the teacher and let them choose.
  window.addEventListener("storage", (e) => {
    if (e.key !== LS_KEY || !e.newValue) return;
    try { if (JSON.parse(e.newValue).tab === TAB_ID) return; } catch (_) { return; }
    ui.conflict = true; renderConflict();
  });
  function renderConflict() {
    const el = $("#conflict");
    if (!ui.conflict) { el.innerHTML = ""; return; }
    el.innerHTML = `<div class="banner no-print" role="alert"><strong>Changed in another tab.</strong><span class="grow">MAIT is open somewhere else too. Pick which copy to keep — nothing has been overwritten.</span>
      <button class="btn sm" data-act="conflict-load">Load the other tab's version</button><button class="btn sm ghost" data-act="conflict-keep">Keep this tab's</button></div>`;
  }

  /* ─────────────────────────── toasts / modal ─────────────────────────── */
  function toast(msg, opts = {}) {
    const wrap = $("#toasts");
    const t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = `<span>${msg}</span>`;
    if (opts.undo) {
      const b = document.createElement("button"); b.className = "btn sm"; b.textContent = "Undo";
      b.onclick = () => { opts.undo(); t.remove(); };
      t.appendChild(b);
    }
    if (opts.link) {
      const a = document.createElement("a"); a.className = "btn sm"; a.href = opts.link.href; a.textContent = opts.link.label;
      t.appendChild(a);
    }
    wrap.appendChild(t);
    setTimeout(() => t.remove(), opts.undo || opts.link ? 6500 : 3200);
  }
  function openModal(title, bodyHTML) {
    ui.lastFocus = document.activeElement;
    $("#overlay").innerHTML = `<div class="modal-back" data-act="modal-close-back"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <header><h3 id="modal-title">${title}</h3><button class="btn sm ghost" data-act="modal-close" aria-label="Close">Close <kbd>Esc</kbd></button></header>${bodyHTML}</div></div>`;
    typeset($("#overlay"));
    $('[data-act="modal-close"]').focus();
  }
  function closeOverlay() {
    $("#overlay").innerHTML = "";
    if (ui.projector) { ui.projector = null; stopTimer(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
    if (ui.lastFocus && document.contains(ui.lastFocus)) ui.lastFocus.focus();
  }

  /* ─────────────────────────── KaTeX ─────────────────────────── */
  function typeset(el) {
    if (window.renderMathInElement) {
      try { window.renderMathInElement(el, { delimiters: [{ left: "\\[", right: "\\]", display: true }, { left: "\\(", right: "\\)", display: false }], throwOnError: false }); } catch (e) { /* show raw TeX */ }
    }
  }

  /* ─────────────────────────── routing ─────────────────────────── */
  function route() {
    const h = location.hash.replace(/^#\/?/, "") || "today";
    const [path, qs] = h.split("?");
    const parts = path.split("/").filter(Boolean);
    const query = Object.fromEntries(new URLSearchParams(qs || ""));
    return { name: parts[0] || "today", id: parts[1] ? decodeURIComponent(parts[1]) : null, query };
  }
  function render() {
    const r = route();
    const fk = document.activeElement && document.activeElement.getAttribute("data-fk");
    const view = $("#view");
    const views = { today: viewToday, classes: r.id ? () => viewClass(r.id) : viewClasses, create: () => viewCreate(r.query), resources: () => viewResources(r.id, r.query), settings: viewSettings };
    const fn = views[r.name] || viewToday;
    view.innerHTML = fn();
    $$("#nav a").forEach((a) => a.setAttribute("aria-current", a.dataset.route === (views[r.name] ? r.name : "today") ? "page" : "false"));
    typeset(view);
    afterRender(r);
    if (fk) { const el = view.querySelector(`[data-fk="${CSS.escape(fk)}"]`); if (el) el.focus({ preventScroll: true }); }
    const titles = { today: "Today", classes: "Classes", create: "Create worksheet", resources: "My resources", settings: "Settings" };
    document.title = `${titles[r.name] || "Today"} · MAIT Teacher (prototype)`;
  }
  function afterRender(r) {
    if (r.name === "create" || r.name === "resources") runCopyCheck();
  }
  window.addEventListener("hashchange", () => {
    const r = route();
    // Opening a resource for revision is handled in the click handler; here just render.
    render();
    window.scrollTo({ top: 0 });
    $("#main").focus({ preventScroll: true });
    void r;
  });

  /* ─────────────────────────── TODAY ─────────────────────────── */
  function todaySlots() {
    const now = toMin(nowHHMM());
    let nextFound = false;
    return D.periods.map((p) => {
      const cid = p.break ? null : D.todayTimetable[p.id];
      const s = { ...p, classId: cid, isNow: now >= toMin(p.start) && now < toMin(p.end), isNext: false };
      if (cid && !nextFound && toMin(p.end) > now) { s.isNext = !s.isNow; nextFound = true; }
      return s;
    });
  }
  function warmupClassesToday() { return D.periods.filter((p) => !p.break && D.todayTimetable[p.id] && state.settings.warmupClasses[D.todayTimetable[p.id]]).map((p) => D.todayTimetable[p.id]); }

  function viewToday() {
    const d = new Date();
    const ids = warmupClassesToday();
    const counts = { approved: 0, skipped: 0, pending: 0 };
    ids.forEach((id) => counts[state.warmups[id].status]++);
    const ready = counts.approved;
    const totalClasses = D.periods.filter((p) => !p.break && D.todayTimetable[p.id]).length;
    const draft = state.draft;
    const activeRes = state.resources.filter((r) => !r.archived).length;
    const pendingNames = ids.filter((id) => state.warmups[id].status === "pending").map((id) => classById(id).code);
    const effective = effectiveSendTime();

    const continueLines = [];
    if (pendingNames.length) continueLines.push(`<div class="t-sub">${pendingNames.length} warm-up${pendingNames.length > 1 ? "s" : ""} to check: ${esc(pendingNames.join(", "))}</div>`);
    continueLines.push(`<div class="t-sub">Worksheet draft: Year ${draft.year} · ${esc(draft.topic)} · ${draft.count} questions${draft.revising ? ` (revising)` : ""}</div>`);

    return `
    <section class="hero stagger">
      <div>
        <div class="eyebrow">${WEEKDAYS[d.getDay()]} · ${fmtDate(d)} · <span class="sample-tag">Sample timetable</span></div>
        <h1 class="display">Good morning, <em>${esc(D.teacher.name)}.</em></h1>
        <p class="lede">${totalClasses} classes today. Warm-ups are drafted for each one — have a look, swap anything that doesn't fit your kids, and they're ready for the board.</p>
      </div>
      <div class="row wrap">
        <span class="chip">${icon.mail.replace('aria-hidden="true"', 'aria-hidden="true" width="12" height="12"')} Brief lands ${fmt12(effective)}${state.settings.learn ? " · learnt" : ""}</span>
        <button class="btn" data-act="email-preview">${icon.mail} Preview as email</button>
      </div>
    </section>

    <section class="quick stagger" aria-label="Quick actions">
      <a href="#/create" class="card tile continue" data-act="continue">
        <div class="t-top"><span class="eyebrow">Continue preparing</span>${icon.arrowR.replace("<svg", '<svg width="16" height="16"')}</div>
        <div class="t-title">Pick up where you left off</div>
        ${continueLines.join("")}
      </a>
      <a href="#/create" class="card tile" data-act="new-worksheet">
        <div class="t-top"><span class="eyebrow">Create worksheet</span>${icon.spark.replace("<svg", '<svg width="16" height="16"')}</div>
        <div class="t-title">New worksheet</div>
        <div class="t-sub">Year, topic, mix — separate teacher key every time.</div>
      </a>
      <a href="#/resources" class="card tile">
        <div class="t-top"><span class="eyebrow">My resources</span>${icon.arrowR.replace("<svg", '<svg width="16" height="16"')}</div>
        <div class="t-title">${activeRes} saved</div>
        <div class="t-sub">Worksheets and warm-ups, with every version kept.</div>
      </a>
    </section>

    <section class="card" aria-labelledby="brief-title">
      <div class="brief-head">
        <div>
          <div class="eyebrow">Morning brief</div>
          <h2 id="brief-title">Today's warm-ups</h2>
        </div>
        <div class="row wrap">
          <div class="progress-dots" aria-hidden="true">${ids.map((id) => `<i class="${state.warmups[id].status}"></i>`).join("")}</div>
          <span class="mono muted" aria-live="polite">${ready} of ${ids.length} ready${counts.skipped ? ` · ${counts.skipped} skipped` : ""}</span>
          <span class="ai-mark" title="Everything in this brief was drafted by AI. You have the final say.">AI draft — teacher to review</span>
        </div>
      </div>
      <div class="timeline">${todaySlots().map(slotHTML).join("")}</div>
    </section>
    <p class="muted" style="font-size:12.5px;margin-top:14px">Warm-up pattern: one <b>retrieval</b> question from earlier in the year, one <b>lead-in</b> to today's lesson, one <b>trap</b> built on a common slip. Video links are YouTube searches, not picked videos — check before you play anything.</p>`;
  }

  function slotHTML(s) {
    const timeCol = `<div class="gutter"><div class="ptime">${fmt12(s.start)}</div><div class="pname">${esc(s.label)}</div><span class="node" aria-hidden="true"></span></div>`;
    if (s.break) return `<div class="slot break">${timeCol}<div class="body">${esc(s.label)}</div></div>`;
    if (!s.classId) return `<div class="slot free">${timeCol}<div class="body">Free period${s.isNow ? " · now" : ""}</div></div>`;
    const c = classById(s.classId);
    const w = state.warmups[c.id];
    if (!state.settings.warmupClasses[c.id]) {
      return `<div class="slot skipped">${timeCol}<div class="body"><div class="lesson"><div class="lesson-head"><span class="code">${esc(c.code)}</span><span class="focus-line">${esc(c.todayFocus)}</span><span class="chip dim">Warm-ups off</span><a class="btn sm ghost lesson-actions" href="#/settings">Change in Settings</a></div></div></div></div>`;
    }
    const st = w.status;
    const statusChip = st === "approved" ? `<span class="chip ok">${icon.check.replace("<svg", '<svg width="11" height="11"')} Approved ${esc(w.approvedAt || "")}</span>` : st === "skipped" ? `<span class="chip dim">Skipped today</span>` : `<span class="chip warn">Needs a look</span>`;
    const nowChip = s.isNow ? `<span class="chip k-lead-in">Now</span>` : s.isNext ? `<span class="chip k-lead-in">Next up</span>` : "";
    const cls = ["slot", st, s.isNow ? "now" : ""].join(" ");
    let inner;
    if (st === "skipped") {
      inner = `<div class="collapsed-note">No warm-up for ${esc(c.code)} today. <button class="btn sm" data-act="unskip" data-c="${c.id}">Undo</button></div>`;
    } else {
      const res = D.warmups[c.id].resources[w.resIdx % D.warmups[c.id].resources.length];
      inner = `
        <ol class="qlist" aria-label="Warm-up questions for ${esc(c.code)}">${w.qids.map((qid, i) => qHTML(c.id, qid, i)).join("")}</ol>
        ${state.settings.includeResource ? resourceHTML(c.id, res, w) : ""}
        <div class="row between wrap" style="padding:0 16px 14px">
          <span class="ai-mark ${st === "approved" ? "reviewed" : ""}">${st === "approved" ? `Reviewed by you · ${esc(w.approvedAt)}` : "AI draft — teacher to review"}</span>
          ${st === "approved" ? `<button class="btn sm ghost" data-act="save-warmup" data-c="${c.id}">${icon.save} Save to My resources</button>` : ""}
        </div>`;
    }
    return `<div class="${cls}" id="slot-${c.id}">${timeCol}<div class="body"><article class="lesson" aria-labelledby="lh-${c.id}">
      <div class="lesson-head">
        <a class="code" id="lh-${c.id}" href="#/classes/${c.id}" style="color:inherit;text-decoration:none">${esc(c.code)}</a>
        <span class="chip">${esc(c.course.replace("Mathematics ", "").replace(" Mathematics", ""))} · ${esc(c.room)}</span>
        ${nowChip}${statusChip}
        <div class="lesson-actions">
          ${st !== "skipped" ? `<button class="btn sm" data-act="projector" data-c="${c.id}" aria-label="Open ${esc(c.code)} warm-up in projector mode">${icon.projector} Projector</button>` : ""}
          ${st === "pending" ? `<button class="btn sm approve" data-act="approve" data-c="${c.id}">${icon.check} Approve</button>` : ""}
          ${st === "approved" ? `<button class="btn sm ghost" data-act="unapprove" data-c="${c.id}">Unapprove</button>` : ""}
          ${st !== "skipped" ? `<button class="btn sm ghost" data-act="skip" data-c="${c.id}">${icon.skip} Skip</button>` : ""}
        </div>
      </div>
      <div class="focus-line" style="padding:0 16px 4px">Today: <b style="font-weight:500;color:var(--ink)">${esc(c.todayFocus)}</b> <span class="muted">· ${esc(c.unit)}</span></div>
      ${inner}
    </article></div></div>`;
  }

  function qHTML(cid, qid, i) {
    const q = Q[qid];
    const key = `${cid}:${qid}`;
    const open = !!ui.revealed[key];
    return `<li class="q" id="q-${qid}">
      <span class="num" aria-hidden="true">${i + 1}</span>
      <div>
        <div class="qmeta"><span class="chip k-${q.kind}">${q.kind === "lead-in" ? "Lead-in" : q.kind === "trap" ? "Trap" : "Retrieval"}</span><span class="from">${esc(q.from)}</span></div>
        <div class="qtext"><span class="sr-only">Question ${i + 1}: </span>${q.q}</div>
        ${open ? `<div class="answer" id="ans-${qid}"><span class="sr-only">Answer: </span>${q.a}</div>` : ""}
      </div>
      <div class="qbtns">
        <button class="btn sm ghost" data-act="reveal" data-c="${cid}" data-q="${qid}" aria-expanded="${open}" aria-controls="ans-${qid}" data-fk="rv-${qid}">${icon.eye} ${open ? "Hide" : "Answer"}</button>
        <button class="btn sm ghost" data-act="swap" data-c="${cid}" data-i="${i}" data-fk="sw-${cid}-${i}" aria-label="Swap question ${i + 1} for another">${icon.swap} Swap</button>
      </div>
    </li>`;
  }

  function resourceHTML(cid, res, w) {
    const url = "https://www.youtube.com/results?search_query=" + encodeURIComponent(res.query);
    return `<div class="res">
      <div class="icon" aria-hidden="true">${icon.play}</div>
      <div>
        <div class="row wrap" style="gap:8px;margin-bottom:4px"><span class="chip">${esc(res.angle)}</span>${w.resChecked ? `<span class="chip ok">Checked by you</span>` : `<span class="chip warn">Not checked yet</span>`}</div>
        <h4>${res.title}</h4>
        <p>${res.why}</p>
        <div class="use"><b>How to use it:</b> ${esc(res.use)}</div>
        <div class="use">Link is a YouTube <b>search</b> for “${esc(res.query)}” — pick and preview a video before class.</div>
      </div>
      <div class="res-actions">
        <a class="btn sm" href="${url}" target="_blank" rel="noopener noreferrer">Open search ↗</a>
        <button class="btn sm ghost" data-act="res-check" data-c="${cid}" aria-pressed="${w.resChecked}">${w.resChecked ? "Unmark" : "Mark checked"}</button>
        <button class="btn sm ghost" data-act="res-next" data-c="${cid}">Another idea</button>
      </div>
    </div>`;
  }

  function swapQuestion(cid, i) {
    const w = state.warmups[cid];
    const all = [...D.warmups[cid].questions, ...D.warmups[cid].pool].map((q) => q.id);
    const cur = w.qids[i];
    const avail = all.filter((id) => !w.qids.includes(id));
    if (!avail.length) { toast("No more swaps written for this class in the prototype."); return; }
    const sameKind = avail.filter((id) => Q[id].kind === Q[cur].kind);
    const pick = (sameKind.length ? sameKind : avail)[0];
    const prev = { qids: w.qids.slice(), status: w.status, approvedAt: w.approvedAt };
    w.qids[i] = pick;
    const wasApproved = w.status === "approved";
    if (wasApproved) { w.status = "pending"; w.approvedAt = null; }
    save(); render();
    const li = $(`#q-${pick}`); if (li) li.classList.add("swapped");
    toast(`Swapped Q${i + 1} for ${classById(cid).code}.${wasApproved ? " Changed since you approved it — give it another look." : ""}`, {
      undo: () => { Object.assign(w, prev); save(); render(); },
    });
  }

  /* Email preview — a picture of what would land in the inbox. Prototype sends nothing. */
  function emailPreview() {
    const d = new Date();
    const ids = warmupClassesToday();
    const body = ids.map((id) => {
      const c = classById(id), w = state.warmups[id];
      const res = D.warmups[id].resources[w.resIdx % D.warmups[id].resources.length];
      if (w.status === "skipped") return `<div class="e-class"><b>${esc(c.code)}</b> — skipped today.</div>`;
      return `<div class="e-class"><b>${esc(c.code)}</b> · ${esc(c.todayFocus)}
        <ol>${w.qids.map((q) => `<li>${Q[q].q}</li>`).join("")}</ol>
        ${state.settings.includeResource ? `<div class="e-res">▶ ${res.title} — a YouTube search, not checked yet.</div>` : ""}</div>`;
    }).join("");
    openModal("Email preview", `
      <div class="pad" style="padding-bottom:0"><div class="banner" style="margin:0"><span><b>Prototype preview.</b> Nothing is sent. In the real product this lands in your inbox at ${fmt12(effectiveSendTime())}.</span></div></div>
      <div class="email">
        <div class="e-meta">From: MAIT &lt;brief@example.com&gt;<br>To: ${esc(D.teacher.email)}<br>Subject: Your warm-ups for ${WEEKDAYS[d.getDay()]} ${fmtDate(d)} — ${ids.length} classes</div>
        <h5>Morning, ${esc(D.teacher.name)}.</h5>
        <p>Here are three warm-ups for each class today. They're AI drafts — open MAIT to check the answers, swap anything, and put them on the board.</p>
        ${body}
        <a class="e-btn" href="#/today" data-act="modal-close">Review in MAIT</a>
        <p style="font-size:12px;color:#6b7180;margin-top:16px">AI draft — teacher to review. Answers are only shown inside MAIT. Change your send time in Settings.</p>
      </div>`);
  }

  /* ─────────────────────────── Projector ─────────────────────────── */
  let timerInt = null;
  function openProjector(cid) {
    ui.lastFocus = document.activeElement;
    ui.projector = { cid, idx: 0, reveal: false, grid: false, timer: 180, running: false };
    renderProjector();
    // Fullscreen the whole page (the overlay re-renders, so it can't be the fullscreen element itself).
    const root = document.documentElement;
    if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
  }
  function stopTimer() { clearInterval(timerInt); timerInt = null; }
  function renderProjector() {
    const p = ui.projector; if (!p) return;
    const fk = document.activeElement && document.activeElement.getAttribute("data-fk");
    const c = classById(p.cid), w = state.warmups[p.cid];
    const qs = w.qids.map((id) => Q[id]);
    const approved = w.status === "approved";
    const mm = `${Math.floor(p.timer / 60)}:${pad2(p.timer % 60)}`;
    const stage = p.grid
      ? `<div class="p-all">${qs.map((q, i) => `<div class="p-row"><div class="p-n">${i + 1}.</div><div><div class="p-q">${q.q}</div>${p.reveal ? `<div class="p-a">${q.a}</div>` : ""}</div></div>`).join("")}</div>`
      : `<div class="p-n">Question ${p.idx + 1}</div><div class="p-q">${qs[p.idx].q}</div>${p.reveal ? `<div class="p-a">${qs[p.idx].a}</div>` : ""}`;
    $("#overlay").innerHTML = `<div class="projector ${p.grid ? "grid" : ""}" role="dialog" aria-modal="true" aria-label="Projector mode: ${esc(c.code)} warm-up">
      <div class="p-top"><span>${esc(c.code)} · Warm-up</span>
        <span class="p-mark ${approved ? "" : "draft"}">${approved ? "Reviewed by your teacher" : "AI draft — teacher to review"}</span></div>
      <div class="p-stage" aria-live="polite">${stage}</div>
      <div class="p-bottom">
        <div class="row">${p.grid ? "" : `<div class="p-dots" aria-hidden="true">${qs.map((_, i) => `<i class="${i === p.idx ? "on" : ""}"></i>`).join("")}</div>`}
          <button class="btn" data-act="p-timer" data-fk="p-timer" aria-label="${p.running ? "Pause" : "Start"} 3 minute timer"><span class="p-timer ${p.timer === 0 ? "done" : ""}" id="p-timer">${mm}</span></button></div>
        <div class="row wrap">
          ${p.grid ? "" : `<button class="btn" data-act="p-prev" data-fk="p-prev" ${p.idx === 0 ? "disabled" : ""}>${icon.arrowL} Prev <kbd>←</kbd></button><button class="btn" data-act="p-next" data-fk="p-next" ${p.idx === qs.length - 1 ? "disabled" : ""}>Next <kbd>→</kbd> ${icon.arrowR}</button>`}
          <button class="btn" data-act="p-grid" data-fk="p-grid">${p.grid ? "One at a time" : "Show all 3"} <kbd>G</kbd></button>
          <button class="btn ${p.reveal ? "" : "violet"}" data-act="p-reveal" data-fk="p-reveal" aria-pressed="${p.reveal}">${p.reveal ? "Hide answer" + (p.grid ? "s" : "") : "Reveal answer" + (p.grid ? "s" : "")} <kbd>A</kbd></button>
          <button class="btn" data-act="p-close" id="p-close">Exit <kbd>Esc</kbd></button>
        </div>
      </div></div>`;
    typeset($("#overlay"));
    const keep = fk && $(`.projector [data-fk="${fk}"]`);
    const focusTarget = keep && !keep.disabled ? keep : $("#p-close");
    if (focusTarget) focusTarget.focus();
  }
  function projectorKey(e) {
    const p = ui.projector; if (!p) return false;
    const n = state.warmups[p.cid].qids.length;
    const k = e.key.toLowerCase();
    if (k === "escape") { closeOverlay(); return true; }
    if (k === "arrowright" && !p.grid) { p.idx = Math.min(n - 1, p.idx + 1); p.reveal = false; renderProjector(); return true; }
    if (k === "arrowleft" && !p.grid) { p.idx = Math.max(0, p.idx - 1); p.reveal = false; renderProjector(); return true; }
    if (k === "a") { p.reveal = !p.reveal; renderProjector(); return true; }
    if (k === "g") { p.grid = !p.grid; p.reveal = false; renderProjector(); return true; }
    if (k === "t") { toggleTimer(); return true; }
    return false;
  }
  function toggleTimer() {
    const p = ui.projector; if (!p) return;
    if (p.running) { p.running = false; stopTimer(); renderProjector(); return; }
    if (p.timer === 0) p.timer = 180;
    p.running = true;
    timerInt = setInterval(() => {
      if (!ui.projector) return stopTimer();
      p.timer = Math.max(0, p.timer - 1);
      const t = $("#p-timer");
      if (t) { t.textContent = `${Math.floor(p.timer / 60)}:${pad2(p.timer % 60)}`; t.classList.toggle("done", p.timer === 0); }
      if (p.timer === 0) { p.running = false; stopTimer(); }
    }, 1000);
    renderProjector();
  }

  /* ─────────────────────────── CLASSES ─────────────────────────── */
  function coverageFor(c) {
    const o = state.coverage[c.id] || {};
    return c.coverage.map(([name, st]) => [name, o[name] || st]);
  }
  const COV_LABEL = { taught: "Taught", now: "Teaching now", coming: "Coming up", "not-yet": "Not yet" };
  const COV_NEXT = { taught: "now", now: "coming", coming: "not-yet", "not-yet": "taught" };
  function periodOf(cid) { const e = Object.entries(D.todayTimetable).find(([, v]) => v === cid); return e ? e[0] : null; }
  function upcomingDates(n) {
    const out = []; const d = new Date();
    while (out.length < n) { if (d.getDay() !== 0 && d.getDay() !== 6) out.push(new Date(d)); d.setDate(d.getDate() + 1); }
    return out;
  }

  function viewClasses() {
    return `
      <div class="eyebrow">Classes</div>
      <div class="row between wrap" style="margin-bottom:20px"><h1 class="display">Your <em>five</em> classes</h1>
        <span class="sample-tag">Sample data</span></div>
      <div class="class-grid stagger">${D.classes.map((c) => {
        const cov = coverageFor(c);
        const p = periodOf(c.id);
        const w = state.warmups[c.id];
        return `<a class="card class-card" href="#/classes/${c.id}">
          <div class="row between"><span class="big">${esc(c.code)}</span><span class="chip">Year ${c.year} · ${esc(c.room)}</span></div>
          <div class="muted" style="font-size:13px">${esc(c.course)}</div>
          <div><div class="label">Current unit</div><div style="font-weight:500">${esc(c.unit)}</div></div>
          <div class="strip" aria-label="Topic coverage: ${cov.filter((x) => x[1] === "taught").length} taught, ${cov.filter((x) => x[1] === "coming").length} coming up">${cov.map(([n, s]) => `<i class="${s}" title="${esc(n)} — ${COV_LABEL[s]}"></i>`).join("")}</div>
          <div class="row between" style="font-size:13px"><span class="muted">${p ? `Today · ${fmt12(D.periods.find((x) => x.id === p).start)}` : "Not on today"}</span>
            ${p && state.settings.warmupClasses[c.id] ? (w.status === "approved" ? `<span class="chip ok">Warm-up ready</span>` : w.status === "skipped" ? `<span class="chip dim">Skipped</span>` : `<span class="chip warn">Warm-up to check</span>`) : ""}</div>
        </a>`;
      }).join("")}</div>
      <p class="muted" style="font-size:12.5px;margin-top:16px">Coverage comes from your scope and sequence (sample data here). No per-student tracking — MAIT keeps class-level notes only in this pilot.</p>`;
  }

  function viewClass(id) {
    const c = classById(id);
    if (!c) return `<a class="back" href="#/classes">${icon.arrowL.replace("<svg", '<svg width="14" height="14"')} All classes</a><div class="card empty">That class doesn't exist.</div>`;
    const cov = coverageFor(c);
    const p = periodOf(c.id);
    const dates = upcomingDates(c.upcoming.length);
    const w = state.warmups[c.id];
    const res = state.resources.filter((r) => r.classId === c.id && !r.archived);
    const note = state.notes[c.id] || "";
    const warn = privacyWarnings(note);
    return `
      <a class="back" href="#/classes">${icon.arrowL.replace("<svg", '<svg width="14" height="14"')} All classes</a>
      <div class="row between wrap" style="margin-bottom:18px">
        <div><div class="eyebrow">Year ${c.year} · ${esc(c.course)} · Room ${esc(c.room)}</div><h1 class="display" style="font-family:var(--mono);font-weight:600;font-size:clamp(30px,3.6vw,44px)">${esc(c.code)}</h1>
          <p class="lede">Current unit: <b style="color:var(--ink);font-weight:500">${esc(c.unit)}</b> · ${c.lessonsPerFortnight} lessons a fortnight</p></div>
        <div class="row wrap"><a class="btn" href="#/today" data-act="goto-slot" data-c="${c.id}">${icon.projector} Today's warm-up</a>
          <button class="btn primary" data-act="ws-for" data-c="${c.id}" data-topic="">${icon.spark} Worksheet for this class</button></div>
      </div>

      <section class="card pad" style="margin-bottom:16px" aria-labelledby="cov-h">
        <div class="row between wrap" style="margin-bottom:12px"><div class="row"><h3 id="cov-h">Topic coverage this year</h3><span class="sample-tag">Sample data</span></div>
          <div class="legend"><span class="l-taught">Taught</span><span class="l-now">Teaching now</span><span class="l-coming">Coming up</span><span>Not yet</span></div></div>
        <div class="coverage">${cov.map(([n, s]) => `<button class="cov ${s}" data-act="cov" data-c="${c.id}" data-t="${esc(n)}" data-fk="cov-${slug(n)}" aria-label="${esc(n)}: ${COV_LABEL[s]}. Activate to change."><div class="c-name">${esc(n)}</div><div class="c-state">${COV_LABEL[s]}</div></button>`).join("")}</div>
        <p class="muted" style="font-size:12.5px;margin:10px 0 0">Click a topic to change its status. This is your plan, not a measurement of students.</p>
      </section>

      <div class="two-col">
        <section class="card pad" aria-labelledby="up-h">
          <h3 id="up-h" style="margin-bottom:8px">Upcoming lessons</h3>
          <ul class="lessons">${c.upcoming.map((t, i) => `<li>
            <span class="when">${i === 0 && p ? `Today · ${p}` : fmtShort(dates[i])}</span>
            <span>${esc(t)}${i === 0 && p ? ` <span class="chip ${w.status === "approved" ? "ok" : w.status === "skipped" ? "dim" : "warn"}" style="margin-left:6px">${w.status === "approved" ? "Warm-up ready" : w.status === "skipped" ? "Skipped" : "Warm-up to check"}</span>` : ""}</span>
            <button class="btn sm ghost" data-act="ws-for" data-c="${c.id}" data-topic="${esc(t)}" aria-label="Make a worksheet for: ${esc(t)}">Worksheet</button></li>`).join("")}</ul>
          <p class="muted" style="font-size:12.5px;margin:10px 0 0">Dates are placeholders built from today's date (sample timetable).</p>
        </section>
        <div style="display:flex;flex-direction:column;gap:16px">
          <section class="card pad" aria-labelledby="notes-h">
            <div class="row between"><h3 id="notes-h">Class notes</h3><span class="chip dim">Class-level only</span></div>
            <p class="muted" style="font-size:13px;margin:6px 0 10px">What worked, what stalled, roughly how many finished. No student names or work.</p>
            <textarea class="input" data-act="note" data-c="${c.id}" data-fk="note-${c.id}" aria-label="Class notes for ${esc(c.code)}" placeholder="e.g. Most finished Q1–4 in 10 min. Q5 (ladder) stalled — needed a diagram.">${esc(note)}</textarea>
            <div id="note-warn">${warn.map((x) => `<div class="warnline">⚠ ${esc(x)}</div>`).join("")}</div>
          </section>
          <section class="card pad" aria-labelledby="cr-h">
            <h3 id="cr-h" style="margin-bottom:8px">Saved for ${esc(c.code)}</h3>
            ${res.length ? `<div class="res-list">${res.map(resItemHTML).join("")}</div>` : `<p class="muted" style="margin:0">Nothing saved yet.</p>`}
          </section>
        </div>
      </div>`;
  }

  /* Privacy heuristic for free-text briefs and notes (prototype-grade). */
  const OK_WORDS = new Set(["Year", "Stage", "Mathematics", "Maths", "Advanced", "Standard", "Extension", "Pythagoras", "Pythagoras'", "NSW", "HSC", "NESA", "Term", "Week", "Period", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Keep", "Strong", "Mixed", "Most", "One", "The", "Use", "No", "Q1", "Calculators", "Make", "Include", "Focus", "Lots", "Some", "Short", "Real", "World"]);
  function privacyWarnings(t) {
    const out = [];
    if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(t)) out.push("That looks like an email address — keep notes and briefs class-level.");
    if (/\b0\d(?:[\s-]?\d){8}\b/.test(t)) out.push("That looks like a phone number.");
    const m = t.match(/\b([A-Z][a-z]+)\s+([A-Z][a-z]+)\b/g) || [];
    const names = m.filter((pair) => { const [a, b] = pair.split(/\s+/); return !OK_WORDS.has(a) && !OK_WORDS.has(b); });
    if (names.length) out.push(`“${names[0]}” might be a name. Describe the class, not individual students.`);
    return out;
  }

  /* ─────────────────────────── CREATE WORKSHEET ─────────────────────────── */
  function bankFor(cfg) {
    const key = D.topicBank[cfg.topic];
    if (key) return { bank: D.banks[key], exact: true };
    return { bank: D.banks[D.fallbackBankByYear[cfg.year]], exact: false };
  }
  function pickQuestions(cfg) {
    const { bank } = bankFor(cfg);
    const out = [];
    ["f", "c", "s"].forEach((lvl) => bank[lvl].slice(0, cfg.mix[lvl]).forEach((q) => out.push({ ...q, lvl })));
    return out;
  }
  const LVL = { f: "Foundation", c: "Core", s: "Stretch" };
  function wsTitle(cfg) { return cfg.title && cfg.title.trim() ? cfg.title.trim() : `${cfg.topic} — practice`; }
  function cfgKey(cfg) { const { updatedAt, revising, ...rest } = cfg; return JSON.stringify(rest); }

  function buildPrompt(cfg, html) {
    const mk = (s) => (html ? `<mark>${esc(s)}</mark>` : s);
    const c = cfg.classId ? classById(cfg.classId) : null;
    const mixParts = ["f", "c", "s"].filter((k) => cfg.mix[k]).map((k) => `${cfg.mix[k]} ${LVL[k].toLowerCase()}`);
    const lines = [
      "You're helping a NSW maths teacher write an original practice worksheet.",
      "",
      `Class: ${mk(`Year ${cfg.year} · ${cfg.course}`)}${c ? ` (${mk(c.code)})` : ""}`,
      `Topic: ${mk(cfg.topic)}`,
      `Title: ${mk(wsTitle(cfg))}`,
      `Questions: ${mk(String(cfg.count))} — ${mk(mixParts.join(", ") || "none")}`,
      `Format: ${mk("short original practice")} (not an exam simulation)`,
      `Class brief: ${cfg.brief.trim() ? mk(cfg.brief.trim()) : "none"}`,
      "",
      "Rules:",
      "- Write original questions. Don't copy textbook, past-paper or syllabus wording.",
      "- Order questions from foundation to stretch. No mark allocations.",
      `- ${cfg.solutions === "worked" ? "Give a worked solution for every question." : "Give the final answer for every question."}`,
      "- Put every answer in a SEPARATE teacher key after the student questions.",
      "  The student section must contain no answers and no hints that give answers away.",
      "- Write maths in LaTeX using \\( … \\).",
      "- Australian English, plain and friendly. Dollars as $, metric units.",
      "- Finish with a short checklist the teacher can use to check accuracy before printing.",
      "",
      "This is a draft for teacher review. The teacher has the final say.",
    ];
    return lines.join("\n");
  }

  function viewCreate(query) {
    // Prefill from a class/lesson link (#/create?class=8MAT1&topic=...)
    if (query.class && classById(query.class) && !query._applied) {
      const c = classById(query.class);
      const course = D.courses[c.year].includes(c.course) ? c.course : D.courses[c.year][0];
      const topicList = D.topics[course];
      const guess = topicList.includes(c.wsTopic) ? c.wsTopic : topicList[0];
      Object.assign(state.draft, { classId: c.id, year: c.year, course, topic: guess, title: query.topic || "", revising: null });
      save();
      history.replaceState(null, "", "#/create");
    }
    const cfg = state.draft;
    const topicsList = D.topics[cfg.course] || [];
    const sum = cfg.mix.f + cfg.mix.c + cfg.mix.s;
    const warn = privacyWarnings(cfg.brief);
    const revRes = cfg.revising ? state.resources.find((r) => r.id === cfg.revising) : null;
    const stale = ui.preview && cfgKey(ui.preview) !== cfgKey(cfg);
    const step = (n, title, done, body) => `<section class="card step ${done ? "done" : ""}" aria-labelledby="st${n}"><div class="step-head"><span class="step-n">${done ? "✓" : n}</span><h3 id="st${n}">${title}</h3></div>${body}</section>`;

    return `
      <div class="eyebrow">Create worksheet</div>
      <div class="row between wrap" style="margin-bottom:18px">
        <h1 class="display">${revRes ? `Revising <em>${esc(revRes.title)}</em>` : `A worksheet, <em>your way.</em>`}</h1>
        ${revRes ? `<div class="row"><span class="chip warn">Will save as v${revRes.versions.length + 1} — v${revRes.versions.length} stays as it was</span><button class="btn sm ghost" data-act="stop-revising">Start fresh instead</button></div>` : ""}
      </div>
      <div class="wizard">
        <div class="steps">
          ${step(1, "Who's it for", !!cfg.course, `
            <div class="field" style="margin-bottom:12px"><label for="w-class">Class (optional)</label>
              <select id="w-class" class="input" data-act="w-class" data-fk="w-class"><option value="">No class — just a year group</option>${D.classes.map((c) => `<option value="${c.id}" ${cfg.classId === c.id ? "selected" : ""}>${esc(c.code)} — ${esc(c.unit)}</option>`).join("")}</select></div>
            <div class="label" id="yr-l" style="margin-bottom:6px">Year</div>
            <div class="pills" role="group" aria-labelledby="yr-l" style="margin-bottom:12px">${[7, 8, 9, 10, 11, 12].map((y) => `<button class="pill" data-act="w-year" data-v="${y}" data-fk="yr-${y}" aria-pressed="${cfg.year === y}">Year ${y}</button>`).join("")}</div>
            <div class="label" id="co-l" style="margin-bottom:6px">Course</div>
            <div class="seg" role="group" aria-labelledby="co-l">${D.courses[cfg.year].map((co) => `<button data-act="w-course" data-v="${esc(co)}" data-fk="co-${slug(co)}" aria-pressed="${cfg.course === co}">${esc(co)}</button>`).join("")}</div>
            ${cfg.year >= 11 ? `<p class="muted" style="font-size:12.5px;margin:8px 0 0">Extension courses aren't in MAIT's curriculum library yet, so they're not offered.</p>` : ""}`)}
          ${step(2, "Topic", !!cfg.topic, `
            <div class="pills" role="group" aria-label="Topic" style="margin-bottom:12px">${topicsList.map((t) => `<button class="pill" data-act="w-topic" data-v="${esc(t)}" data-fk="tp-${slug(t)}" aria-pressed="${cfg.topic === t}">${esc(t)}</button>`).join("")}</div>
            <div class="field"><label for="w-title">Worksheet title</label><input id="w-title" class="input" data-act="w-title" data-fk="w-title" value="${esc(cfg.title)}" placeholder="${esc(cfg.topic)} — practice"></div>`)}
          ${step(3, "How many, how hard", sum === cfg.count, `
            <div class="row between wrap" style="margin-bottom:12px">
              <div class="stepper" role="group" aria-label="Number of questions"><span class="label" style="margin-right:6px">Questions</span>
                <button data-act="w-count" data-d="-1" data-fk="cnt-" aria-label="Fewer questions">−</button><output aria-live="polite">${cfg.count}</output><button data-act="w-count" data-d="1" data-fk="cnt+" aria-label="More questions">+</button></div>
              <div class="row" role="group" aria-label="Difficulty presets"><button class="btn sm ghost" data-act="w-preset" data-v="gentle">Gentle</button><button class="btn sm ghost" data-act="w-preset" data-v="balanced">Balanced</button><button class="btn sm ghost" data-act="w-preset" data-v="push">Push them</button></div>
            </div>
            <div class="mix">${["f", "c", "s"].map((k) => `<div class="m"><span class="label">${LVL[k]}</span><div class="stepper" role="group" aria-label="${LVL[k]} questions"><button data-act="w-mix" data-k="${k}" data-d="-1" data-fk="mx-${k}-" aria-label="Fewer ${LVL[k].toLowerCase()}">−</button><output>${cfg.mix[k]}</output><button data-act="w-mix" data-k="${k}" data-d="1" data-fk="mx-${k}+" aria-label="More ${LVL[k].toLowerCase()}">+</button></div></div>`).join("")}</div>
            <div class="mixbar" aria-hidden="true">${["f", "c", "s"].map((k) => `<i class="${k}" style="width:${(cfg.mix[k] / Math.max(1, cfg.count)) * 100}%"></i>`).join("")}</div>
            <div class="${sum === cfg.count ? "muted" : "warnline"}" style="font-size:12.5px;margin-top:8px" aria-live="polite">${sum === cfg.count ? `Mix adds up to ${cfg.count}. Up to 3 per level in this prototype.` : `⚠ Mix adds up to ${sum}, not ${cfg.count}. Adjust a level or pick a preset.`}</div>`)}
          ${step(4, "Format and answers", true, `
            <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px" role="radiogroup" aria-label="Format">
              <div class="opt" role="radio" aria-checked="true" tabindex="0"><span class="dot"></span><div><div class="o-t">Short original practice</div><div class="o-s">Fresh questions in your class's style. No claims about exam format.</div></div></div>
              <div class="opt" role="radio" aria-checked="false" aria-disabled="true" tabindex="-1"><span class="dot"></span><div><div class="o-t">Current-format exam simulation <span class="chip dim" style="margin-left:4px">Not yet</span></div><div class="o-s">Needs a verified, dated exam blueprint before MAIT can claim it matches the real paper.</div></div></div>
            </div>
            <div class="lock" style="margin-bottom:12px">${icon.check.replace("<svg", '<svg width="16" height="16"')}<div><b>Separate teacher key — always on.</b> Answers only ever go in the teacher copy. The student copy is built without them.</div></div>
            <div class="label" id="sol-l" style="margin-bottom:6px">In the teacher key</div>
            <div class="seg" role="group" aria-labelledby="sol-l"><button data-act="w-sol" data-v="worked" data-fk="sol-w" aria-pressed="${cfg.solutions === "worked"}">Worked solutions</button><button data-act="w-sol" data-v="answers" data-fk="sol-a" aria-pressed="${cfg.solutions === "answers"}">Final answers only</button></div>`)}
          ${step(5, "Class brief (optional)", true, `
            <div class="field"><label for="w-brief">Anything the AI should know about this class</label>
              <textarea id="w-brief" class="input" data-act="w-brief" data-fk="w-brief" placeholder="e.g. Mixed ability, lots of EAL/D students — keep wording short. Calculators allowed.">${esc(cfg.brief)}</textarea></div>
            <div id="brief-warn">${warn.map((x) => `<div class="warnline">⚠ ${esc(x)}</div>`).join("")}</div>
            <p class="muted" style="font-size:12.5px;margin:8px 0 0">Describe the class, never individual students. No names, no student work.</p>`)}
        </div>

        <div class="print-root-col"><div class="sticky">
          <section class="card pad no-print" aria-labelledby="req-h">
            <div class="row between wrap" style="margin-bottom:10px"><div class="row"><h3 id="req-h">The request</h3><span class="chip dim">Live</span></div>
              <div class="row"><button class="btn sm" data-act="copy-prompt">${icon.copy} Copy</button><button class="btn sm" data-act="download-prompt">${icon.down} Download</button></div></div>
            <div class="prompt" id="prompt" tabindex="0" aria-label="Request preview">${buildPrompt(cfg, true)}</div>
            <div class="row between wrap" style="margin-top:12px">
              <span class="muted" style="font-size:12.5px">${cfg.updatedAt ? `Draft saved ${esc(cfg.updatedAt)} · this browser` : "Draft saves as you go · this browser"}</span>
              <button class="btn primary" data-act="draft-ws" ${sum !== cfg.count ? "disabled" : ""}>${icon.spark} ${ui.preview ? "Redraft sample" : "Draft sample worksheet"}</button>
            </div>
          </section>
          ${previewBlock(cfg, stale, revRes)}
        </div></div>
      </div>`;
  }

  function previewBlock(cfg, stale, revRes) {
    if (ui.drafting) return `<div class="shimmer no-print" role="status">Drafting a sample…</div>`;
    if (!ui.preview) return `<div class="card empty no-print">Your sample worksheet appears here.<br><span style="font-size:12.5px">In this prototype the sample comes from a hand-written bank, so you can see exactly how student and teacher copies differ.</span></div>`;
    const p = ui.preview;
    const { exact, bank } = bankFor(p);
    return `
      <div class="row between wrap no-print">
        <div class="seg" role="group" aria-label="Which copy">
          <button data-act="copy-mode" data-v="student" data-fk="cm-s" aria-pressed="${ui.previewCopy === "student"}">Student copy</button>
          <button data-act="copy-mode" data-v="teacher" data-fk="cm-t" aria-pressed="${ui.previewCopy === "teacher"}">Teacher copy</button></div>
        <span class="copy-check" id="copy-check" aria-live="polite"></span>
      </div>
      ${stale ? `<div class="warnline no-print">⚠ You've changed the request since this sample was drafted. Redraft to update it.</div>` : ""}
      ${!exact ? `<div class="warnline no-print">ⓘ No sample written for “${esc(p.topic)}” yet — showing the ${esc(bank.label)} sample. The real product drafts your topic.</div>` : ""}
      <div class="paper-wrap">${paperHTML(p, ui.previewCopy)}</div>
      <div class="card pad no-print">
        <div class="row wrap" style="gap:8px">
          <input class="input grow" style="min-width:180px;width:auto" data-act="save-note" data-fk="save-note" value="${esc(ui.saveNote)}" placeholder="${revRes ? "What changed in this version?" : "Note for this version (optional)"}" aria-label="Version note">
          <button class="btn approve" data-act="save-ws">${icon.save} ${revRes ? `Save as v${revRes.versions.length + 1}` : "Save to My resources"}</button>
          <button class="btn" data-act="print">${icon.print} Print ${ui.previewCopy} copy</button>
        </div>
      </div>`;
  }

  /* The ONE place a worksheet is rendered. Student copies are built without answers — not hidden, absent. */
  function paperHTML(cfg, copy, meta = {}) {
    const qs = pickQuestions(cfg);
    const teacher = copy === "teacher";
    const c = cfg.classId ? classById(cfg.classId) : null;
    return `<article class="paper" data-copy="${copy}" aria-label="${teacher ? "Teacher" : "Student"} copy of ${esc(wsTitle(cfg))}">
      <div class="watermark" aria-hidden="true"><span>AI draft — teacher to review</span></div>
      ${teacher ? `<div class="teacher-banner"><span>TEACHER COPY — answers inside. Don't hand out.</span><span>${esc(D.teacher.name)}</span></div>` : ""}
      <div class="p-head">
        <div><div class="p-title">${esc(wsTitle(cfg))}</div><div class="p-sub">Year ${cfg.year} · ${esc(cfg.course)}${c ? ` · ${esc(c.code)}` : ""} · ${cfg.count} questions</div></div>
        ${teacher ? `<div class="p-fields">Key: ${cfg.solutions === "worked" ? "worked solutions" : "final answers"}</div>` : `<div class="p-fields">Name ______________________<br>Date ____________</div>`}
      </div>
      <div class="p-draftline"><span>AI DRAFT — TEACHER TO REVIEW</span><span>${meta.version ? `v${meta.version} · ` : ""}${esc(D.teacher.school)}</span></div>
      <ol>${qs.map((q, i) => `<li><span class="n">${i + 1}</span><div><div>${q.q}${teacher ? `<span class="lvl">${LVL[q.lvl]}</span>` : ""}</div>
        ${teacher ? `<div class="key" data-answer="1"><b>${cfg.solutions === "worked" ? "Solution" : "Answer"}:</b> ${cfg.solutions === "worked" ? q.a : finalOnly(q.a)}</div>` : `<div class="lines" aria-hidden="true"></div>`}
      </div></li>`).join("")}</ol>
      <div class="p-foot"><span>${teacher ? "Check every answer before use." : "Show your working."}</span><span>Made with MAIT · sample</span></div>
    </article>`;
  }
  function finalOnly(a) {
    // Prefer the bolded final answer; otherwise from the last maths expression to the end.
    const b = a.match(/<strong>(.*?)<\/strong>/);
    if (b) return b[1];
    const i = a.lastIndexOf("\\(");
    return i > 0 ? a.slice(i) : a;
  }
  function warmupPaperHTML(res, ver, copy) {
    const teacher = copy === "teacher";
    const c = classById(res.classId);
    return `<article class="paper" data-copy="${copy}" aria-label="${teacher ? "Teacher" : "Student"} copy of ${esc(res.title)}">
      <div class="watermark" aria-hidden="true"><span>AI draft — teacher to review</span></div>
      ${teacher ? `<div class="teacher-banner"><span>TEACHER COPY — answers inside. Don't hand out.</span><span>${esc(D.teacher.name)}</span></div>` : ""}
      <div class="p-head"><div><div class="p-title">${esc(res.title)}</div><div class="p-sub">Warm-up · ${c ? esc(c.code) : ""} · 3 questions</div></div>${teacher ? "" : `<div class="p-fields">Name ______________________</div>`}</div>
      <div class="p-draftline"><span>AI DRAFT — TEACHER TO REVIEW</span><span>v${ver.v}</span></div>
      <ol>${ver.questions.map((id, i) => { const q = Q[id]; return `<li><span class="n">${i + 1}</span><div><div>${q.q}</div>${teacher ? `<div class="key" data-answer="1"><b>Answer:</b> ${q.a}</div>` : `<div class="lines" aria-hidden="true"></div>`}</div></li>`; }).join("")}</ol>
      <div class="p-foot"><span>${teacher ? "Check every answer before use." : "Show your working."}</span><span>Made with MAIT · sample</span></div>
    </article>`;
  }
  // Belt-and-braces: count answers actually present in the DOM of a student copy.
  function runCopyCheck() {
    const el = $("#copy-check"); const paper = $(".paper");
    if (!el || !paper) return;
    const n = paper.querySelectorAll('[data-answer], .key, .answer').length;
    if (paper.dataset.copy === "student") {
      el.className = "copy-check " + (n === 0 ? "ok" : "bad");
      el.textContent = n === 0 ? "✓ Student copy: 0 answers" : `✗ ${n} answers found — don't print`;
    } else { el.className = "copy-check"; el.textContent = `Teacher copy: ${n} answers · keep private`; }
  }

  function updateLivePrompt() {
    const p = $("#prompt"); if (p) p.innerHTML = buildPrompt(state.draft, true);
  }
  function touchDraft() { state.draft.updatedAt = fmt12(nowHHMM()); save(); }
  function applyPreset(v) {
    const n = state.draft.count;
    const presets = { gentle: [0.5, 0.35, 0.15], balanced: [0.34, 0.4, 0.26], push: [0.15, 0.4, 0.45] }[v];
    let f = Math.round(n * presets[0]), s = Math.round(n * presets[2]);
    f = Math.min(3, f); s = Math.min(3, s);
    let c = n - f - s;
    while (c > 3) { if (f < 3) { f++; c--; } else if (s < 3) { s++; c--; } else break; }
    while (c < 0) { if (s > 0) { s--; c++; } else { f--; c++; } }
    state.draft.mix = { f, c, s };
  }

  /* ─────────────────────────── MY RESOURCES ─────────────────────────── */
  function resItemHTML(r, current) {
    const c = classById(r.classId);
    const latest = r.versions[r.versions.length - 1];
    return `<a class="res-item" href="#/resources/${r.id}" aria-current="${current === r.id}">
      <span class="ic" aria-hidden="true">${r.type === "warmup" ? "WU" : "WS"}</span>
      <span><span class="rt">${esc(r.title)}</span><br><span class="rs">${r.type === "warmup" ? "Warm-up" : "Worksheet"} · ${c ? esc(c.code) : "No class"} · updated ${esc(latest.date)}</span></span>
      <span class="chip ${r.archived ? "dim" : ""}">v${latest.v}</span></a>`;
  }
  function viewResources(id, query) {
    const list = state.resources
      .filter((r) => (ui.resFilter === "archived" ? r.archived : !r.archived))
      .filter((r) => ui.resType === "all" || r.type === ui.resType)
      .filter((r) => !ui.resQuery || (r.title + " " + (classById(r.classId) || {}).code).toLowerCase().includes(ui.resQuery.toLowerCase()));
    const sel = id ? state.resources.find((r) => r.id === id) : null;
    return `
      <div class="eyebrow">My resources</div>
      <div class="row between wrap" style="margin-bottom:18px"><h1 class="display">Everything you've <em>made.</em></h1>
        <a class="btn primary" href="#/create" data-act="new-worksheet">${icon.spark} New worksheet</a></div>
      <div class="res-layout">
        <section class="no-print" aria-label="Resource list">
          <div class="row wrap" style="margin-bottom:12px">
            <div class="seg" role="group" aria-label="Show"><button data-act="rf" data-v="active" data-fk="rf-a" aria-pressed="${ui.resFilter === "active"}">Active</button><button data-act="rf" data-v="archived" data-fk="rf-r" aria-pressed="${ui.resFilter === "archived"}">Archived</button></div>
            <div class="seg" role="group" aria-label="Type"><button data-act="rt" data-v="all" data-fk="rt-all" aria-pressed="${ui.resType === "all"}">All</button><button data-act="rt" data-v="worksheet" data-fk="rt-ws" aria-pressed="${ui.resType === "worksheet"}">Worksheets</button><button data-act="rt" data-v="warmup" data-fk="rt-wu" aria-pressed="${ui.resType === "warmup"}">Warm-ups</button></div>
          </div>
          <input class="input" style="margin-bottom:12px" data-act="rq" data-fk="rq" value="${esc(ui.resQuery)}" placeholder="Search by title or class" aria-label="Search resources">
          <div class="res-list" id="res-list">${list.length ? list.map((r) => resItemHTML(r, id)).join("") : `<div class="card empty">${ui.resFilter === "archived" ? "Nothing archived." : "Nothing here yet."}</div>`}</div>
        </section>
        <div class="print-root-col">${sel ? resDetail(sel, query) : `<div class="card empty no-print">Pick something on the left to see its versions.</div>`}</div>
      </div>`;
  }
  function resDetail(r, query) {
    const c = classById(r.classId);
    const viewV = Number(query.v) || r.versions[r.versions.length - 1].v;
    const ver = r.versions.find((v) => v.v === viewV) || r.versions[r.versions.length - 1];
    const isLatest = ver.v === r.versions[r.versions.length - 1].v;
    return `<div class="sticky">
      <section class="card pad no-print">
        <div class="row between wrap" style="gap:10px">
          <div><div class="eyebrow">${r.type === "warmup" ? "Warm-up" : "Worksheet"} · ${c ? esc(c.code) : "No class"}${r.archived ? " · archived" : ""}</div><h2 style="margin-top:4px">${esc(r.title)}</h2></div>
          <div class="row wrap">
            ${r.type === "worksheet" ? `<button class="btn sm" data-act="revise" data-r="${r.id}" data-v="${ver.v}">Revise → v${r.versions.length + 1}</button>` : `<button class="btn sm" data-act="use-today" data-r="${r.id}" data-v="${ver.v}">Use on Today</button>`}
            <button class="btn sm" data-act="dup" data-r="${r.id}" data-v="${ver.v}">Duplicate</button>
            <button class="btn sm ghost" data-act="archive" data-r="${r.id}">${r.archived ? "Restore" : "Archive"}</button>
          </div>
        </div>
        <div class="divider"></div>
        <div class="label" style="margin-bottom:10px">Revision history <span class="muted">· each version is kept as it was</span></div>
        <ol class="vtl">${r.versions.slice().reverse().map((v) => `<li class="${v.v === r.versions[r.versions.length - 1].v ? "cur" : ""} ${v.v === ver.v ? "viewing" : ""}"><span class="vdot" aria-hidden="true"></span>
          <button class="vbtn" data-act="view-v" data-r="${r.id}" data-v="${v.v}" aria-current="${v.v === ver.v}"><span class="mono" style="font-weight:600">v${v.v}</span> <span class="muted mono" style="font-size:12px">· ${esc(v.date)}${v.v === r.versions[r.versions.length - 1].v ? " · latest" : ""}</span><br><span style="font-size:13.5px;color:var(--ink-2)">${v.note}</span></button></li>`).join("")}</ol>
      </section>
      <div class="row between wrap no-print">
        <div class="seg" role="group" aria-label="Which copy"><button data-act="rcopy" data-v="student" data-fk="rc-s" aria-pressed="${ui.resCopy === "student"}">Student copy</button><button data-act="rcopy" data-v="teacher" data-fk="rc-t" aria-pressed="${ui.resCopy === "teacher"}">Teacher copy</button></div>
        <div class="row"><span class="copy-check" id="copy-check"></span><button class="btn sm" data-act="print">${icon.print} Print</button></div>
      </div>
      ${!isLatest ? `<div class="warnline no-print">Viewing an older version (v${ver.v}). It stays exactly as it was.</div>` : ""}
      <div class="paper-wrap">${r.type === "warmup" ? warmupPaperHTML(r, ver, ui.resCopy) : paperHTML(ver.config, ui.resCopy, { version: ver.v })}</div>
    </div>`;
  }

  /* ─────────────────────────── SETTINGS ─────────────────────────── */
  function avgOpen() { const m = D.sampleOpenTimes.map(toMin); return m.reduce((a, b) => a + b, 0) / m.length; }
  function learntTime() { return fromMin(Math.round(avgOpen() - 10)); }
  function effectiveSendTime() {
    const s = state.settings;
    if (!s.learn) return s.briefTime;
    return toMin(learntTime()) < toMin(s.briefTime) ? learntTime() : s.briefTime;
  }
  function viewSettings() {
    const s = state.settings;
    const lo = toMin("06:30"), hi = toMin("08:00");
    const pct = (hhmm) => ((toMin(hhmm) - lo) / (hi - lo)) * 100;
    const eff = effectiveSendTime();
    return `
      <div class="eyebrow">Settings</div>
      <h1 class="display" style="margin-bottom:18px">Make it <em>fit your mornings.</em></h1>
      <div class="settings stagger">
        <section class="card pad" aria-labelledby="mb-h">
          <h2 id="mb-h" style="font-size:24px;margin-bottom:6px">Morning brief</h2>
          <div class="set-row"><div><div class="st"><label for="s-time">Send my brief at</label></div><div class="ss">The latest it will ever arrive on a school day.</div></div>
            <input id="s-time" type="time" class="input" style="width:auto" value="${esc(s.briefTime)}" data-act="s-time" data-fk="s-time" step="300"></div>
          <div class="set-row"><div><div class="st" id="learn-l">Learn from my habits</div>
              <div class="ss">MAIT notices what time you usually open your brief and sends it about 10 minutes before that, so it's sitting at the top of your inbox when you sit down. It only looks at <b>when</b> you open it — not what you read or click. It never sends later than the time above. Turn it off and it goes back to your set time.</div></div>
            <button class="switch" role="switch" aria-checked="${s.learn}" aria-labelledby="learn-l" data-act="s-learn" data-fk="s-learn"></button></div>
          <div class="habit" aria-label="Habit summary">
            <div class="row between wrap"><span class="label">When you've opened it lately</span><span class="sample-tag">Sample data</span></div>
            <div class="habit-strip" role="img" aria-label="Opened between ${fmt12(fromMin(Math.min(...D.sampleOpenTimes.map(toMin))))} and ${fmt12(fromMin(Math.max(...D.sampleOpenTimes.map(toMin))))} on the last 10 school days. Brief sends at ${fmt12(eff)}.">
              ${D.sampleOpenTimes.map((t, i) => `<i style="left:${pct(t)}%;top:${30 + (i % 3) * 20}%"></i>`).join("")}
              <div class="sendmark" style="left:${pct(eff)}%"><span>sends ${fmt12(eff)}</span></div>
            </div>
            <div class="habit-axis"><span>6:30</span><span>7:00</span><span>7:30</span><span>8:00</span></div>
            <p class="muted" style="font-size:13px;margin:10px 0 0">You open it around <b style="color:var(--ink)">${fmt12(fromMin(Math.round(avgOpen())))}</b> on average. ${s.learn ? `So it's arriving at <b style="color:var(--cyan)">${fmt12(eff)}</b>.` : `With this on, it would arrive at <b>${fmt12(toMin(learntTime()) < toMin(s.briefTime) ? learntTime() : s.briefTime)}</b>. Right now it arrives at ${fmt12(s.briefTime)}.`}</p>
          </div>
          <div class="set-row"><div><div class="st" id="sd-l">School days only</div><div class="ss">No brief on weekends, holidays or pupil-free days.</div></div>
            <button class="switch" role="switch" aria-checked="${s.schoolDaysOnly}" aria-labelledby="sd-l" data-act="s-toggle" data-k="schoolDaysOnly"></button></div>
          <div class="set-row"><div><div class="st" id="ir-l">Include a real-world video idea</div><div class="ss">One per class, as a YouTube search. Always marked "not checked yet" until you check it.</div></div>
            <button class="switch" role="switch" aria-checked="${s.includeResource}" aria-labelledby="ir-l" data-act="s-toggle" data-k="includeResource"></button></div>
          <div class="set-row"><div><div class="st">Sent to</div><div class="ss">${esc(D.teacher.email)} · <span class="proto-tag" style="font-size:9.5px">Prototype — nothing is sent</span></div></div></div>
        </section>

        <section class="card pad" aria-labelledby="wc-h">
          <h2 id="wc-h" style="font-size:24px;margin-bottom:6px">Which classes get warm-ups</h2>
          <p class="muted" style="font-size:13.5px;margin:0 0 12px">Turn off any class where you've already got a routine.</p>
          <div class="class-toggles">${D.classes.map((c) => `<label><button class="switch" role="switch" aria-checked="${!!s.warmupClasses[c.id]}" data-act="s-class" data-c="${c.id}" aria-label="Warm-ups for ${esc(c.code)}"></button><span><span class="mono" style="font-weight:600">${esc(c.code)}</span><br><span class="muted" style="font-size:12.5px">${esc(c.unit)}</span></span></label>`).join("")}</div>
        </section>

        <section class="card pad" aria-labelledby="cf-h">
          <h2 id="cf-h" style="font-size:24px;margin-bottom:6px">Curriculum</h2>
          <p class="muted" style="font-size:13.5px;margin:0 0 12px">What MAIT writes questions against.</p>
          <div class="fw" role="radiogroup" aria-label="Curriculum framework">
            <div class="opt" role="radio" aria-checked="true" tabindex="0"><span class="dot"></span><div><div class="o-t">NSW — NESA <span class="chip ok" style="margin-left:4px">Active</span></div><div class="o-s">Stage 4, Stage 5, Standard and Advanced. Extension isn't in the library yet.</div></div></div>
            <div class="opt" role="radio" aria-checked="false" aria-disabled="true" tabindex="-1"><span class="dot"></span><div><div class="o-t">IB Mathematics <span class="chip dim" style="margin-left:4px">Coming soon</span></div><div class="o-s">Not in MAIT's curriculum library yet, so it can't be picked.</div></div></div>
          </div>
        </section>

        <section class="card pad" aria-labelledby="pd-h">
          <h2 id="pd-h" style="font-size:24px;margin-bottom:6px">Prototype data</h2>
          <p class="muted" style="font-size:13.5px;margin:0 0 12px">Everything lives in this browser's storage. Reset puts the sample back.</p>
          <button class="btn" data-act="reset">Reset sample data</button>
        </section>
      </div>`;
  }

  /* ─────────────────────────── events ─────────────────────────── */
  function download(name, text) {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) {
      const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch (_) {}
      ta.remove(); return ok;
    }
  }
  const stamp = () => fmtDate(new Date());

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-act]");
    if (!t) return;
    const act = t.dataset.act, cid = t.dataset.c;
    const w = cid ? state.warmups[cid] : null;
    switch (act) {
      case "approve": w.status = "approved"; w.approvedAt = fmt12(nowHHMM()); save(); render(); toast(`${classById(cid).code} approved. Ready for the board.`); break;
      case "unapprove": w.status = "pending"; w.approvedAt = null; save(); render(); break;
      case "skip": { const prev = w.status; w.status = "skipped"; save(); render(); toast(`Skipped ${classById(cid).code} for today.`, { undo: () => { w.status = prev; save(); render(); } }); break; }
      case "unskip": w.status = "pending"; save(); render(); break;
      case "reveal": { const k = `${cid}:${t.dataset.q}`; ui.revealed[k] = !ui.revealed[k]; render(); break; }
      case "swap": swapQuestion(cid, Number(t.dataset.i)); break;
      case "res-check": w.resChecked = !w.resChecked; save(); render(); break;
      case "res-next": w.resIdx++; w.resChecked = false; save(); render(); toast("Here's another idea. Still a search — check it first."); break;
      case "projector":
        if (w.status !== "approved") toast("Heads up: you haven't approved this one yet. The board shows it as an AI draft.");
        openProjector(cid); break;
      case "p-close": closeOverlay(); break;
      case "p-next": ui.projector.idx++; ui.projector.reveal = false; renderProjector(); break;
      case "p-prev": ui.projector.idx--; ui.projector.reveal = false; renderProjector(); break;
      case "p-reveal": ui.projector.reveal = !ui.projector.reveal; renderProjector(); break;
      case "p-grid": ui.projector.grid = !ui.projector.grid; ui.projector.reveal = false; renderProjector(); break;
      case "p-timer": toggleTimer(); break;
      case "email-preview": emailPreview(); break;
      case "modal-close": closeOverlay(); break;
      case "modal-close-back": if (e.target === t) closeOverlay(); break;
      case "save-warmup": {
        const c = classById(cid);
        const existing = state.resources.find((r) => r.type === "warmup" && r.classId === cid && !r.archived && r.title === `${c.todayFocus} warm-up`);
        if (existing) {
          const last = existing.versions[existing.versions.length - 1];
          if (JSON.stringify(last.questions) === JSON.stringify(w.qids)) { toast("Already saved — no changes since the last version."); break; }
          existing.versions.push({ v: last.v + 1, date: stamp(), note: "Updated from the morning brief.", questions: w.qids.slice() });
          save(); toast(`Saved as v${last.v + 1}.`, { link: { href: `#/resources/${existing.id}`, label: "Open" } });
        } else {
          const id = "r" + Date.now();
          state.resources.unshift({ id, type: "warmup", title: `${c.todayFocus} warm-up`, classId: cid, archived: false, versions: [{ v: 1, date: stamp(), note: "From the morning brief, approved by you.", questions: w.qids.slice() }] });
          save(); toast("Saved to My resources.", { link: { href: `#/resources/${id}`, label: "Open" } });
        }
        break;
      }
      case "goto-slot": e.preventDefault(); location.hash = "#/today"; setTimeout(() => { const el = $(`#slot-${cid}`); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60); break;
      case "cov": {
        const name = t.dataset.t; const c = classById(cid);
        const cur = coverageFor(c).find((x) => x[0] === name)[1];
        state.coverage[cid] = { ...(state.coverage[cid] || {}), [name]: COV_NEXT[cur] };
        save(); render(); break;
      }
      case "ws-for": { e.preventDefault(); const topic = t.dataset.topic; location.hash = `#/create?class=${encodeURIComponent(cid)}${topic ? `&topic=${encodeURIComponent(topic)}` : ""}`; ui.preview = null; break; }
      case "new-worksheet": {
        if (state.draft.revising) { state.draft.revising = null; save(); }
        break; // follow the link
      }
      case "continue": break;
      /* wizard */
      case "w-year": {
        const y = Number(t.dataset.v); const d = state.draft;
        d.year = y; if (!D.courses[y].includes(d.course)) d.course = D.courses[y][D.courses[y].length - 1];
        if (!D.topics[d.course].includes(d.topic)) d.topic = D.topics[d.course][0];
        if (d.classId && classById(d.classId).year !== y) d.classId = "";
        touchDraft(); render(); break;
      }
      case "w-course": { const d = state.draft; d.course = t.dataset.v; if (!D.topics[d.course].includes(d.topic)) d.topic = D.topics[d.course][0]; touchDraft(); render(); break; }
      case "w-topic": state.draft.topic = t.dataset.v; touchDraft(); render(); break;
      case "w-count": { const d = state.draft; d.count = Math.max(3, Math.min(9, d.count + Number(t.dataset.d))); applyPreset("balanced"); touchDraft(); render(); break; }
      case "w-mix": { const d = state.draft, k = t.dataset.k; d.mix[k] = Math.max(0, Math.min(3, d.mix[k] + Number(t.dataset.d))); const s = d.mix.f + d.mix.c + d.mix.s; if (s >= 3 && s <= 9) d.count = s; touchDraft(); render(); break; }
      case "w-preset": applyPreset(t.dataset.v); touchDraft(); render(); break;
      case "w-sol": state.draft.solutions = t.dataset.v; touchDraft(); render(); break;
      case "stop-revising": state.draft.revising = null; touchDraft(); render(); break;
      case "copy-prompt": copyText(buildPrompt(state.draft, false)).then((ok) => toast(ok ? "Request copied. Paste it into your AI, then check everything it gives back." : "Couldn't copy here — use Download instead.")); break;
      case "download-prompt": download(`mait-request-year${state.draft.year}-${slug(state.draft.topic)}.txt`, buildPrompt(state.draft, false)); toast("Request downloaded."); break;
      case "draft-ws": ui.drafting = true; render(); setTimeout(() => { ui.drafting = false; ui.preview = clone(state.draft); ui.previewCopy = "student"; render(); }, 900); break;
      case "copy-mode": ui.previewCopy = t.dataset.v; render(); break;
      case "print": window.print(); break;
      case "save-ws": {
        const cfg = clone(ui.preview); delete cfg.revising; delete cfg.updatedAt;
        const note = ui.saveNote.trim();
        const revId = state.draft.revising;
        const res = revId && state.resources.find((r) => r.id === revId);
        if (res) {
          const v = res.versions.length + 1;
          res.versions.push({ v, date: stamp(), note: esc(note || "Revised in the worksheet maker."), config: cfg });
          res.title = wsTitle(cfg); res.archived = false;
          state.draft.revising = null; ui.saveNote = ""; save(true); render();
          toast(`Saved as v${v}. v${v - 1} is still there, unchanged.`, { link: { href: `#/resources/${res.id}`, label: "Open" } });
        } else {
          const id = "r" + Date.now();
          state.resources.unshift({ id, type: "worksheet", title: wsTitle(cfg), classId: cfg.classId || "", archived: false, versions: [{ v: 1, date: stamp(), note: esc(note || "First draft from the worksheet maker."), config: cfg }] });
          ui.saveNote = ""; save(true); render();
          toast("Saved to My resources as v1.", { link: { href: `#/resources/${id}`, label: "Open" } });
        }
        break;
      }
      /* resources */
      case "rf": ui.resFilter = t.dataset.v; render(); break;
      case "rt": ui.resType = t.dataset.v; render(); break;
      case "rcopy": ui.resCopy = t.dataset.v; render(); break;
      case "view-v": location.hash = `#/resources/${t.dataset.r}?v=${t.dataset.v}`; break;
      case "revise": {
        const r = state.resources.find((x) => x.id === t.dataset.r);
        const ver = r.versions.find((v) => v.v === Number(t.dataset.v));
        state.draft = { ...clone(ver.config), title: r.title, revising: r.id, updatedAt: fmt12(nowHHMM()) };
        ui.preview = null; ui.saveNote = ""; save(true);
        location.hash = "#/create";
        toast(`Editing a copy of v${ver.v}. Saving makes v${r.versions.length + 1}.`);
        break;
      }
      case "dup": {
        const r = state.resources.find((x) => x.id === t.dataset.r);
        const ver = clone(r.versions.find((v) => v.v === Number(t.dataset.v)));
        const id = "r" + Date.now();
        state.resources.unshift({ id, type: r.type, title: `Copy of ${r.title}`, classId: r.classId, archived: false, versions: [{ ...ver, v: 1, date: stamp(), note: `Duplicated from “${esc(r.title)}” v${ver.v}.` }] });
        ui.resFilter = "active"; save(true); location.hash = `#/resources/${id}`;
        toast("Duplicated. The original hasn't changed.");
        break;
      }
      case "archive": {
        const r = state.resources.find((x) => x.id === t.dataset.r);
        r.archived = !r.archived; save(true);
        ui.resFilter = r.archived ? "archived" : "active";
        render();
        toast(r.archived ? "Archived. Find it under Archived." : "Restored to Active.", { undo: () => { r.archived = !r.archived; ui.resFilter = r.archived ? "archived" : "active"; save(true); render(); } });
        break;
      }
      case "use-today": {
        const r = state.resources.find((x) => x.id === t.dataset.r);
        const ver = r.versions.find((v) => v.v === Number(t.dataset.v));
        const ww = state.warmups[r.classId];
        ww.qids = ver.questions.slice(); ww.status = "pending"; ww.approvedAt = null; save(true);
        location.hash = "#/today";
        toast(`Loaded into today's ${classById(r.classId).code} warm-up. Give it a final look.`);
        break;
      }
      /* settings */
      case "s-learn": state.settings.learn = !state.settings.learn; save(); render(); break;
      case "s-toggle": state.settings[t.dataset.k] = !state.settings[t.dataset.k]; save(); render(); break;
      case "s-class": e.preventDefault(); state.settings.warmupClasses[cid] = !state.settings.warmupClasses[cid]; save(); render(); break;
      case "reset":
        if (confirm("Reset all prototype data back to the sample? Your saved resources and changes in this browser will go.")) {
          localStorage.removeItem(LS_KEY); state = defaultState(); ui.preview = null; ui.revealed = {}; render(); toast("Sample data restored.");
        }
        break;
      case "conflict-load": state = load() || defaultState(); ui.conflict = false; renderConflict(); render(); break;
      case "conflict-keep": ui.conflict = false; renderConflict(); save(true); break;
    }
  });

  document.addEventListener("input", (e) => {
    const t = e.target, act = t.dataset && t.dataset.act;
    if (!act) return;
    if (act === "w-title") { state.draft.title = t.value; touchDraft(); updateLivePrompt(); }
    if (act === "w-brief") {
      state.draft.brief = t.value; touchDraft(); updateLivePrompt();
      $("#brief-warn").innerHTML = privacyWarnings(t.value).map((x) => `<div class="warnline">⚠ ${esc(x)}</div>`).join("");
    }
    if (act === "note") {
      state.notes[t.dataset.c] = t.value; save();
      $("#note-warn").innerHTML = privacyWarnings(t.value).map((x) => `<div class="warnline">⚠ ${esc(x)}</div>`).join("");
    }
    if (act === "save-note") ui.saveNote = t.value;
    if (act === "rq") { ui.resQuery = t.value; const id = route().id; const list = $("#res-list"); const tmp = document.createElement("div"); tmp.innerHTML = viewResources(id, route().query); list.innerHTML = tmp.querySelector("#res-list").innerHTML; }
  });
  document.addEventListener("change", (e) => {
    const t = e.target, act = t.dataset && t.dataset.act;
    if (act === "w-class") {
      const d = state.draft; d.classId = t.value;
      if (t.value) { const c = classById(t.value); d.year = c.year; d.course = D.courses[c.year].includes(c.course) ? c.course : D.courses[c.year][0]; if (!D.topics[d.course].includes(d.topic)) d.topic = D.topics[d.course][0]; }
      touchDraft(); render();
    }
    if (act === "s-time") { if (t.value) { state.settings.briefTime = t.value; save(); render(); } }
  });

  document.addEventListener("keydown", (e) => {
    if (ui.projector) { if (projectorKey(e)) { e.preventDefault(); } return; }
    if (e.key === "Escape" && $("#overlay").innerHTML) { closeOverlay(); return; }
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    const map = { 1: "today", 2: "classes", 3: "create", 4: "resources", 5: "settings" };
    if (map[e.key]) { location.hash = "#/" + map[e.key]; }
  });

  document.addEventListener("DOMContentLoaded", () => {
    if (!location.hash) history.replaceState(null, "", "#/today");
    render();
  });
  // Expose a tiny hook for tests/debugging.
  window.__MAIT_TEACHER__ = { state: () => state, ui, paperHTML, warmupPaperHTML, buildPrompt, pickQuestions, privacyWarnings, finalOnly, effectiveSendTime, views: { viewToday, viewClasses, viewClass, viewCreate, viewResources, viewSettings } };
})();
