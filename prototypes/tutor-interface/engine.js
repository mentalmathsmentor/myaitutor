/*
 * MAIT Tutor V1 prototype — session engine (pure logic, no DOM).
 * Deck building, in-session modifiers + command bar (canned), question_log writes,
 * simulated Flash-Lite extraction → proposals, explicit-assertion commit, parent report,
 * and the R2 pseudonymisation middleware shape.
 *
 * Everything an LLM would do in production is SIMULATED here with deterministic rules
 * over the sample bank so Darra can feel the loop. Swap points are marked "PROD:".
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./mastery.js'));
  else root.MAITEngine = factory(root.MAITMastery);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (M) {
  'use strict';

  let D = null; // data module, bound by seedState
  let idCounter = 0;
  const uid = (p) => p + '_' + Date.now().toString(36) + (idCounter++).toString(36);

  // ------------------------------------------------------------ state
  function seedState(data) {
    D = data;
    const qById = indexBank(data);
    const st = {
      version: 3,
      today: data.DEMO_TODAY,
      students: data.STUDENTS.map((s) => Object.assign({}, s)),
      sessions: data.SESSIONS.map((s) => Object.assign({}, s)),
      topic_mastery: data.MASTERY.map((m) => Object.assign({}, m, { streak_sessions: m.streak_sessions.slice() })),
      question_log: data.QLOG.map(([id, session_id, question_id, outcome, fm]) => {
        const sess = data.SESSIONS.find((s) => s.id === session_id);
        const qq = qById[question_id];
        return { id, session_id, student_id: sess.student_id, topic: qq.topic, question_id, outcome, misconception: fm ? { failure_mode: fm, label: data.FAILURE_MODES[fm].label } : null, modifier: null, source: 'tap', at: sess.date };
      }),
      mistake_vault: data.VAULT.map(([id, student_id, failure_mode, evidence, hits, first_seen, last_seen]) => {
        const fm = data.FAILURE_MODES[failure_mode];
        return { id, student_id, topic: fm.topic, failure_mode, label: fm.label, error_class: fm.error_class, evidence, hits, first_seen, last_seen, active: true, verbatim: null };
      }),
      profiles: JSON.parse(JSON.stringify(data.PROFILES)),
      timeline: data.TIMELINE.map(([id, student_id, date, type, text, session_id]) => ({ id, student_id, date, type, text, session_id, source: 'dump' })),
      extra_questions: [], // command-bar generated cards (PROD: persisted as documents / question payload refs)
      settings: { r2_pseudonymise: true, r3_vault_policy: 'paraphrase', r4_memory_store: 'memory_chunks' },
    };
    return st;
  }

  function bind(data) {
    D = data;
  }

  let _bankIndex = null;
  function indexBank(data) {
    if (_bankIndex && _bankIndex.__data === data) return _bankIndex;
    const idx = { __data: data };
    for (const qs of Object.values(data.BANK)) for (const qq of qs) idx[qq.id] = qq;
    _bankIndex = idx;
    return idx;
  }
  function question(st, id) {
    return indexBank(D)[id] || st.extra_questions.find((x) => x.id === id) || null;
  }

  const student = (st, id) => st.students.find((s) => s.id === id);
  const sessionsFor = (st, sid) => st.sessions.filter((s) => s.student_id === sid).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const nextSession = (st, sid) => sessionsFor(st, sid).find((s) => s.status !== 'committed') || null;
  const lastCommitted = (st, sid) => sessionsFor(st, sid).filter((s) => s.status === 'committed').pop() || null;
  const masteryRows = (st, sid) => st.topic_mastery.filter((m) => m.student_id === sid);
  function masteryFor(st, sid, topic) {
    return st.topic_mastery.find((m) => m.student_id === sid && m.topic === topic) || Object.assign(M.blankRecord(sid, student(st, sid).course, topic));
  }
  const vaultFor = (st, sid) => st.mistake_vault.filter((v) => v.student_id === sid && v.active).sort((a, b) => b.hits - a.hits || b.last_seen.localeCompare(a.last_seen));
  const bankFor = (st, sid) => D.BANK[student(st, sid).course];

  // ------------------------------------------------------------ brief
  function brief(st, sid) {
    const s = student(st, sid);
    const sess = nextSession(st, sid);
    const now = sess ? sess.date : st.today;
    const rows = masteryRows(st, sid);
    const counts = Object.fromEntries(M.STATUSES.map((k) => [k, 0]));
    const topics = D.COURSES[s.course].topics;
    for (const t of topics) counts[(rows.find((r) => r.topic === t) || { status: 'unseen' }).status]++;
    const due = M.rankRetrievals(rows, now).map((i) => Object.assign(i, { has_bank: bankFor(st, sid).some((q) => q.topic === i.topic), role: M.generationRole(rows.find((r) => r.topic === i.topic), now) }));
    const last = lastCommitted(st, sid);
    const lastLog = last ? st.question_log.filter((q) => q.session_id === last.id) : [];
    return { student: s, session: sess, now, counts, total: topics.length, due, friction: vaultFor(st, sid), last, lastLog, profile: st.profiles[sid] };
  }

  // ------------------------------------------------------------ deck
  const startLevelFor = (status) => ({ unseen: 1, introduced: 1, shaky: 1, solid: 2, mastered: 3 }[status] || 1);
  const retrievalLevelFor = (status) => ({ shaky: 1, solid: 2, mastered: 3, introduced: 1 }[status] || 2);
  const card = (section, label, qq, extra) => Object.assign({ cid: uid('card'), section, label, question: qq, qid: qq.id }, extra || {});

  function pickNear(pool, level, used) {
    const avail = pool.filter((q) => !used.has(q.id));
    if (!avail.length) return null;
    return avail.slice().sort((a, b) => Math.abs(a.level - level) - Math.abs(b.level - level) || a.level - b.level)[0];
  }

  /**
   * Pre-generated deck. PROD: one batched generation call per section at brief time
   * (intent=warmup / practice_set / challenge, `{student_context}` injected), so there is no mid-session latency.
   */
  function buildDeck(st, sid, plannedOverride) {
    const s = student(st, sid);
    const sess = nextSession(st, sid);
    const now = sess ? sess.date : st.today;
    const planned = plannedOverride || (sess && sess.planned_topic);
    const bank = bankFor(st, sid);
    const used = new Set();
    const rows = masteryRows(st, sid);
    const plannedRec = masteryFor(st, sid, planned);
    const suppressed = !M.isNewTeachingEligible(plannedRec);

    // --- warm-up: 1 trap from the Mistake Vault + 2 retrievals ranked by overdue
    const warmup = [];
    for (const v of vaultFor(st, sid)) {
      const trapQ = bank.filter((q) => q.trap === v.failure_mode && !used.has(q.id)).sort((a, b) => (a.topic === planned) - (b.topic === planned) || a.level - b.level)[0];
      if (trapQ) {
        used.add(trapQ.id);
        warmup.push(card('warmup', 'Trap', trapQ, { why: 'Vault: ' + v.label, vault_id: v.id }));
        break;
      }
    }
    const ranked = M.rankRetrievals(rows, now).filter((i) => i.topic !== planned);
    for (const info of ranked) {
      if (warmup.length >= 3) break;
      const qq = pickNear(bank.filter((q) => q.topic === info.topic), retrievalLevelFor(info.status), used);
      if (!qq) continue;
      used.add(qq.id);
      warmup.push(card('warmup', info.reinforce ? 'Reinforce' : 'Retrieval', qq, { why: `${info.status} · ${info.overdue_days}d overdue` }));
    }
    for (const qq of bank.filter((q) => q.topic !== planned && q.level === 1)) {
      if (warmup.length >= 3) break;
      if (used.has(qq.id)) continue;
      used.add(qq.id);
      warmup.push(card('warmup', 'Retrieval', qq, { why: 'filler — nothing else due' }));
    }

    // --- main set on the planned topic, ascending from the level their status suggests
    const pool = bank.filter((q) => q.topic === planned && !used.has(q.id)).sort((a, b) => a.level - b.level);
    const start = startLevelFor(plannedRec.status);
    const ordered = pool.filter((q) => q.level >= start).concat(pool.filter((q) => q.level < start));
    const mainN = Math.min(5, Math.max(1, pool.length - 1));
    const mainQs = ordered.slice(0, mainN).sort((a, b) => a.level - b.level);
    const main = mainQs.map((qq) => {
      used.add(qq.id);
      return card('main', suppressed ? 'Check' : 'Main', qq);
    });

    // --- challenge reserve: leftover stretch on planned topic + mastered topics resurfacing as challenge
    const reserve = [];
    for (const qq of pool.filter((q) => !used.has(q.id)).sort((a, b) => b.level - a.level)) {
      if (reserve.length >= 3) break;
      used.add(qq.id);
      reserve.push(card('reserve', 'Challenge', qq));
    }
    const masteredTopics = rows.filter((r) => r.status === 'mastered' || r.status === 'solid').map((r) => r.topic);
    for (const t of masteredTopics) {
      if (reserve.length >= 3) break;
      const qq = bank.filter((q) => q.topic === t && !used.has(q.id)).sort((a, b) => b.level - a.level)[0];
      if (!qq) continue;
      used.add(qq.id);
      reserve.push(card('reserve', 'Challenge', qq, { why: 'mastered/solid — resurfaces as challenge' }));
    }
    for (const qq of bank.filter((q) => q.tags.includes('curveball') && !used.has(q.id))) {
      if (reserve.length >= 2) break;
      used.add(qq.id);
      reserve.push(card('reserve', 'Challenge', qq));
    }

    return { planned, suppressed, plannedStatus: plannedRec.status, warmup, main, reserve, generated_at: now };
  }

  // ------------------------------------------------------------ in-session
  function startSession(st, sid) {
    const sess = nextSession(st, sid);
    if (!sess) throw new Error('No planned session for ' + sid);
    if (!sess.deck) sess.deck = buildDeck(st, sid);
    if (sess.status === 'planned') {
      sess.status = 'in_progress';
      sess.started_at = new Date().toISOString();
    }
    return sess;
  }

  function regenerateDeck(st, sid, planned) {
    const sess = nextSession(st, sid);
    sess.planned_topic = planned;
    sess.deck = buildDeck(st, sid, planned);
    return sess.deck;
  }

  /** One outcome tap → one question_log row. */
  function logOutcome(st, sessionId, qq, outcome, misconception, meta) {
    if (!M.OUTCOMES.includes(outcome)) throw new Error('bad outcome ' + outcome);
    const sess = st.sessions.find((s) => s.id === sessionId);
    const row = {
      id: uid('ql'),
      session_id: sessionId,
      student_id: sess.student_id,
      topic: qq.topic,
      question_id: qq.id,
      outcome,
      misconception: misconception || null,
      modifier: (meta && meta.modifier) || null,
      card_id: (meta && meta.card_id) || null,
      source: (meta && meta.source) || 'tap',
      at: sess.date,
      ts: new Date().toISOString(),
    };
    st.question_log.push(row);
    return row;
  }

  function undoLast(st, sessionId) {
    for (let i = st.question_log.length - 1; i >= 0; i--) {
      if (st.question_log[i].session_id === sessionId) return st.question_log.splice(i, 1)[0];
    }
    return null;
  }

  /** Misconception chips for a topic, auto-suggested from this student's vault first, then the library. */
  function chipsFor(st, sid, topic) {
    const vault = vaultFor(st, sid);
    const out = [];
    const seen = new Set();
    for (const v of vault.filter((x) => x.topic === topic)) { out.push({ failure_mode: v.failure_mode, label: v.label, from: 'vault', hits: v.hits }); seen.add(v.failure_mode || v.label); }
    for (const [k, fm] of Object.entries(D.FAILURE_MODES)) if (fm.topic === topic && !seen.has(k)) { out.push({ failure_mode: k, label: fm.label, from: 'library' }); seen.add(k); }
    for (const v of vault.filter((x) => x.topic !== topic).slice(0, 2)) if (!seen.has(v.failure_mode || v.label)) { out.push({ failure_mode: v.failure_mode, label: v.label, from: 'vault-other', hits: v.hits }); seen.add(v.failure_mode || v.label); }
    return out;
  }

  /** More-like-this / Step-down / Step-up. PROD: the only mid-session generation call. Here: nearest variant in the bank. */
  function modify(st, sid, base, mod, excludeIds) {
    const ex = new Set(excludeIds || []);
    ex.add(base.id);
    const pool = bankFor(st, sid).concat(st.extra_questions.filter((x) => x.student_id === sid)).filter((q) => q.topic === base.topic && !ex.has(q.id));
    if (!pool.length) return null;
    const by = (target, filt) => {
      const p = pool.filter(filt);
      if (!p.length) return null;
      return p.sort((a, b) => Math.abs(a.level - target) - Math.abs(b.level - target))[0];
    };
    if (mod === 'more') return by(base.level, (q) => q.level === base.level) || by(base.level, () => true);
    if (mod === 'down') return by(base.level - 1, (q) => q.level < base.level) || by(base.level, (q) => q.level <= base.level);
    if (mod === 'up') return by(base.level + 1, (q) => q.level > base.level) || by(base.level, (q) => q.level >= base.level);
    throw new Error('bad modifier ' + mod);
  }

  /**
   * Command bar — "curveball in, card out". PROD: POST /generate {intent:'chat', topic, refinements:text}
   * with retrieval scoped by subject + exact topic. Here: keyword-routed pick from the bank (canned).
   */
  function commandBar(st, sid, text, excludeIds) {
    const s = student(st, sid);
    const t = String(text || '').toLowerCase();
    const ex = new Set(excludeIds || []);
    const kw = D.TOPIC_KEYWORDS[s.course];
    let topic = null;
    const sortedKeys = Object.keys(kw).sort((a, b) => b.length - a.length);
    for (const k of sortedKeys) if (t.includes(k)) { topic = kw[k]; break; }
    if (!topic) for (const tp of D.COURSES[s.course].topics) if (t.includes(tp.toLowerCase())) { topic = tp; break; }
    const bank = bankFor(st, sid);
    const hard = /curve|tricky|harder|hard|challenge|stretch|boss|nasty/.test(t);
    const easy = /easy|easier|simpler|gentle|basic|warm/.test(t);
    const real = /real[- ]world|word problem|application|tradie|context|real life/.test(t);
    const trapWanted = /trap|mistake|catch/.test(t);
    let pool = bank.filter((q) => !ex.has(q.id) && (!topic || q.topic === topic));
    if (!topic) {
      const tagHit = bank.filter((q) => !ex.has(q.id) && q.tags.some((tag) => t.includes(tag)));
      if (tagHit.length) { pool = tagHit; topic = tagHit[0].topic; }
    }
    if (!topic || !pool.length) {
      return { question: null, topic, note: topic ? `Nothing left in the sample bank for “${topic}”. In production this call generates a fresh one.` : `Couldn't match that to a ${D.COURSES[s.course].short} topic in the corpus. Try naming the topic, e.g. “harder one on ${D.COURSES[s.course].topics[0].toLowerCase()}”.` };
    }
    const score = (q) => (hard ? q.level * 2 + (q.tags.includes('curveball') ? 3 : 0) : 0) + (easy ? (4 - q.level) * 2 : 0) + (real && q.tags.includes('real world') ? 4 : 0) + (trapWanted && q.trap ? 3 : 0) + (t.includes('curveball') && q.tags.includes('curveball') ? 3 : 0);
    const best = pool.slice().sort((a, b) => score(b) - score(a) || b.level - a.level)[0];
    return { question: best, topic, note: `Matched “${topic}”${hard ? ' · harder' : ''}${easy ? ' · easier' : ''}${real ? ' · real-world' : ''}${trapWanted ? ' · trap' : ''}` };
  }

  // ------------------------------------------------------------ post-session: simulated extraction
  const POS = /(clicked|nailed|flying|got it|sorted|confident|solid|easy|smashed|fine|better|no help|stuck I reckon|right this time|nicely|way better)/i;
  const NEG = /(shaky|iffy|struggl|forgot|forgets|kept|stuck|confus|wrong|messed|bombed|still|didn'?t|didnt|weird|added instead|stopped)/i;
  const PERSONAL = /(netball|soccer|footy|cello|orchestra|tour|work|shift|tired|stressed|nervous|exam|test|grading|holiday|birthday|camp|sick|pre season|mum|dad|parent)/i;

  function splitSentences(text) {
    return String(text || '')
      .split(/(?<=[.!?])\s+|\n+|\s+-\s+|;\s*/)
      .map((x) => x.trim())
      .filter((x) => x.length > 2);
  }

  /**
   * Two-pass extraction (simulated). PROD: Gemini Flash-Lite, response_schema = proposals below.
   *  Pass 1 (claims): pull topic claims, failure modes, personal context, plan from the messy dump.
   *  Pass 2 (evidence): join every mastery/vault claim to this session's question_log. No join → NULL.
   * Mastery transitions are NEVER read from the dump: they are computed by the state machine from taps.
   */
  function extract(st, sessionId, dump) {
    const sess = st.sessions.find((s) => s.id === sessionId);
    const sid = sess.student_id;
    const s = student(st, sid);
    const log = st.question_log.filter((q) => q.session_id === sessionId);
    const sentences = splitSentences(dump);
    const kw = D.TOPIC_KEYWORDS[s.course];
    const keys = Object.keys(kw).sort((a, b) => b.length - a.length);
    const topicOf = (sent) => { const l = sent.toLowerCase(); for (const k of keys) if (l.includes(k)) return kw[k]; return null; };

    // ---- mastery: evidence-backed (from taps), per topic touched this session
    const byTopic = {};
    for (const row of log) (byTopic[row.topic] = byTopic[row.topic] || []).push(row);
    const mastery = [];
    for (const [topic, rows] of Object.entries(byTopic)) {
      const rec = masteryFor(st, sid, topic);
      const entries = rows.map((r) => ({ outcome: r.outcome, session_id: sessionId, at: r.at, question_log_id: r.id }));
      const tr = M.summariseTransition(rec, entries);
      const quote = sentences.find((x) => topicOf(x) === topic) || null;
      mastery.push({ pid: uid('p'), kind: 'mastery', topic, from: rec.status, to: tr.to, proposed_to: tr.to, changed: tr.changed, reinforce: tr.reinforce, events: tr.events, after: tr.after, evidence: rows.filter((r) => r.outcome !== 'skipped').map((r) => r.id), quote, source: 'question_log', decision: 'accept' });
    }
    // ---- mastery claims in the dump with NO taps this session → left blank (explicit-assertion rule)
    const claimed = new Set(Object.keys(byTopic));
    for (const sent of sentences) {
      const topic = topicOf(sent);
      if (!topic || claimed.has(topic)) continue;
      if (!(POS.test(sent) || NEG.test(sent))) continue;
      claimed.add(topic);
      const rec = masteryFor(st, sid, topic);
      mastery.push({ pid: uid('p'), kind: 'mastery', topic, from: rec.status, to: null, proposed_to: null, claim: POS.test(sent) && !NEG.test(sent) ? 'sounds stronger' : 'sounds weaker', changed: false, events: [], after: null, evidence: [], quote: sent, source: 'dump', decision: 'pending', note: 'No outcome taps on this topic this session — status left blank. Log observed work to back it, or reject.' });
    }

    // ---- vault: from misconception chips (evidence = the tap) and from the dump (needs a join)
    const vault = [];
    const vaultSeen = new Set();
    const usedEv = new Set(log.filter((r) => r.misconception).map((r) => r.id)); // a tagged tap already evidences its own chip
    for (const row of log.filter((r) => r.misconception)) {
      const fmKey = row.misconception.failure_mode;
      const key = fmKey || row.misconception.label;
      if (vaultSeen.has(key)) { vault.find((v) => v.key === key).evidence.push(row.id); continue; }
      vaultSeen.add(key);
      const existing = st.mistake_vault.find((v) => v.student_id === sid && (fmKey ? v.failure_mode === fmKey : !v.failure_mode && v.label === row.misconception.label));
      const fm = fmKey ? D.FAILURE_MODES[fmKey] : null;
      vault.push({ pid: uid('p'), kind: 'vault', key, failure_mode: fmKey || null, topic: row.topic, label: row.misconception.label, error_class: fm ? fm.error_class : 'procedural', existing_id: existing ? existing.id : null, action: existing ? 'hit' : 'new', evidence: [row.id], quote: null, source: 'chip', decision: 'accept' });
    }
    for (const sent of sentences) {
      const l = sent.toLowerCase();
      for (const [k, fm] of Object.entries(D.FAILURE_MODES)) {
        if (D.COURSES[s.course].topics.indexOf(fm.topic) < 0) continue;
        if (!fm.keywords.some((w) => l.includes(w.toLowerCase()))) continue;
        if (!NEG.test(sent) && !/instead|once|again|forgot|didn/.test(l)) continue;
        if (vaultSeen.has(k)) { const v = vault.find((x) => x.key === k); if (v && !v.quote) v.quote = sent; continue; }
        vaultSeen.add(k);
        const existing = st.mistake_vault.find((v) => v.student_id === sid && v.failure_mode === k);
        const ev = log.filter((r) => r.topic === fm.topic && (r.outcome === 'struggled' || r.outcome === 'bombed')).map((r) => r.id);
        const pick = ev.find((id) => !usedEv.has(id)) || ev[0];
        if (pick) usedEv.add(pick);
        vault.push({ pid: uid('p'), kind: 'vault', key: k, failure_mode: k, topic: fm.topic, label: fm.label, error_class: fm.error_class, existing_id: existing ? existing.id : null, action: existing ? 'hit' : 'new', evidence: pick ? [pick] : [], candidate_evidence: ev, quote: sent, source: 'dump', decision: ev.length ? 'accept' : 'pending', note: ev.length ? 'Joined to a ~/✗ tap on the same topic this session.' : 'Mentioned in the dump but no ~/✗ tap on this topic — evidence left blank.' });
        break;
      }
    }

    // ---- episodic (Tier 2) objects
    const episodes = [];
    for (const sent of sentences) {
      const topic = topicOf(sent);
      if (PERSONAL.test(sent) && !topic) episodes.push({ pid: uid('p'), kind: 'episode', type: /tired|stressed|nervous/.test(sent.toLowerCase()) ? 'affect' : /mum|dad|parent|update/.test(sent.toLowerCase()) ? 'logistics' : 'personal', text: tidy(sent), decision: 'accept' });
      else if (topic && POS.test(sent) && byTopic[topic] && byTopic[topic].some((r) => r.outcome === 'nailed')) episodes.push({ pid: uid('p'), kind: 'episode', type: 'breakthrough', text: tidy(sent), topic, decision: 'accept' });
    }

    // ---- next-session plan
    const planSent = sentences.find((x) => /next (week|time|session)|next:/i.test(x));
    let nextTopic = null;
    if (planSent) nextTopic = topicOf(planSent);
    const plan = { pid: uid('p'), kind: 'plan', planned_topic: nextTopic || sess.planned_topic, quote: planSent || null, decision: 'accept' };

    // ---- Tier 1 summary update (bounded)
    const summary = { pid: uid('p'), kind: 'summary', before: st.profiles[sid].summary, text: proposeSummary(st, sid, sess, mastery, vault), decision: 'accept' };

    return { session_id: sessionId, mastery, vault, episodes, plan, summary, dump };
  }

  function tidy(sent) {
    const t = sent.replace(/\s+/g, ' ').replace(/\blol\b/gi, '').trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  function fmtDate(iso) {
    const [y, m, d] = iso.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }

  function proposeSummary(st, sid, sess, mastery, vault) {
    const max = D.PROFILE_MAX_CHARS;
    const moves = mastery.filter((m) => m.source === 'question_log' && m.changed).map((m) => `${m.topic} ${m.from}→${m.to}`);
    const errs = vault.filter((v) => v.evidence.length).map((v) => v.label.replace(/\\\(|\\\)/g, '').replace(/\\[a-z]+/g, '').replace(/[{}]/g, ''));
    let add = `${fmtDate(sess.date)}: ` + (moves.length ? moves.join('; ') + '.' : 'no status changes.') + (errs.length ? ' Watch: ' + errs[0].toLowerCase() + '.' : '');
    let base = st.profiles[sid].summary;
    let out = (base + ' ' + add).trim();
    // Bounded: drop oldest sentences until it fits (PROD: Flash-Lite rewrite under a char budget)
    while (out.length > max) {
      const parts = base.split(/(?<=\.)\s+/);
      if (parts.length <= 1) { out = out.slice(out.length - max); break; }
      parts.shift();
      base = parts.join(' ');
      out = (base + ' ' + add).trim();
    }
    return out;
  }

  /** Tutor attaches observed work to an unverified claim → creates evidence (a question_log row with source 'observed'). */
  function logObserved(st, sessionId, topic, outcome) {
    const qq = { id: 'observed:' + topic, topic };
    return logOutcome(st, sessionId, qq, outcome, null, { source: 'observed' });
  }

  /** Recompute one topic's mastery proposal from this session's log (after observed work is logged). */
  function refreshMastery(st, sessionId, p, topic) {
    const sess = st.sessions.find((s) => s.id === sessionId);
    const sid = sess.student_id;
    const rows = st.question_log.filter((q) => q.session_id === sessionId && q.topic === topic);
    const rec = masteryFor(st, sid, topic);
    const tr = M.summariseTransition(rec, rows.map((r) => ({ outcome: r.outcome, session_id: sessionId, at: r.at, question_log_id: r.id })));
    let m = p.mastery.find((x) => x.topic === topic);
    if (!m) { m = { pid: uid('p'), kind: 'mastery', topic, quote: null }; p.mastery.push(m); }
    Object.assign(m, { from: rec.status, to: tr.to, proposed_to: tr.to, changed: tr.changed, reinforce: tr.reinforce, events: tr.events, after: tr.after, evidence: rows.filter((r) => r.outcome !== 'skipped').map((r) => r.id), source: rows.some((r) => r.source === 'observed') ? 'observed' : 'question_log', decision: 'accept', note: null, claim: null });
    return m;
  }

  // ------------------------------------------------------------ commit (explicit-assertion rule enforced here)
  function commit(st, sessionId, p) {
    const sess = st.sessions.find((s) => s.id === sessionId);
    const sid = sess.student_id;
    const s = student(st, sid);
    const applied = { mastery: [], vault: [], episodes: [], summary: false, plan: null, refused: [] };

    for (const m of p.mastery) {
      if (m.decision !== 'accept') continue;
      const evidenceOk = m.evidence.length > 0 && m.evidence.every((id) => st.question_log.some((q) => q.id === id && q.session_id === sessionId));
      if (!evidenceOk || m.to == null) { applied.refused.push({ topic: m.topic, reason: 'no evidence' }); continue; }
      let rec = st.topic_mastery.find((r) => r.student_id === sid && r.topic === m.topic);
      if (!rec) { rec = M.blankRecord(sid, s.course, m.topic); st.topic_mastery.push(rec); }
      const after = Object.assign({}, m.after);
      if (m.to !== m.proposed_to) { after.status = m.to; after.asserted_by = 'tutor'; after.streak = 0; after.streak_sessions = []; }
      Object.assign(rec, after);
      applied.mastery.push({ topic: m.topic, from: m.from, to: rec.status, evidence: m.evidence.slice(), tutor_override: m.to !== m.proposed_to });
    }

    for (const v of p.vault) {
      if (v.decision !== 'accept') continue;
      if (!v.evidence.length) { applied.refused.push({ topic: v.topic, reason: 'vault entry without evidence' }); continue; }
      const verbatim = st.settings.r3_vault_policy === 'verbatim' ? v.quote : null;
      if (v.existing_id) {
        const e = st.mistake_vault.find((x) => x.id === v.existing_id);
        e.hits += v.evidence.length;
        e.last_seen = sess.date;
        e.evidence = e.evidence.concat(v.evidence);
        e.active = true;
        if (verbatim) e.verbatim = verbatim;
        applied.vault.push({ id: e.id, label: e.label, action: 'hit' });
      } else {
        const e = { id: uid('mv'), student_id: sid, topic: v.topic, failure_mode: v.failure_mode, label: v.label, error_class: v.error_class, evidence: v.evidence.slice(), hits: v.evidence.length, first_seen: sess.date, last_seen: sess.date, active: true, verbatim };
        st.mistake_vault.push(e);
        applied.vault.push({ id: e.id, label: e.label, action: 'new' });
      }
    }

    for (const e of p.episodes) {
      if (e.decision !== 'accept') continue;
      const ep = { id: uid('ep'), student_id: sid, date: sess.date, type: e.type, text: e.text, session_id: sessionId, source: 'dump' };
      st.timeline.push(ep);
      applied.episodes.push(ep);
    }

    if (p.summary && p.summary.decision === 'accept') {
      st.profiles[sid].summary = p.summary.text.slice(0, D.PROFILE_MAX_CHARS);
      applied.summary = true;
    }

    sess.status = 'committed';
    sess.committed_at = new Date().toISOString();
    sess.dump = p.dump;
    sess.transitions = applied.mastery.filter((m) => m.from !== m.to).map((m) => ({ topic: m.topic, from: m.from, to: m.to }));
    sess.summary = (p.summary && p.summary.decision === 'accept' ? p.summary.text.split(/(?<=\.)\s+/).slice(-2).join(' ') : '') || 'Committed.';
    sess.applied = applied;

    if (p.plan && p.plan.decision === 'accept') {
      const nd = M.addDays(sess.date, 7);
      const next = { id: uid('ses'), student_id: sid, date: nd, time: sess.time, status: 'planned', planned_topic: p.plan.planned_topic };
      st.sessions.push(next);
      applied.plan = next;
    }
    return applied;
  }

  // ------------------------------------------------------------ parent report (from COMMITTED state only)
  const PLAIN_STATUS = { introduced: 'just getting started', shaky: 'getting there', solid: 'confident', mastered: 'locked in' };
  function plain(topic) {
    return D.PLAIN[topic] || topic.toLowerCase();
  }
  function stripTex(s) {
    return s.replace(/\\\(|\\\)/g, '').replace(/\^2/g, '²').replace(/\\tfrac12/g, '½').replace(/\\log/g, 'log').replace(/\\sin/g, 'sin').replace(/\\to/g, '→').replace(/\\[a-zA-Z]+/g, '').replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
  }

  function parentReport(st, sessionId) {
    const sess = st.sessions.find((s) => s.id === sessionId);
    if (!sess || sess.status !== 'committed') return '_Commit the session first — reports are built from committed state only._';
    const s = student(st, sess.student_id);
    const first = s.name.split(' ')[0];
    const parentFirst = s.parent.name.split(' ')[0];
    const log = st.question_log.filter((q) => q.session_id === sessionId && q.source !== 'observed');
    const nailed = log.filter((q) => q.outcome === 'nailed').length;
    const attempted = log.filter((q) => q.outcome !== 'skipped').length;
    const applied = sess.applied || { mastery: (sess.transitions || []).map((t) => Object.assign({}, t)), vault: [] };
    const ups = applied.mastery.filter((m) => M.levelIndex(m.to) > M.levelIndex(m.from));
    const downs = applied.mastery.filter((m) => M.levelIndex(m.to) < M.levelIndex(m.from));
    const worked = Array.from(new Set(log.map((q) => q.topic)));
    const vaultNow = st.mistake_vault.filter((v) => v.student_id === s.id && v.last_seen === sess.date);
    const next = nextSession(st, s.id);
    const pr = s.pronouns.split('/')[0];
    const they = pr === 'they' ? 'they' : pr;
    const theyre = pr === 'they' ? "they're" : pr + "'s";

    const lines = [];
    lines.push(`# ${first}'s session — ${fmtDate(sess.date)}`);
    lines.push('');
    lines.push('> **AI draft — tutor to review** before sending. Built only from what was committed after the session.');
    lines.push('');
    lines.push(`Hi ${parentFirst},`);
    lines.push('');
    const tough = attempted && nailed / attempted < 0.5;
    lines.push(`Here's a quick update from today's session with ${first}. We worked through ${attempted} question${attempted === 1 ? '' : 's'} and ${they} got ${nailed} of them out cleanly${tough ? ' — a tough set on purpose, and the misses showed us exactly what to work on next' : ''}.`);
    lines.push('');
    lines.push('## What we worked on');
    for (const t of worked) {
      const rec = masteryFor(st, s.id, t);
      lines.push(`- **${cap(plain(t))}** — ${PLAIN_STATUS[rec.status] || 'just getting started'}`);
    }
    lines.push('');
    lines.push("## What's going well");
    if (ups.length) for (const m of ups) {
      if (m.from === 'unseen') lines.push(`- Made a solid first start on ${plain(m.topic)}.`);
      else {
        const nails = log.filter((q) => q.topic === m.topic && q.outcome === 'nailed').length;
        lines.push(`- ${cap(plain(m.topic))}: moved up from *${PLAIN_STATUS[m.from]}* to *${PLAIN_STATUS[m.to]}*${nails >= 2 ? ` — ${first} got them right back-to-back without help` : ''}.`);
      }
    }
    else lines.push(`- Good effort and focus — ${theyre} building steadily, even where nothing has clicked into place yet.`);
    lines.push('');
    lines.push("## What we're tightening up");
    if (vaultNow.length) for (const v of vaultNow.slice(0, 3)) lines.push(`- ${habit(first, v.label)} It's a common one and very fixable — we'll keep checking it.`);
    if (downs.length) for (const m of downs) lines.push(`- ${cap(plain(m.topic))} had a wobble today, so we'll revisit it first thing next session.`);
    if (!vaultNow.length && !downs.length) lines.push('- Nothing new to flag this week.');
    lines.push('');
    if (next) {
      lines.push('## Next session');
      lines.push(`- ${fmtDate(next.date)} at ${to12h(next.time)} — ${plain(next.planned_topic)}.`);
      lines.push('');
    }
    lines.push('## One thing to try at home');
    const tip = vaultNow[0] ? `Ask ${first} to show you how ${they} would dodge this one: ${lowerFirst(stripTex(vaultNow[0].label))}. Explaining it out loud is the fastest fix.` : `Ask ${first} to show you one question from today and talk you through it — explaining it is the best revision.`;
    lines.push(`- ${tip}`);
    lines.push('');
    lines.push('Thanks,');
    lines.push('Mental Maths Mentor');
    return lines.join('\n');
  }
  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  const lowerFirst = (x) => x.charAt(0).toLowerCase() + x.slice(1);
  function habit(first, label) {
    const t = stripTex(label);
    const w = t.split(' ')[0];
    if (/s$/.test(w) || w === 'Only' || w === "Doesn't") return `${first} sometimes ${lowerFirst(t)}.`;
    return `Watch-out: ${lowerFirst(t)}.`;
  }
  function to12h(hhmm) {
    let [h, m] = hhmm.split(':').map(Number);
    const ap = h >= 12 ? 'pm' : 'am';
    h = h % 12 || 12;
    return `${h}:${String(m).padStart(2, '0')} ${ap}`;
  }

  // ------------------------------------------------------------ R2: pseudonymisation middleware (shape only)
  function slugFor(id) {
    let h = 0;
    for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return 'stu_' + h.toString(16).slice(0, 4);
  }
  function nameMap(st) {
    const map = [];
    for (const s of st.students) {
      const slug = slugFor(s.id);
      map.push([s.name, slug]);
      map.push([s.name.split(' ')[0], slug + '.first']);
      map.push([s.parent.name, slug + '.parent']);
      map.push([s.parent.name.split(' ')[0], slug + '.parent_first']);
    }
    return map.sort((a, b) => b[0].length - a[0].length);
  }
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function pseudonymise(st, text) {
    let out = String(text);
    for (const [real, slug] of nameMap(st)) out = out.replace(new RegExp('\\b' + esc(real) + '\\b', 'g'), '⟦' + slug + '⟧');
    return out;
  }
  function rehydrate(st, text) {
    let out = String(text);
    const map = nameMap(st);
    for (const [real, slug] of map.slice().sort((a, b) => b[1].length - a[1].length)) out = out.split('⟦' + slug + '⟧').join(real);
    return out;
  }

  /** Tier 1 as injected into prompts: `{student_context}`. */
  function studentContext(st, sid, pseudo) {
    const s = student(st, sid);
    const p = st.profiles[sid];
    const lines = [`Student: ${s.name} (Year ${s.year_level}, ${s.course})`, `Summary: ${p.summary}`];
    for (const [k, v] of Object.entries(p.fields)) lines.push(`${k}: ${v}`);
    const v = vaultFor(st, sid).slice(0, 3).map((x) => stripTex(x.label));
    if (v.length) lines.push('Active friction: ' + v.join(' | '));
    const txt = lines.join('\n');
    return pseudo ? pseudonymise(st, txt) : txt;
  }

  /** Tier 2 recall (simulated semantic search: token overlap + type boost). PROD: pgvector cosine over memory_chunks. */
  function recall(st, sid, query) {
    const toks = String(query || '').toLowerCase().split(/[^a-z0-9]+/).filter((x) => x.length > 2);
    const eps = st.timeline.filter((e) => e.student_id === sid);
    if (!toks.length) return eps.slice().sort((a, b) => b.date.localeCompare(a.date)).map((e) => ({ e, score: null }));
    return eps
      .map((e) => {
        const words = (e.text + ' ' + e.type).toLowerCase();
        const score = toks.reduce((acc, t) => acc + (words.includes(t) ? 1 : words.includes(t.slice(0, 4)) ? 0.5 : 0), 0) / toks.length;
        return { e, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || b.e.date.localeCompare(a.e.date));
  }

  return {
    seedState, bind, question, student, sessionsFor, nextSession, lastCommitted, masteryRows, masteryFor, vaultFor, bankFor,
    brief, buildDeck, regenerateDeck, startSession, logOutcome, undoLast, chipsFor, modify, commandBar,
    extract, logObserved, refreshMastery, commit, parentReport, pseudonymise, rehydrate, studentContext, recall, fmtDate, to12h, plain, stripTex, slugFor,
  };
});
