# NAS Assist: AI Auto-Response Agent

Multilingual AI agent for NAS International College of London (Pakistan Campus).
It answers student and parent questions on Instagram (DMs and comments), Facebook Messenger,
WhatsApp and the website chat, replies in the student's language, and hands over to the
admissions team after collecting name, phone number and course interest.

This is **Option C** of the project plan (custom build with an AI API and Meta's official APIs).

## How it works

```
Student ──► Instagram / Messenger / WhatsApp ──► Meta webhook ─┐
Student ──► Website widget ──► POST /api/chat ─────────────────┤
                                                               ▼
                                              src/chat.js  (one conversation per person)
                                                               ▼
                                      src/ai/agent.js  ── Claude + approved knowledge base
                                                               │ tool: handover_to_staff
                                                               ▼
                          SQLite (leads, history) ─► email / WhatsApp / Google Sheet alert to staff
```

## Project structure

```
nas-assist/
├── src/
│   ├── server.js            Starts the server
│   ├── app.js               Express app (CORS, raw body for signatures, routes)
│   ├── config.js            All settings read from .env
│   ├── chat.js              Channel-independent message handling (locks, dedupe, handover silence)
│   ├── db.js                SQLite schema
│   ├── utils.js             Phone validation, message splitting, CSV safety
│   ├── ai/
│   │   ├── prompt.js        System prompt: rules + knowledge base
│   │   └── agent.js         Claude call, handover tool, fallback message
│   ├── kb/
│   │   ├── knowledge-base.json   YOUR approved content (30 Q&A template)
│   │   └── loader.js
│   ├── routes/
│   │   ├── web.js           POST /api/chat (website widget)
│   │   ├── meta.js          /webhooks/meta (WhatsApp, Messenger, Instagram DMs + comments)
│   │   └── admin.js         Leads export, resume chat, reload KB (token protected)
│   └── services/
│       ├── meta.js          Send APIs + webhook signature check
│       ├── sessions.js      Conversation history and status
│       ├── leads.js         Lead storage and CSV
│       └── notify.js        Email, WhatsApp and Google Sheet alerts
├── public/
│   ├── widget.js            Embeddable chat widget (English/Arabic quick replies, RTL aware)
│   └── demo.html            Test page
├── scripts/                 chat-cli.js (terminal chat), kb-check.js
├── test/smoke.test.js
├── docs/                    META_SETUP.md, TIKTOK.md, GOOGLE_SHEET.md
├── Dockerfile, docker-compose.yml, .env.example
```

## Quick start (Week 2 target: Instagram + website)

1. Install Node.js 20 or newer, then:
   ```bash
   npm install
   cp .env.example .env      # fill in ANTHROPIC_API_KEY, ADMIN_TOKEN and the rest
   ```
2. **Fill the knowledge base** in `src/kb/knowledge-base.json` with approved answers
   (English, Arabic reviewed by a fluent speaker, Urdu later). Check progress:
   ```bash
   npm run kb:check
   ```
   The agent only uses entries that have an `answer_en`. Nothing is invented for you:
   fees, dates and addresses must come from management.
3. Test locally without any social account:
   ```bash
   npm run chat              # talk to the agent in the terminal
   npm start                 # then open http://localhost:3000/demo.html
   npm test                  # automated checks (no API key needed)
   ```
   Set `MOCK_AI=true` to test plumbing without calling the AI.
4. Add the widget to the college website:
   ```html
   <script src="https://YOUR-SERVER/widget.js" defer></script>
   ```
   and put the website address in `ALLOWED_ORIGINS`.
5. Connect the social channels: follow `docs/META_SETUP.md`.

## Deployment

Any server with HTTPS works (Meta requires HTTPS for webhooks). Docker example:

```bash
docker compose up -d --build
```

Put Nginx or a cloud load balancer in front for HTTPS. Keep `data/` on a persistent volume:
it holds conversations and leads. Webhook URL to give Meta: `https://YOUR-SERVER/webhooks/meta`.

## Handover and leads

- The agent collects name, phone (must include country code) and course interest one at a time,
  then calls `handover_to_staff`. The phone number is validated in code, not just by the AI.
- The lead is saved in SQLite and staff are alerted by every configured route
  (email, WhatsApp, Google Sheet). Download all leads: `GET /admin/leads.csv`
  with header `Authorization: Bearer <ADMIN_TOKEN>`.
- After handover the bot stays silent on social channels so staff can reply personally from the
  Instagram / Facebook / WhatsApp inbox. It resumes after `HANDOVER_RESUME_HOURS`, or immediately with
  `POST /admin/resume {"sessionId":"instagram:<id>"}`.
- Website visitors have no staff inbox, so the bot keeps replying and tells them the team will phone them.

## Safety measures built in

- Answers only from the approved knowledge base; says so and offers handover when it does not know.
- Webhook signatures verified (`META_APP_SECRET`); duplicate deliveries ignored.
- Collects only name, phone and course interest; refuses card, ID or password details.
- Rate limit on the website API; admin routes need a token; CSV export blocks formula injection.
- Message content is not written to logs.
- If the AI service fails, a trilingual fallback asks for name and phone.

## Testing checklist (from the plan)

Run these with real staff questions in every language before the demo: all 30 questions, same-language
replies, Roman Urdu and mixed messages, wrong-fee traps ("is it 50% cheaper?"), angry messages,
questions outside the knowledge base, voice notes, handover at night, staff notification arriving.

## Known limits

- **TikTok** has no general public inbox API. See `docs/TIKTOK.md` for the honest status and workaround.
- This code was tested with the included automated tests and mock AI. It has not been run against live
  Meta accounts or the live AI service here, so expect to adjust small details (permissions, token types,
  Graph API version) during account setup. Check Meta's current docs for the Instagram messaging endpoint
  variant you use (`INSTAGRAM_GRAPH_HOST` in `.env`).
- WhatsApp alerts to staff outside the 24-hour window need an approved message template.
- No CRM integration, payments or voice calls (out of scope per the plan).
