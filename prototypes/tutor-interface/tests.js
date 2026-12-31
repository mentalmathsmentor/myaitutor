/*
 * Shared test suite. Runs in the browser (tests.html) and under Node (`node run-tests.mjs`).
 * defineTests(test, assert, M, E, D) — M = MAITMastery, E = MAITEngine, D = MAITData
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.MAITDefineTests = factory;
})(typeof globalThis !== 'undefined' ? globalThis : this, function defineTests(test, assert, M, E, D) {
  const S1 = 'sess_1', S2 = 'sess_2', S3 = 'sess_3';
  const rec = (status, extra) => Object.assign(M.blankRecord('stu_x', 'Mathematics Advanced', 'Calculating with Derivatives'), { status }, extra || {});
  const nail = (session_id, at, id) => ({ outcome: 'nailed', session_id, at, question_log_id: id || null });
  const bomb = (session_id, at) => ({ outcome: 'bombed', session_id, at });
  const strug = (session_id, at) => ({ outcome: 'struggled', session_id, at });
  const skip = (session_id, at) => ({ outcome: 'skipped', session_id, at });

  // ---------- constants ----------
  test('statuses are exactly the ruled ladder', () => {
    assert.deepEqual(M.STATUSES.slice(), ['unseen', 'introduced', 'shaky', 'solid', 'mastered']);
  });
  test('outcomes are exactly the ruled enum', () => {
    assert.deepEqual(M.OUTCOMES.slice(), ['nailed', 'struggled', 'bombed', 'skipped']);
  });
  test('constants: promote on 2, mastered spans ≥2 sessions, demote 1 step', () => {
    assert.equal(M.RULES.PROMOTE_STREAK, 2);
    assert.equal(M.RULES.MASTERED_MIN_SESSIONS, 2);
    assert.equal(M.RULES.DEMOTION_STEPS, 1);
  });

  // ---------- introduction ----------
  test('first logged attempt moves unseen → introduced', () => {
    const { record, event } = M.applyOutcome(rec('unseen'), strug(S1, '2027-01-07'));
    assert.equal(record.status, 'introduced');
    assert.equal(event.kind, 'introduce');
  });
  test('skip is not evidence: unseen stays unseen, last_seen untouched', () => {
    const { record, event } = M.applyOutcome(rec('unseen'), skip(S1, '2027-01-07'));
    assert.equal(record.status, 'unseen');
    assert.equal(record.last_seen, null);
    assert.equal(event.kind, 'none');
  });
  test('first ✓ on unseen counts at introduced level (streak 1)', () => {
    const { record } = M.applyOutcome(rec('unseen'), nail(S1, '2027-01-07'));
    assert.equal(record.status, 'introduced');
    assert.equal(record.streak, 1);
  });

  // ---------- promotion ----------
  test('2 consecutive ✓ promotes introduced → shaky', () => {
    const { record, events } = M.applyLog(rec('introduced'), [nail(S1, '2027-01-07'), nail(S1, '2027-01-07')]);
    assert.equal(record.status, 'shaky');
    assert.equal(events[1].kind, 'promote');
    assert.equal(record.streak, 0, 'streak resets after promotion');
  });
  test('2 consecutive ✓ promotes shaky → solid within one session', () => {
    const { record } = M.applyLog(rec('shaky'), [nail(S1, '2027-01-07'), nail(S1, '2027-01-07')]);
    assert.equal(record.status, 'solid');
  });
  test('one ✓ is not enough', () => {
    const { record, event } = M.applyOutcome(rec('shaky'), nail(S1, '2027-01-07'));
    assert.equal(record.status, 'shaky');
    assert.equal(event.kind, 'streak');
    assert.equal(record.streak, 1);
  });
  test('✓ ~ ✓ is not consecutive: struggled resets the streak, level unchanged', () => {
    const { record } = M.applyLog(rec('shaky'), [nail(S1, '2027-01-07'), strug(S1, '2027-01-07'), nail(S1, '2027-01-07')]);
    assert.equal(record.status, 'shaky');
    assert.equal(record.streak, 1);
  });
  test('skip between two ✓ does not break the streak', () => {
    const { record } = M.applyLog(rec('shaky'), [nail(S1, '2027-01-07'), skip(S1, '2027-01-07'), nail(S1, '2027-01-07')]);
    assert.equal(record.status, 'solid');
  });
  test('solid → mastered is HELD when both ✓ are in the same session', () => {
    const { record, events } = M.applyLog(rec('solid'), [nail(S1, '2027-01-07'), nail(S1, '2027-01-07')]);
    assert.equal(record.status, 'solid');
    assert.equal(events[1].kind, 'hold');
    assert.equal(record.streak, 2, 'streak carries so the next session can complete it');
  });
  test('solid → mastered when the streak spans 2 sessions (1 + 1)', () => {
    let r = M.applyOutcome(rec('solid'), nail(S1, '2027-01-07')).record;
    r = M.applyOutcome(r, nail(S2, '2027-01-14')).record;
    assert.equal(r.status, 'mastered');
  });
  test('solid → mastered when held streak (2 in S1) completes in S2', () => {
    const { record } = M.applyLog(rec('solid'), [nail(S1, '2027-01-07'), nail(S1, '2027-01-07'), nail(S2, '2027-01-14')]);
    assert.equal(record.status, 'mastered');
  });
  test('held mastered streak is broken by a struggle in the next session', () => {
    const { record } = M.applyLog(rec('solid'), [nail(S1, '2027-01-07'), nail(S1, '2027-01-07'), strug(S2, '2027-01-14'), nail(S2, '2027-01-14')]);
    assert.equal(record.status, 'solid');
    assert.equal(record.streak, 1);
  });
  test('✓ on mastered refreshes the 6-week clock, stays mastered', () => {
    const { record, event } = M.applyOutcome(rec('mastered', { last_seen: '2026-11-01' }), nail(S3, '2027-01-07'));
    assert.equal(record.status, 'mastered');
    assert.equal(record.last_seen, '2027-01-07');
    assert.equal(event.kind, 'refresh');
  });
  test('full climb: introduced → shaky → solid → mastered needs ≥2 sessions', () => {
    const { record } = M.applyLog(rec('introduced'), [nail(S1, '2027-01-07'), nail(S1, '2027-01-07'), nail(S1, '2027-01-07'), nail(S1, '2027-01-07'), nail(S1, '2027-01-07'), nail(S1, '2027-01-07')]);
    assert.equal(record.status, 'solid', 'six ✓ in ONE session tops out at solid');
    const r2 = M.applyOutcome(record, nail(S2, '2027-01-14')).record;
    assert.equal(r2.status, 'mastered');
  });

  // ---------- demotion ----------
  test('1 ✗ drops one level and schedules reinforcement', () => {
    const { record, event } = M.applyOutcome(rec('solid'), bomb(S1, '2027-01-07'));
    assert.equal(record.status, 'shaky');
    assert.equal(record.reinforce_next_session, true);
    assert.equal(event.kind, 'demote');
  });
  test('✗ on mastered drops to solid (never hard-blocked, never two levels)', () => {
    const { record } = M.applyOutcome(rec('mastered'), bomb(S1, '2027-01-07'));
    assert.equal(record.status, 'solid');
  });
  test('✗ at introduced stays introduced (floor) but still reinforces', () => {
    const { record, event } = M.applyOutcome(rec('introduced'), bomb(S1, '2027-01-07'));
    assert.equal(record.status, 'introduced');
    assert.equal(record.reinforce_next_session, true);
    assert.equal(event.kind, 'reinforce');
  });
  test('two ✗ in a session drop two levels (each ✗ is one level)', () => {
    const { record } = M.applyLog(rec('mastered'), [bomb(S1, '2027-01-07'), bomb(S1, '2027-01-07')]);
    assert.equal(record.status, 'shaky');
  });
  test('✗ wipes the streak', () => {
    const { record } = M.applyLog(rec('shaky'), [nail(S1, '2027-01-07'), bomb(S1, '2027-01-07'), nail(S1, '2027-01-07')]);
    assert.equal(record.status, 'introduced');
    assert.equal(record.streak, 1);
  });
  test('reinforcement clears on any outcome in a LATER session, not the same one', () => {
    let r = M.applyOutcome(rec('solid'), bomb(S1, '2027-01-07')).record;
    r = M.applyOutcome(r, strug(S1, '2027-01-07')).record;
    assert.equal(r.reinforce_next_session, true, 'same session keeps the flag');
    r = M.applyOutcome(r, strug(S2, '2027-01-14')).record;
    assert.equal(r.reinforce_next_session, false);
  });

  // ---------- retrieval intervals ----------
  test('shaky is due at the next session', () => {
    const i = M.retrievalInfo(rec('shaky', { last_seen: '2027-01-07' }), '2027-01-08');
    assert.equal(i.due, true);
    assert.equal(M.retrievalInfo(rec('shaky', { last_seen: '2027-01-07' }), '2027-01-07').due, false, 'not due in the same session');
  });
  test('solid is due from 2 weeks, overdue after 3 weeks', () => {
    const r = rec('solid', { last_seen: '2027-01-01' });
    assert.equal(M.retrievalInfo(r, '2027-01-14').due, false);
    assert.equal(M.retrievalInfo(r, '2027-01-15').due, true);
    assert.equal(M.retrievalInfo(r, '2027-01-15').overdue, false);
    assert.equal(M.retrievalInfo(r, '2027-01-23').overdue, true);
  });
  test('mastered is due at 6 weeks', () => {
    const r = rec('mastered', { last_seen: '2027-01-01' });
    assert.equal(M.retrievalInfo(r, '2027-02-11').due, false);
    assert.equal(M.retrievalInfo(r, '2027-02-12').due, true);
  });
  test('introduced and unseen are not retrieval items', () => {
    assert.equal(M.retrievalInfo(rec('introduced', { last_seen: '2026-10-01' }), '2027-01-07').due, false);
    assert.equal(M.retrievalInfo(rec('unseen'), '2027-01-07').due, false);
  });
  test('reinforcement makes even an introduced topic due next session', () => {
    const r = M.applyOutcome(rec('introduced'), bomb(S1, '2027-01-07')).record;
    assert.equal(M.retrievalInfo(r, '2027-01-14').due, true);
  });
  test('rankRetrievals orders by most overdue', () => {
    const ranked = M.rankRetrievals([
      Object.assign(rec('solid', { last_seen: '2026-12-10' }), { topic: 'A' }), // 28d since, 14 overdue
      Object.assign(rec('shaky', { last_seen: '2026-12-31' }), { topic: 'B' }), // 7d since, 6 overdue
      Object.assign(rec('mastered', { last_seen: '2026-11-10' }), { topic: 'C' }), // 58d, 16 overdue
      Object.assign(rec('mastered', { last_seen: '2026-12-20' }), { topic: 'D' }), // not due
    ], '2027-01-07');
    assert.deepEqual(ranked.map((x) => x.topic), ['C', 'A', 'B']);
  });

  // ---------- negative-RAG correction ----------
  test('mastered is suppressed from new teaching', () => {
    assert.equal(M.isNewTeachingEligible(rec('mastered')), false);
    assert.equal(M.isNewTeachingEligible(rec('solid')), true);
  });
  test('mastered is NOT hard-blocked: overdue mastered joins the retrieval pool', () => {
    const r = rec('mastered', { last_seen: '2026-10-01' });
    assert.equal(M.generationRole(r, '2027-01-07'), 'retrieval');
    assert.equal(M.generationRole(rec('mastered', { last_seen: '2027-01-01' }), '2027-01-07'), 'challenge-only');
  });

  // ---------- traffic lights ----------
  test('traffic light key: grey unseen, red/amber/green by status', () => {
    assert.equal(M.lightFor('unseen'), 'grey');
    assert.equal(M.lightFor('introduced'), 'red');
    assert.equal(M.lightFor('shaky'), 'amber');
    assert.equal(M.lightFor('solid'), 'green');
  });

  // ---------- engine (deck, extraction, commit, report) ----------
  if (!E || !D) return;

  const freshState = () => E.seedState(D);

  test('engine: every course has ≥10 questions with worked answers', () => {
    for (const course of Object.keys(D.BANK)) {
      const qs = D.BANK[course];
      assert.ok(qs.length >= 10, course + ' has ' + qs.length);
      for (const q of qs) {
        assert.ok(q.question_latex && q.teacher_answer_latex, 'q ' + q.id + ' missing text');
        assert.ok(D.COURSES[course].topics.includes(q.topic), 'q ' + q.id + ' topic not in corpus list: ' + q.topic);
      }
    }
  });
  test('engine: question ids are unique', () => {
    const ids = Object.values(D.BANK).flat().map((q) => q.id);
    assert.equal(new Set(ids).size, ids.length);
  });
  test('engine: every student deck has 3 warm-up + main set + challenge reserve', () => {
    const st = freshState();
    for (const s of st.students) {
      const deck = E.buildDeck(st, s.id);
      assert.equal(deck.warmup.length, 3, s.name + ' warmup');
      assert.ok(deck.main.length >= 4, s.name + ' main ' + deck.main.length);
      assert.ok(deck.reserve.length >= 2, s.name + ' reserve ' + deck.reserve.length);
      const ids = [...deck.warmup, ...deck.main, ...deck.reserve].map((c) => c.question.id);
      assert.equal(new Set(ids).size, ids.length, s.name + ' deck has duplicate questions');
    }
  });
  test('engine: main set is on the planned topic', () => {
    const st = freshState();
    const s = st.students[0];
    const deck = E.buildDeck(st, s.id);
    for (const c of deck.main) assert.equal(c.question.topic, E.nextSession(st, s.id).planned_topic);
  });
  test('engine: step-up / step-down / more-like-this return a different question', () => {
    const st = freshState();
    const s = st.students.find((x) => x.course === 'Mathematics Advanced');
    const deck = E.buildDeck(st, s.id);
    const base = deck.main[1].question;
    for (const mod of ['more', 'down', 'up']) {
      const v = E.modify(st, s.id, base, mod, [base.id]);
      assert.ok(v && v.id !== base.id, mod + ' gave nothing new');
      assert.equal(v.topic, base.topic);
      if (mod === 'down') assert.ok(v.level <= base.level);
      if (mod === 'up') assert.ok(v.level >= base.level);
    }
  });
  test('engine: command bar "curveball on chain rule" returns a chain-rule card', () => {
    const st = freshState();
    const s = st.students.find((x) => x.course === 'Mathematics Advanced');
    const out = E.commandBar(st, s.id, 'give me a curveball on chain rule', []);
    assert.ok(out.question);
    assert.ok(out.question.tags.includes('chain rule'));
  });
  test('engine: proposals carry question_log evidence; claims without evidence are left blank', () => {
    const st = freshState();
    const s = st.students.find((x) => x.course === 'Mathematics Advanced');
    const sess = E.startSession(st, s.id);
    const deck = sess.deck;
    const chain = deck.main.filter((c) => c.question.topic === 'Calculating with Derivatives');
    E.logOutcome(st, sess.id, chain[0].question, 'nailed');
    E.logOutcome(st, sess.id, chain[1].question, 'nailed');
    const dump = 'Chain rule clicked tonight. Pretty sure she has sine rule sorted too. Log laws were shaky again, she kept splitting log of a sum.';
    const p = E.extract(st, sess.id, dump);
    const backed = p.mastery.filter((m) => m.evidence.length > 0);
    assert.ok(backed.length >= 1, 'expected an evidence-backed transition');
    for (const m of backed) assert.ok(m.evidence.every((id) => st.question_log.some((q) => q.id === id)));
    const blanks = p.mastery.filter((m) => m.evidence.length === 0);
    for (const m of blanks) assert.equal(m.to, null, 'unverified claim must be left blank (null)');
    assert.ok(blanks.length >= 1, 'expected the log-laws claim to be unverified');
  });
  test('engine: commit refuses unverified mastery writes', () => {
    const st = freshState();
    const s = st.students.find((x) => x.course === 'Mathematics Advanced');
    const sess = E.startSession(st, s.id);
    const p = E.extract(st, sess.id, 'Log laws were shaky again.');
    p.mastery.forEach((m) => (m.decision = 'accept'));
    const before = JSON.stringify(st.topic_mastery);
    E.commit(st, sess.id, p);
    assert.equal(JSON.stringify(st.topic_mastery), before, 'no evidence → no mastery write');
  });
  test('engine: committed transition updates topic_mastery and parent report reflects it', () => {
    const st = freshState();
    const s = st.students.find((x) => x.course === 'Mathematics Advanced');
    const sess = E.startSession(st, s.id);
    const chain = sess.deck.main.filter((c) => c.question.topic === 'Calculating with Derivatives');
    E.logOutcome(st, sess.id, chain[0].question, 'nailed');
    E.logOutcome(st, sess.id, chain[1].question, 'nailed');
    const p = E.extract(st, sess.id, 'Chain rule clicked.');
    const before = E.masteryFor(st, s.id, 'Calculating with Derivatives').status;
    p.mastery.forEach((m) => (m.decision = 'accept'));
    E.commit(st, sess.id, p);
    const after = E.masteryFor(st, s.id, 'Calculating with Derivatives').status;
    assert.ok(M.levelIndex(after) > M.levelIndex(before), before + ' → ' + after);
    const report = E.parentReport(st, sess.id);
    assert.ok(/AI draft/.test(report));
    assert.ok(report.includes(s.name.split(' ')[0]));
  });
  test('engine: observed work turns a blank claim into an evidence-backed write', () => {
    const st = freshState();
    const s = st.students.find((x) => x.course === 'Mathematics Advanced');
    const sess = E.startSession(st, s.id);
    const p = E.extract(st, sess.id, 'Log laws were shaky again.');
    const claim = p.mastery.find((m) => m.topic === 'Logarithmic Laws and Applications');
    assert.equal(claim.to, null);
    E.logObserved(st, sess.id, claim.topic, 'bombed');
    const m = E.refreshMastery(st, sess.id, p, claim.topic);
    assert.equal(m.evidence.length, 1);
    assert.equal(m.to, 'introduced', 'observed ✗ on shaky drops one level');
    E.commit(st, sess.id, p);
    const rec = E.masteryFor(st, s.id, claim.topic);
    assert.equal(rec.status, 'introduced');
    assert.equal(rec.reinforce_next_session, true);
  });
  test('engine: parent report works for seeded sessions (falls back to stored transitions)', () => {
    const st = freshState();
    const r = E.parentReport(st, 'ses_z3');
    assert.ok(/AI draft/.test(r) && /Zara/.test(r) && /Dana/.test(r));
    assert.ok(!/mastery|retrieval|vault/i.test(r), 'no jargon in parent copy');
  });
  test('engine: pseudonymise swaps real names for slugs and rehydrates', () => {
    const st = freshState();
    const s = st.students[0];
    const text = s.name + ' loves netball. ' + s.name.split(' ')[0] + ' is nervous.';
    const p = E.pseudonymise(st, text);
    assert.ok(!p.includes(s.name.split(' ')[0]));
    assert.equal(E.rehydrate(st, p), text);
  });
});
