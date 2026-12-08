import 'dotenv/config';
import { fileURLToPath } from 'node:url';

const list = (v) => (v || '').split(',').map((s) => s.trim()).filter(Boolean);
const int = (v, d) => (Number.isFinite(parseInt(v, 10)) ? parseInt(v, 10) : d);

export const config = {
  port: int(process.env.PORT, 3000),
  isProd: process.env.NODE_ENV === 'production',
  anthropicKey: process.env.ANTHROPIC_API_KEY || '',
  model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
  mockAi: process.env.MOCK_AI === 'true',
  dbPath: process.env.DB_PATH || './data/nas-assist.db',
  kbPath: process.env.KB_PATH || fileURLToPath(new URL('./kb/knowledge-base.json', import.meta.url)),
  allowedOrigins: list(process.env.ALLOWED_ORIGINS),
  adminToken: process.env.ADMIN_TOKEN || '',
  handoverResumeHours: int(process.env.HANDOVER_RESUME_HOURS, 24),

  meta: {
    graphVersion: process.env.META_GRAPH_VERSION || 'v21.0',
    verifyToken: process.env.META_VERIFY_TOKEN || '',
    appSecret: process.env.META_APP_SECRET || '',
    pageToken: process.env.FB_PAGE_ACCESS_TOKEN || '',
    igToken: process.env.INSTAGRAM_ACCESS_TOKEN || process.env.FB_PAGE_ACCESS_TOKEN || '',
    igAccountId: process.env.INSTAGRAM_ACCOUNT_ID || '',
    igHost: process.env.INSTAGRAM_GRAPH_HOST || 'graph.facebook.com',
    waToken: process.env.WHATSAPP_ACCESS_TOKEN || '',
    waPhoneId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
  },

  commentKeywords: list(process.env.COMMENT_KEYWORDS).map((k) => k.toLowerCase()),
  commentPublicReply:
    process.env.COMMENT_PUBLIC_REPLY ||
    'Thank you for your interest! We have sent you the details in a private message.',

  staff: {
    emails: list(process.env.STAFF_EMAILS),
    whatsappNumbers: list(process.env.STAFF_WHATSAPP_NUMBERS),
    waTemplate: process.env.STAFF_WHATSAPP_TEMPLATE || '',
    waTemplateLang: process.env.STAFF_WHATSAPP_TEMPLATE_LANG || 'en',
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: int(process.env.SMTP_PORT, 587),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'NAS Assist <no-reply@localhost>',
  },
  sheetsWebhookUrl: process.env.SHEETS_WEBHOOK_URL || '',
};
