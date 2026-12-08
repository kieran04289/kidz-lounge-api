// Office closures (the "OfficeClosures" table): a whole day, or since Dec
// 2026 part of one -- start_time to end_time, e.g. closing at 1:00 on
// Christmas Eve. Only sessions in the office are affected (inOffice,
// lib/cancelReason.js; Kieran, Oct 20 2026).
//
// For a part-day closure (Kieran, Dec 2026):
//   - a session wholly inside the closed hours is closed, like a session
//     on a closed day: H / Z on the billing sheet, no session note;
//   - a session that only partly overlaps them (12:30-1:30 when closing at
//     1:00) stays a normal session, but the schedule flags it as a
//     conflict so the office fixes it (src/pages/SchedulePage.jsx);
//   - staff hours and time off treat the closed hours like a closed day
//     (lib/workSchedule.js).
const { inOffice } = require('./cancelReason');

const mins = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
const day10 = (d) => (d instanceof Date ? d.toISOString() : String(d)).slice(0, 10);

// One row -> { date, type, reason, start, end } (start/end in minutes past
// midnight, both null for a whole-day closure). SELECT * so it still works
// before the 2026-12-08 migration adds the times.
function closureOf(row) {
  const partial = row.start_time != null && row.end_time != null;
  return {
    date: day10(row.closure_date),
    type: row.closure_type === 'emergency' ? 'emergency' : 'holiday',
    reason: row.reason || null,
    start: partial ? mins(row.start_time) : null,
    end: partial ? mins(row.end_time) : null,
  };
}

// { 'YYYY-MM-DD': closure } for a date range.
async function loadClosureMap(db, start, end) {
  const res = await db.query('SELECT * FROM "OfficeClosures" WHERE closure_date BETWEEN $1 AND $2', [start, end]);
  const map = {};
  res.rows.forEach(r => { const c = closureOf(r); map[c.date] = c; });
  return map;
}

const isPartial = (c) => !!c && c.start != null;

// How a closure touches one session: 'closed' (in the office and wholly
// inside the closed hours, or any time on a closed day), 'partly' (in the
// office and only partly inside them) or null.
function closureEffect(closure, a) {
  if (!closure || !inOffice(a.treatment_area)) return null;
  if (!isPartial(closure)) return 'closed';
  const s = mins(a.appointment_time);
  const e = s + (Number(a.duration) || 30);
  if (s >= closure.start && e <= closure.end) return 'closed';
  return s < closure.end && closure.start < e ? 'partly' : null;
}

// The session counts as closed (H / Z, no note) given a closure map.
const closedFor = (map, a) => closureEffect(map[day10(a.appointment_date)], a) === 'closed';

// "1:00 PM" from minutes past midnight.
function clock(m) {
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

module.exports = { closureOf, loadClosureMap, isPartial, closureEffect, closedFor, clock, mins };
