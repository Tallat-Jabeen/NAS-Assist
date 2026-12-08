import { getOrCreateSession, seenEvent } from './services/sessions.js';
import { runAgent } from './ai/agent.js';
import { addMessage } from './services/sessions.js';
import { withLock, logError } from './utils.js';

/**
 * Channel-independent entry point.
 *
 * @param {object} p
 * @param {string} p.channel   'web' | 'whatsapp' | 'messenger' | 'instagram' | 'instagram_comment' | 'cli'
 * @param {string} p.userId    id of the person on that channel
 * @param {string} p.text      message text ('' for non-text messages)
 * @param {string} [p.eventId] unique id used to ignore duplicate webhook deliveries
 * @param {(text: string) => Promise<void>} [p.send]  sends the reply on the channel
 * @returns {Promise<{reply: string|null, handover: boolean, silent: boolean}>}
 */
export async function handleIncoming({ channel, userId, text, eventId, send }) {
  if (eventId && seenEvent(eventId)) return { reply: null, handover: false, silent: true };

  // Comments and DMs from the same person share one conversation
  const convoChannel = channel === 'instagram_comment' ? 'instagram' : channel;

  return withLock(`${convoChannel}:${userId}`, async () => {
    const session = getOrCreateSession(convoChannel, userId);

    // A staff member owns the chat on social channels: the bot stays quiet
    if (session.status === 'handover' && convoChannel !== 'web' && convoChannel !== 'cli') {
      addMessage(session.id, 'user', text || '[non-text message]');
      return { reply: null, handover: true, silent: true };
    }

    const result = await runAgent({ session, channel, text });
    if (send && result.reply) {
      try {
        await send(result.reply);
      } catch (err) {
        logError(`send failed on ${channel}:`, err.message);
      }
    }
    return { ...result, silent: false };
  });
}
