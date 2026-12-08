import { Router } from 'express';
import { config } from '../config.js';
import { listLeads, leadsToCsv } from '../services/leads.js';
import { getSession, setStatus } from '../services/sessions.js';
import { reloadKb, kbStats } from '../kb/loader.js';
import { resetPromptCache } from '../ai/prompt.js';
import { safeEqual } from '../utils.js';

export const adminRouter = Router();

adminRouter.use('/admin', (req, res, next) => {
  const token = (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!config.adminToken || !safeEqual(token, config.adminToken)) return res.sendStatus(401);
  next();
});

adminRouter.get('/admin/leads', (req, res) => res.json(listLeads()));

adminRouter.get('/admin/leads.csv', (req, res) => {
  res.type('text/csv').attachment('nas-assist-leads.csv').send(leadsToCsv(listLeads(5000)));
});

// Give a chat back to the bot (e.g. staff finished): POST {"sessionId":"instagram:1789..."}
adminRouter.post('/admin/resume', (req, res) => {
  const id = req.body?.sessionId;
  if (!id || !getSession(id)) return res.status(404).json({ error: 'Unknown session' });
  setStatus(id, 'bot');
  res.json({ ok: true });
});

// Reload the knowledge base after editing the JSON file, without restarting
adminRouter.post('/admin/reload-kb', (req, res) => {
  resetPromptCache();
  res.json({ ok: true, ...kbStats(reloadKb()) });
});
