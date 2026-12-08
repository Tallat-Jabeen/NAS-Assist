import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { handleIncoming } from '../chat.js';
import { logError } from '../utils.js';
import { FALLBACK_REPLY } from '../ai/agent.js';

export const webRouter = Router();

const limiter = rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many messages. Please wait a moment.' },
});

webRouter.get('/api/health', (req, res) => res.json({ ok: true }));

webRouter.post('/api/chat', limiter, async (req, res) => {
  const { sessionId, message } = req.body || {};
  if (typeof sessionId !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(sessionId)) {
    return res.status(400).json({ error: 'Invalid sessionId' });
  }
  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'Message is required' });
  }
  try {
    const out = await handleIncoming({ channel: 'web', userId: sessionId, text: message });
    res.json({ reply: out.reply, handover: out.handover });
  } catch (err) {
    logError('web chat error:', err.message);
    res.status(500).json({ reply: FALLBACK_REPLY, handover: false });
  }
});
