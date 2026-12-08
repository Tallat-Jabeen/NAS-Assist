import { createApp } from './app.js';
import { config } from './config.js';
import { kbStats } from './kb/loader.js';
import { log } from './utils.js';

const stats = kbStats();
log(`Knowledge base: ${stats.filledEn}/${stats.total} Q&A answered (EN), ${stats.filledAr} AR, ${stats.filledUr} UR, ${stats.courses} courses`);
if (stats.filledEn < stats.total) log('Tip: run "npm run kb:check" to see which answers are still missing.');
if (!config.adminToken) log('Warning: ADMIN_TOKEN is empty, /admin routes are disabled.');
if (!config.meta.appSecret) log('Warning: META_APP_SECRET is empty, Meta webhooks will be rejected.');

createApp().listen(config.port, () => log(`NAS Assist listening on port ${config.port} (model: ${config.model})`));
