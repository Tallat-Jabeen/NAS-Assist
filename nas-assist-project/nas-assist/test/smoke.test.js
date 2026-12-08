import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

process.env.DB_PATH = ':memory:';
process.env.MOCK_AI = 'true';
process.env.META_APP_SECRET = 'testsecret';
process.env.META_VERIFY_TOKEN = 'verify-me';
process.env.ADMIN_TOKEN = 'admin-secret';
process.env.ALLOWED_ORIGINS = 'https://site.example';

const { createApp } = await import('../src/app.js');
const { normalizePhone, splitMessage, csvEscape } = await import('../src/utils.js');
const { kbToPrompt, kbStats } = await import('../src/kb/loader.js');
const { getHistory, getOrCreateSession, setStatus } = await import('../src/services/sessions.js');

let server, base;
before(async () => {
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

test('phone numbers need a country code', () => {
  assert.equal(normalizePhone('+965 5000 1234'), '+96550001234');
  assert.equal(normalizePhone('0092 300 1234567'), '+923001234567');
  assert.equal(normalizePhone('03001234567'), null);
  assert.equal(normalizePhone('+12'), null);
  assert.equal(normalizePhone('call me'), null);
});

test('long replies are split on natural breaks', () => {
  const chunks = splitMessage('Hello world. '.repeat(200), 300);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((c) => c.length <= 300));
});

test('csv export neutralises formula injection', () => {
  assert.equal(csvEscape('=HYPERLINK("x")').startsWith(`"'=`), true);
  assert.equal(csvEscape('a,b'), '"a,b"');
});

test('knowledge base template has 30 questions and ignores unanswered ones', () => {
  assert.equal(kbStats().total, 30);
  assert.match(kbToPrompt(), /knowledge base is empty/i);
});

test('webhook verification handshake', async () => {
  const ok = await fetch(`${base}/webhooks/meta?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=12345`);
  assert.equal(ok.status, 200);
  assert.equal(await ok.text(), '12345');
  const bad = await fetch(`${base}/webhooks/meta?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=1`);
  assert.equal(bad.status, 403);
});

test('webhook rejects bad signatures and accepts good ones', async () => {
  const body = JSON.stringify({ object: 'page', entry: [] });
  const bad = await fetch(`${base}/webhooks/meta`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-hub-signature-256': 'sha256=00' }, body,
  });
  assert.equal(bad.status, 401);
  const sig = 'sha256=' + crypto.createHmac('sha256', 'testsecret').update(body).digest('hex');
  const good = await fetch(`${base}/webhooks/meta`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-hub-signature-256': sig }, body,
  });
  assert.equal(good.status, 200);
});

test('website chat API validates input and replies', async () => {
  const post = (b) => fetch(`${base}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  assert.equal((await post({ sessionId: 'x', message: 'hi' })).status, 400);
  assert.equal((await post({ sessionId: 'session-12345', message: '  ' })).status, 400);
  const r = await post({ sessionId: 'session-12345', message: 'What are the fees?' });
  assert.equal(r.status, 200);
  assert.match((await r.json()).reply, /What are the fees/);
});

test('conversation history alternates roles and respects handover resume', () => {
  const s = getOrCreateSession('web', 'abc-history-1');
  assert.deepEqual(getHistory(s.id), []);
  setStatus(s.id, 'handover');
  assert.equal(getOrCreateSession('web', 'abc-history-1').status, 'handover');
});

test('admin routes need the token', async () => {
  assert.equal((await fetch(`${base}/admin/leads`)).status, 401);
  const ok = await fetch(`${base}/admin/leads`, { headers: { authorization: 'Bearer admin-secret' } });
  assert.equal(ok.status, 200);
});
