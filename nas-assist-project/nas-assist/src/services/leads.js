import { db } from '../db.js';
import { csvEscape } from '../utils.js';

export function saveLead({ sessionId, channel, name, phone, courseInterest, language, summary }) {
  const info = db
    .prepare(
      `INSERT INTO leads (session_id, channel, name, phone, course_interest, language, summary, created_at)
       VALUES (?,?,?,?,?,?,?,?)`
    )
    .run(sessionId, channel, name, phone, courseInterest, language || null, summary || null, Date.now());
  return db.prepare('SELECT * FROM leads WHERE id = ?').get(info.lastInsertRowid);
}

export function markNotified(id) {
  db.prepare('UPDATE leads SET notified = 1 WHERE id = ?').run(id);
}

export function listLeads(limit = 500) {
  return db.prepare('SELECT * FROM leads ORDER BY id DESC LIMIT ?').all(limit);
}

export function leadsToCsv(rows) {
  const cols = ['id', 'created_at', 'channel', 'name', 'phone', 'course_interest', 'language', 'summary', 'notified'];
  const lines = [cols.join(',')];
  for (const r of rows) {
    lines.push(cols.map((c) => csvEscape(c === 'created_at' ? new Date(r[c]).toISOString() : r[c])).join(','));
  }
  return lines.join('\n');
}
