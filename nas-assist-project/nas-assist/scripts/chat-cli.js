// Talk to the agent in your terminal: npm run chat
import readline from 'node:readline/promises';
import { handleIncoming } from '../src/chat.js';

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
console.log('NAS Assist test chat. Type "exit" to quit.\n');
for (;;) {
  const text = (await rl.question('You: ')).trim();
  if (!text) continue;
  if (text.toLowerCase() === 'exit') break;
  const out = await handleIncoming({ channel: 'cli', userId: 'terminal', text });
  console.log(`\nNAS Assist: ${out.reply}\n${out.handover ? '[handover saved]\n' : ''}`);
}
rl.close();
process.exit(0);
