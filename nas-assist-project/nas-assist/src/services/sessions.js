import { db } from '../db.js';
import { config } from '../config.js';

const now = () => Date.now();

export function getSession(id) {
  return db.prepare('SELECT * FROM sessions WHERE id = ?').get(id);
}

export function getOrCreateSession(channel, userId) {
  const id = `${channel}:${userId}`;
  let s = getSession(id);
  if (!s) {
    db.prepare(
      'INSERT INTO sessions (id, channel, user_id, status, created_at, updated_at) VALUES (?,?,?,?,?,?)'
    ).run(id, channel, String(userId), 'bot', now(), now());
    return getSession(id);
  }
  // Let the bot take over again after the handover period has passed
  if (s.status === 'handover' && s.handover_at && now() - s.handover_at > config.handoverResumeHours * 3600e3) {
    setStatus(id, 'bot');
    s = getSession(id);
  }
  return s;
}

export function setStatus(id, status) {
  db.prepare('UPDATE sessions SET status = ?, handover_at = ?, updated_at = ? WHERE id = ?').run(
    status,
    status === 'handover' ? now() : null,
    now(),
    id
  );
}

export function addMessage(sessionId, role, content) {
  db.prepare('INSERT INTO messages (session_id, role, content, created_at) VALUES (?,?,?,?)').run(
    sessionId, role, content, now()
  );
  db.prepare('UPDATE sessions SET updated_at = ? WHERE id = ?').run(now(), sessionId);
}

/** Recent turns in the shape the AI API expects (alternating, starting with 'user'). */
export function getHistory(sessionId, limit = 20) {
  const rows = db
    .prepare('SELECT role, content FROM messages WHERE session_id = ? ORDER BY id DESC LIMIT ?')
    .all(sessionId, limit)
    .reverse();
  const out = [];
  for (const r of rows) {
    const last = out[out.length - 1];
    if (last && last.role === r.role) last.content += `\n${r.content}`;
    else out.push({ role: r.role, content: r.content });
  }
  while (out.length && out[0].role !== 'user') out.shift();
  return out;
}

/** True if this webhook event id was already handled (Meta retries deliveries). */
export function seenEvent(eventId) {
  const r = db.prepare('INSERT OR IGNORE INTO processed_events (id, created_at) VALUES (?, ?)').run(String(eventId), now());
  return r.changes === 0;
}
