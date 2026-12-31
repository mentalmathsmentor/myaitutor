/*
 * MAIT Tutor V1 — mastery state machine (pure module, no DOM, no I/O).
 *
 * Implements MAIT_ARCHITECTURE_CANON.md §7 "Mastery state machine (CONSTANTS RULED)":
 *   - Statuses: unseen → introduced → shaky → solid → mastered
 *   - Promotion: 2 consecutive nailed at current level; promotion INTO mastered must span ≥2 sessions
 *   - Demotion: 1 bombed drops one level and schedules next-session reinforcement
 *   - Retrieval intervals: shaky → next session; solid → 2–3 weeks; mastered → 6 weeks
 *   - Negative-RAG correction: mastered is suppressed from NEW teaching but drawn into RETRIEVAL when overdue
 *   - No SM-2, no ease factors, no scheduler: constants + a pure function (maps 1:1 onto a SQL view)
 *
 * Interpretations that the canon does not spell out (flagged in README "Open questions"):
 *   I1  The first logged non-skip outcome on an unseen topic moves it to `introduced`, and that same
 *       outcome is then counted at the `introduced` level (so a first-ever ✓ starts the streak at 1).
 *   I2  `struggled` resets the consecutive-✓ streak but never changes level.
 *   I3  `skipped` is not evidence: it changes nothing (not even last_seen).
 *   I4  Demotion floor is `introduced` (you can't un-see a topic). A ✗ at `introduced` keeps the level
 *       but still schedules reinforcement.
 *   I5  A ✓ on a `mastered` topic is a retrieval check: it refreshes last_seen (resets the 6-week clock).
 *   I6  Reinforcement is cleared by any logged outcome on that topic in a LATER session.
 *   I7  "2–3 weeks" = the solid window opens at 14 days and the topic is flagged overdue after 21.
 *
 * Works as a classic <script> (exposes globalThis.MAITMastery) and under Node (module.exports).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MAITMastery = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STATUSES = Object.freeze(['unseen', 'introduced', 'shaky', 'solid', 'mastered']);
  const OUTCOMES = Object.freeze(['nailed', 'struggled', 'bombed', 'skipped']);

  const RULES = Object.freeze({
    PROMOTE_STREAK: 2, // consecutive ✓ at current level
    MASTERED_MIN_SESSIONS: 2, // the promoting streak into mastered must span ≥2 distinct sessions
    DEMOTION_STEPS: 1, // one ✗ drops one level
    DEMOTION_FLOOR: 'introduced',
    // Days after last_seen at which a topic becomes due for retrieval.
    // shaky = "next session": due at any session after the one it was last seen in.
    DUE_AFTER_DAYS: Object.freeze({ shaky: 1, solid: 14, mastered: 42 }),
    // Solid window is 2–3 weeks: due at 14, flagged overdue past 21.
    OVERDUE_AFTER_DAYS: Object.freeze({ shaky: 1, solid: 21, mastered: 42 }),
  });

  const DAY_MS = 86400000;

  function dayNumber(iso) {
    if (!iso) return null;
    const s = String(iso).slice(0, 10);
    const [y, m, d] = s.split('-').map(Number);
    if (!y || !m || !d) throw new Error('Bad date: ' + iso);
    return Math.floor(Date.UTC(y, m - 1, d) / DAY_MS);
  }

  function daysBetween(fromIso, toIso) {
    return dayNumber(toIso) - dayNumber(fromIso);
  }

  function addDays(iso, n) {
    const d = new Date((dayNumber(iso) + n) * DAY_MS);
    return d.toISOString().slice(0, 10);
  }

  function levelIndex(status) {
    const i = STATUSES.indexOf(status);
    if (i < 0) throw new Error('Unknown status: ' + status);
    return i;
  }

  function blankRecord(student_id, subject, topic) {
    return {
      student_id,
      subject,
      topic,
      status: 'unseen',
      streak: 0,
      streak_sessions: [], // distinct session ids contributing to the current ✓ streak
      last_seen: null,
      last_succeeded: null,
      reinforce_next_session: false,
      reinforce_from_session: null,
      updated_at: null,
    };
  }

  function clone(r) {
    return Object.assign({}, r, { streak_sessions: (r.streak_sessions || []).slice() });
  }

  /**
   * Apply one question_log outcome to a topic_mastery record.
   * @param {object} record  topic_mastery row
   * @param {{outcome:string, session_id:string, at:string, question_log_id?:string}} entry
   * @returns {{record:object, event:{kind:string, from:string, to:string, reason:string, evidence:(string|null)}}}
   *   event.kind ∈ 'introduce' | 'promote' | 'demote' | 'hold' | 'reinforce' | 'streak' | 'reset' | 'refresh' | 'none'
   */
  function applyOutcome(record, entry) {
    if (!OUTCOMES.includes(entry.outcome)) throw new Error('Unknown outcome: ' + entry.outcome);
    const evidence = entry.question_log_id || null;
    const from = record.status;

    if (entry.outcome === 'skipped') {
      return { record: clone(record), event: { kind: 'none', from, to: from, reason: 'Skip is not evidence', evidence } };
    }

    const r = clone(record);
    r.last_seen = entry.at;
    r.updated_at = entry.at;

    // I6: reinforcement is delivered by any outcome in a later session
    if (r.reinforce_next_session && r.reinforce_from_session !== entry.session_id) {
      r.reinforce_next_session = false;
      r.reinforce_from_session = null;
    }

    let introduced = false;
    if (r.status === 'unseen') {
      r.status = 'introduced'; // I1
      introduced = true;
    }

    let kind = introduced ? 'introduce' : 'none';
    let reason = introduced ? 'First logged attempt' : '';

    if (entry.outcome === 'nailed') {
      r.last_succeeded = entry.at;
      if (r.status === 'mastered') {
        r.streak = 0;
        r.streak_sessions = [];
        if (!introduced) {
          kind = 'refresh';
          reason = 'Retrieval check passed — 6-week clock reset';
        }
      } else {
        r.streak += 1;
        if (!r.streak_sessions.includes(entry.session_id)) r.streak_sessions.push(entry.session_id);
        if (r.streak >= RULES.PROMOTE_STREAK) {
          const target = STATUSES[levelIndex(r.status) + 1];
          if (target === 'mastered' && r.streak_sessions.length < RULES.MASTERED_MIN_SESSIONS) {
            kind = 'hold';
            reason = `${r.streak} ✓ in a row, but mastered needs the streak to span ≥${RULES.MASTERED_MIN_SESSIONS} sessions`;
          } else {
            r.status = target;
            r.streak = 0;
            r.streak_sessions = [];
            kind = 'promote';
            reason = `${RULES.PROMOTE_STREAK} consecutive ✓ at ${from === 'unseen' ? 'introduced' : from}`;
          }
        } else if (!introduced) {
          kind = 'streak';
          reason = `✓ ${r.streak}/${RULES.PROMOTE_STREAK} toward promotion`;
        }
      }
    } else if (entry.outcome === 'struggled') {
      // I2
      const had = r.streak;
      r.streak = 0;
      r.streak_sessions = [];
      if (!introduced) {
        kind = had > 0 ? 'reset' : 'none';
        reason = had > 0 ? 'Struggled — streak reset, level unchanged' : 'Struggled — level unchanged';
      }
    } else if (entry.outcome === 'bombed') {
      r.streak = 0;
      r.streak_sessions = [];
      r.reinforce_next_session = true;
      r.reinforce_from_session = entry.session_id;
      const floor = levelIndex(RULES.DEMOTION_FLOOR);
      const next = Math.max(floor, levelIndex(r.status) - RULES.DEMOTION_STEPS);
      if (next < levelIndex(r.status)) {
        r.status = STATUSES[next];
        kind = 'demote';
        reason = 'Bombed — drop one level, reinforce next session';
      } else {
        kind = introduced ? 'introduce' : 'reinforce';
        reason = (introduced ? 'First logged attempt; ' : '') + 'Bombed at floor — reinforce next session';
      }
    }

    return { record: r, event: { kind, from, to: r.status, reason, evidence } };
  }

  /** Fold a list of question_log entries (chronological) over a record. */
  function applyLog(record, entries) {
    let r = record;
    const events = [];
    for (const e of entries) {
      const out = applyOutcome(r, e);
      r = out.record;
      events.push(out.event);
    }
    return { record: r, events };
  }

  /** Net transition (from → to) produced by a run of entries, with the evidence that drove it. */
  function summariseTransition(record, entries) {
    const { record: after, events } = applyLog(record, entries);
    return {
      topic: record.topic,
      from: record.status,
      to: after.status,
      changed: record.status !== after.status,
      reinforce: after.reinforce_next_session,
      events,
      after,
      evidence: entries.filter((e) => e.outcome !== 'skipped').map((e) => e.question_log_id || null),
    };
  }

  /**
   * Retrieval info for one record at `now` (ISO date).
   * due: should be drawn into the retrieval pool at a session on `now`.
   */
  function retrievalInfo(record, now) {
    const s = record.status;
    const base = { topic: record.topic, status: s, due: false, overdue: false, due_on: null, overdue_days: 0, reinforce: !!record.reinforce_next_session, days_since_seen: null };
    if (!record.last_seen || s === 'unseen') return base;
    const since = daysBetween(record.last_seen, now);
    base.days_since_seen = since;

    if (record.reinforce_next_session) {
      // ✗ schedules next-session reinforcement regardless of level
      base.due_on = addDays(record.last_seen, 1);
      base.due = since >= 1;
      base.overdue_days = Math.max(0, since - 1);
      base.overdue = base.due;
      return base;
    }
    const dueAfter = RULES.DUE_AFTER_DAYS[s];
    if (dueAfter == null) return base; // introduced: still in new-teaching, not a retrieval item
    base.due_on = addDays(record.last_seen, dueAfter);
    base.due = since >= dueAfter;
    base.overdue_days = Math.max(0, since - dueAfter);
    base.overdue = since >= RULES.OVERDUE_AFTER_DAYS[s] && base.due;
    return base;
  }

  /** Retrieval pool, ranked most-overdue first (ties: reinforcement first, then lower level first). */
  function rankRetrievals(records, now) {
    return records
      .map((r) => retrievalInfo(r, now))
      .filter((i) => i.due)
      .sort((a, b) => b.overdue_days - a.overdue_days || (b.reinforce - a.reinforce) || levelIndex(a.status) - levelIndex(b.status));
  }

  /** Negative-RAG correction: mastered topics are suppressed from NEW teaching (never hard-blocked). */
  function isNewTeachingEligible(record) {
    return !record || record.status !== 'mastered';
  }

  /** Mastered topics only enter generation via retrieval (once overdue) or as challenge/checking. */
  function generationRole(record, now) {
    if (!record || record.status === 'unseen') return 'new-teaching';
    if (record.status === 'mastered') return retrievalInfo(record, now).due ? 'retrieval' : 'challenge-only';
    return retrievalInfo(record, now).due ? 'retrieval' : 'new-teaching';
  }

  /** Traffic-light colour key (canon §7.4: grey unseen, red/amber/green by status). */
  function lightFor(status) {
    return { unseen: 'grey', introduced: 'red', shaky: 'amber', solid: 'green', mastered: 'green-strong' }[status];
  }

  return {
    STATUSES,
    OUTCOMES,
    RULES,
    blankRecord,
    applyOutcome,
    applyLog,
    summariseTransition,
    retrievalInfo,
    rankRetrievals,
    isNewTeachingEligible,
    generationRole,
    lightFor,
    levelIndex,
    daysBetween,
    addDays,
  };
});
