import crypto from 'node:crypto';

/** Constant-time string comparison. */
export function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/**
 * Accepts only numbers that include a country code (+ or 00 prefix).
 * Returns "+<digits>" or null.
 */
export function normalizePhone(raw) {
  const s = String(raw || '').trim();
  if (!/^[+\d][\d\s\-().]*$/.test(s)) return null;
  let digits = s.replace(/\D/g, '');
  if (s.startsWith('00')) digits = digits.slice(2);
  else if (!s.startsWith('+')) return null; // no country code
  if (digits.length < 8 || digits.length > 15) return null;
  return `+${digits}`;
}

/** Split long text into chunks <= max chars, preferring paragraph/sentence breaks. */
export function splitMessage(text, max = 900) {
  const out = [];
  let rest = String(text || '').trim();
  while (rest.length > max) {
    let cut = rest.lastIndexOf('\n\n', max);
    if (cut < max * 0.4) cut = rest.lastIndexOf('\n', max);
    if (cut < max * 0.4) cut = Math.max(rest.lastIndexOf('. ', max), rest.lastIndexOf('؟ ', max)) + 1;
    if (cut < max * 0.4) cut = rest.lastIndexOf(' ', max);
    if (cut <= 0) cut = max;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

export function csvEscape(v) {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // neutralise spreadsheet formula injection
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const log = (...args) => console.log(new Date().toISOString(), ...args);
export const logError = (...args) => console.error(new Date().toISOString(), ...args);

/** Serialise async work per key (e.g. per conversation) to avoid races. */
const locks = new Map();
export function withLock(key, fn) {
  const prev = locks.get(key) || Promise.resolve();
  const next = prev.catch(() => {}).then(fn);
  locks.set(key, next);
  next.finally(() => { if (locks.get(key) === next) locks.delete(key); }).catch(() => {});
  return next;
}
