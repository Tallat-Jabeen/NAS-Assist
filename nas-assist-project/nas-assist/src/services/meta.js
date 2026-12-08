import crypto from 'node:crypto';
import { config } from '../config.js';
import { splitMessage, safeEqual } from '../utils.js';

const m = config.meta;
const fbBase = () => `https://graph.facebook.com/${m.graphVersion}`;
const igBase = () => `https://${m.igHost}/${m.graphVersion}`;

/** Validate X-Hub-Signature-256 against the raw request body. */
export function verifySignature(req) {
  if (!m.appSecret || !req.rawBody) return false;
  const header = req.get('x-hub-signature-256') || '';
  const expected = 'sha256=' + crypto.createHmac('sha256', m.appSecret).update(req.rawBody).digest('hex');
  return safeEqual(header, expected);
}

async function graphPost(url, token, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Graph API ${res.status} at ${url.split('?')[0]}: ${detail.slice(0, 300)}`);
  }
  return res.json().catch(() => ({}));
}

async function sendChunks(text, max, sendOne) {
  for (const chunk of splitMessage(text, max)) await sendOne(chunk);
}

// ---------- WhatsApp Cloud API ----------
export function sendWhatsApp(to, text) {
  return sendChunks(text, 3500, (body) =>
    graphPost(`${fbBase()}/${m.waPhoneId}/messages`, m.waToken, {
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body, preview_url: true },
    })
  );
}

export function sendWhatsAppTemplate(to, templateName, lang, bodyParams) {
  return graphPost(`${fbBase()}/${m.waPhoneId}/messages`, m.waToken, {
    messaging_product: 'whatsapp',
    to,
    type: 'template',
    template: {
      name: templateName,
      language: { code: lang },
      components: [{ type: 'body', parameters: bodyParams.map((t) => ({ type: 'text', text: String(t).slice(0, 200) })) }],
    },
  });
}

// ---------- Facebook Messenger ----------
export function sendMessenger(psid, text) {
  return sendChunks(text, 1800, (body) =>
    graphPost(`${fbBase()}/me/messages`, m.pageToken, {
      messaging_type: 'RESPONSE',
      recipient: { id: psid },
      message: { text: body },
    })
  );
}

// ---------- Instagram ----------
export function sendInstagramDM(igsid, text) {
  return sendChunks(text, 900, (body) =>
    graphPost(`${igBase()}/me/messages`, m.igToken, { recipient: { id: igsid }, message: { text: body } })
  );
}

/** One private reply per comment, allowed within 7 days of the comment. */
export function privateReplyToComment(commentId, text) {
  return graphPost(`${igBase()}/me/messages`, m.igToken, {
    recipient: { comment_id: commentId },
    message: { text: text.slice(0, 950) },
  });
}

export function replyToComment(commentId, text) {
  return graphPost(`${igBase()}/${commentId}/replies`, m.igToken, { message: text });
}
