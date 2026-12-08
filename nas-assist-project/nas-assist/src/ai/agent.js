import Anthropic from '@anthropic-ai/sdk';
import { config } from '../config.js';
import { getSystemPrompt } from './prompt.js';
import { addMessage, getHistory, getSession, setStatus } from '../services/sessions.js';
import { saveLead } from '../services/leads.js';
import { notifyStaff } from '../services/notify.js';
import { normalizePhone, log, logError } from '../utils.js';

const client = config.anthropicKey
  ? new Anthropic({ apiKey: config.anthropicKey, timeout: 30000, maxRetries: 2 })
  : null;

if (!client && !config.mockAi) logError('ANTHROPIC_API_KEY is not set: the agent will only send the fallback message.');

const MAX_INPUT_CHARS = 1500;
const MAX_TOOL_ROUNDS = 4;

export const FALLBACK_REPLY =
  'Sorry, I am having a technical problem. Please share your name and phone number (with country code) and our team will contact you.\n' +
  'عذراً، لدينا مشكلة تقنية. يرجى إرسال اسمكم ورقم هاتفكم مع رمز الدولة وسيتواصل معكم فريقنا.\n' +
  'معذرت، تکنیکی مسئلہ ہے۔ براہِ کرم اپنا نام اور فون نمبر (ملک کے کوڈ کے ساتھ) بھیجیں، ہماری ٹیم آپ سے رابطہ کرے گی۔';

const TOOLS = [
  {
    name: 'handover_to_staff',
    description:
      "Save the student's contact details and notify the admissions team so a person continues the chat. " +
      'Call only after you have the name, a phone number with country code, and the course of interest.',
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: "Student's or parent's full name" },
        phone: { type: 'string', description: 'Phone number including country code, e.g. +965XXXXXXXX or +92XXXXXXXXXX' },
        course_interest: { type: 'string', description: 'Course the student is interested in' },
        language: { type: 'string', description: 'Language the student is writing in, e.g. English, Arabic, Urdu, Roman Urdu' },
        summary: { type: 'string', description: 'One or two sentences in English: what the student asked or needs' },
      },
      required: ['name', 'phone', 'course_interest', 'summary'],
    },
  },
];

function runHandoverTool(input, session, channel) {
  const current = getSession(session.id);
  if (current?.status === 'handover') {
    return { message: 'Details were already saved for this chat. Tell the student the team has them.', handover: true };
  }
  const name = String(input.name || '').trim().slice(0, 100);
  const course = String(input.course_interest || '').trim().slice(0, 150);
  const phone = normalizePhone(input.phone);
  if (name.length < 2) return { message: 'The name is missing. Ask the student for their full name.', isError: true };
  if (!phone) {
    return {
      message: 'The phone number is invalid or has no country code (+ or 00). Ask the student again for a number with country code.',
      isError: true,
    };
  }
  if (!course) return { message: 'The course of interest is missing. Ask the student which course they want.', isError: true };

  const lead = saveLead({
    sessionId: session.id,
    channel,
    name,
    phone,
    courseInterest: course,
    language: String(input.language || '').slice(0, 40),
    summary: String(input.summary || '').slice(0, 500),
  });
  setStatus(session.id, 'handover');
  notifyStaff(lead).catch((e) => logError('notifyStaff crashed:', e.message));
  log(`lead ${lead.id} saved from ${channel}`);
  return { message: 'Saved and staff notified. Now confirm to the student that the team will contact them shortly.', handover: true };
}

function textOf(content) {
  return content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
}

/**
 * Run one student turn through the agent.
 * @returns {{reply: string, handover: boolean}}
 */
export async function runAgent({ session, channel, text }) {
  const clean = String(text || '').trim().slice(0, MAX_INPUT_CHARS) || '[non-text message]';
  addMessage(session.id, 'user', clean);

  if (config.mockAi) {
    const reply = `[mock] NAS Assist received: ${clean}`;
    addMessage(session.id, 'assistant', reply);
    return { reply, handover: false };
  }
  if (!client) return { reply: FALLBACK_REPLY, handover: false };

  const messages = getHistory(session.id);
  const alreadyHandedOver = getSession(session.id)?.status === 'handover';
  const state = `Current channel: ${channel}. Handover already done for this chat: ${alreadyHandedOver ? 'yes' : 'no'}.`;
  let handover = false;

  try {
    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const res = await client.messages.create({
        model: config.model,
        max_tokens: 700,
        system: [
          { type: 'text', text: getSystemPrompt(), cache_control: { type: 'ephemeral' } },
          { type: 'text', text: state },
        ],
        tools: TOOLS,
        messages,
      });

      if (res.stop_reason !== 'tool_use') {
        const reply = textOf(res.content);
        if (!reply) break;
        addMessage(session.id, 'assistant', reply);
        return { reply, handover };
      }

      messages.push({ role: 'assistant', content: res.content });
      const results = [];
      for (const block of res.content.filter((b) => b.type === 'tool_use')) {
        const out = block.name === 'handover_to_staff'
          ? runHandoverTool(block.input || {}, session, channel)
          : { message: 'Unknown tool.', isError: true };
        if (out.handover) handover = true;
        results.push({ type: 'tool_result', tool_use_id: block.id, content: out.message, is_error: !!out.isError });
      }
      messages.push({ role: 'user', content: results });
    }
  } catch (err) {
    logError('AI call failed:', err?.status || '', err?.message || err);
  }
  addMessage(session.id, 'assistant', FALLBACK_REPLY);
  return { reply: FALLBACK_REPLY, handover };
}
