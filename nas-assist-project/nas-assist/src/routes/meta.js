import { Router } from 'express';
import { config } from '../config.js';
import { handleIncoming } from '../chat.js';
import {
  verifySignature, sendWhatsApp, sendMessenger, sendInstagramDM,
  privateReplyToComment, replyToComment,
} from '../services/meta.js';
import { safeEqual, log, logError } from '../utils.js';

export const metaRouter = Router();

// Webhook verification (Meta calls this once when you save the webhook URL)
metaRouter.get('/webhooks/meta', (req, res) => {
  const { 'hub.mode': mode, 'hub.verify_token': token, 'hub.challenge': challenge } = req.query;
  if (mode === 'subscribe' && config.meta.verifyToken && safeEqual(token || '', config.meta.verifyToken)) {
    return res.status(200).send(String(challenge));
  }
  res.sendStatus(403);
});

// All events for WhatsApp, Messenger and Instagram arrive here
metaRouter.post('/webhooks/meta', (req, res) => {
  if (!verifySignature(req)) return res.sendStatus(401);
  res.sendStatus(200); // acknowledge fast; Meta retries slow responses
  processPayload(req.body).catch((e) => logError('webhook processing error:', e.message));
});

async function processPayload(body) {
  if (!body || !body.object) return;
  for (const entry of body.entry || []) {
    if (body.object === 'whatsapp_business_account') await whatsappEntry(entry);
    else if (body.object === 'page') await messengerEntry(entry);
    else if (body.object === 'instagram') await instagramEntry(entry);
  }
}

// ---------- WhatsApp ----------
async function whatsappEntry(entry) {
  for (const change of entry.changes || []) {
    const value = change.value || {};
    for (const msg of value.messages || []) {
      let text = '';
      if (msg.type === 'text') text = msg.text?.body || '';
      else if (msg.type === 'button') text = msg.button?.text || '';
      else if (msg.type === 'interactive') {
        text = msg.interactive?.button_reply?.title || msg.interactive?.list_reply?.title || '';
      }
      await handleIncoming({
        channel: 'whatsapp',
        userId: msg.from,
        text,
        eventId: `wa:${msg.id}`,
        send: (t) => sendWhatsApp(msg.from, t),
      });
    }
  }
}

// ---------- Messenger ----------
async function messengerEntry(entry) {
  for (const ev of entry.messaging || []) {
    if (!ev.message || ev.message.is_echo) continue;
    const psid = ev.sender?.id;
    if (!psid) continue;
    await handleIncoming({
      channel: 'messenger',
      userId: psid,
      text: ev.message.text || '',
      eventId: `fb:${ev.message.mid}`,
      send: (t) => sendMessenger(psid, t),
    });
  }
}

// ---------- Instagram (DMs and comments) ----------
async function instagramEntry(entry) {
  for (const ev of entry.messaging || []) {
    if (!ev.message || ev.message.is_echo) continue;
    const igsid = ev.sender?.id;
    if (!igsid || igsid === config.meta.igAccountId) continue;
    await handleIncoming({
      channel: 'instagram',
      userId: igsid,
      text: ev.message.text || '',
      eventId: `ig:${ev.message.mid}`,
      send: (t) => sendInstagramDM(igsid, t),
    });
  }
  for (const change of entry.changes || []) {
    if (change.field === 'comments') await instagramComment(change.value || {});
  }
}

function commentWanted(text) {
  const kws = config.commentKeywords;
  if (!kws.length) return true;
  const t = text.toLowerCase();
  return kws.some((k) => t.includes(k));
}

async function instagramComment(c) {
  const igsid = c.from?.id;
  if (!c.id || !igsid || igsid === config.meta.igAccountId) return; // ignore our own comments
  if (c.parent_id) return; // ignore replies in a thread (prevents loops)
  const text = String(c.text || '');
  if (!commentWanted(text)) return;

  // 1) short public reply, 2) full answer as a private reply (DM)
  replyToComment(c.id, config.commentPublicReply).catch((e) => logError('public comment reply failed:', e.message));
  await handleIncoming({
    channel: 'instagram_comment',
    userId: igsid,
    text: `[Instagram comment] ${text}`,
    eventId: `igc:${c.id}`,
    send: (t) => privateReplyToComment(c.id, t),
  });
  log('instagram comment handled');
}
