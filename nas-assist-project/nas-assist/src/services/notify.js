import nodemailer from 'nodemailer';
import { config } from '../config.js';
import { markNotified } from './leads.js';
import { sendWhatsApp, sendWhatsAppTemplate } from './meta.js';
import { log, logError } from '../utils.js';

let transporter;
function mailer() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    });
  }
  return transporter;
}

const leadText = (l) =>
  [
    'New NAS Assist lead',
    `Name: ${l.name}`,
    `Phone: ${l.phone}`,
    `Course interest: ${l.course_interest}`,
    `Channel: ${l.channel}`,
    `Language: ${l.language || 'unknown'}`,
    `Summary: ${l.summary || '-'}`,
    '',
    'Please contact the student and continue the chat personally.',
  ].join('\n');

async function email(l) {
  if (!config.smtp.host || !config.staff.emails.length) return false;
  await mailer().sendMail({
    from: config.smtp.from,
    to: config.staff.emails.join(','),
    subject: `New lead: ${l.name} (${l.course_interest}) via ${l.channel}`,
    text: leadText(l),
  });
  return true;
}

async function whatsapp(l) {
  if (!config.meta.waToken || !config.staff.whatsappNumbers.length) return false;
  for (const to of config.staff.whatsappNumbers) {
    if (config.staff.waTemplate) {
      await sendWhatsAppTemplate(to, config.staff.waTemplate, config.staff.waTemplateLang, [
        l.name, l.phone, l.course_interest, l.channel,
      ]);
    } else {
      await sendWhatsApp(to, leadText(l)); // works only inside the 24h customer-service window
    }
  }
  return true;
}

async function sheet(l) {
  if (!config.sheetsWebhookUrl) return false;
  const res = await fetch(config.sheetsWebhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      time: new Date(l.created_at).toISOString(),
      channel: l.channel,
      name: l.name,
      phone: l.phone,
      course_interest: l.course_interest,
      language: l.language,
      summary: l.summary,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Sheets webhook ${res.status}`);
  return true;
}

/** Alert staff through every configured route. Failures are logged, never thrown. */
export async function notifyStaff(lead) {
  const jobs = { email: email(lead), whatsapp: whatsapp(lead), sheet: sheet(lead) };
  const results = await Promise.allSettled(Object.values(jobs));
  let ok = false;
  Object.keys(jobs).forEach((name, i) => {
    const r = results[i];
    if (r.status === 'fulfilled' && r.value) { ok = true; log(`lead ${lead.id}: notified via ${name}`); }
    if (r.status === 'rejected') logError(`lead ${lead.id}: ${name} notification failed:`, r.reason?.message || r.reason);
  });
  if (ok) markNotified(lead.id);
  else log(`lead ${lead.id}: saved; no notification route configured or all failed (check /admin/leads)`);
}
