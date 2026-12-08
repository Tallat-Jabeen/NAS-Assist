import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { webRouter } from './routes/web.js';
import { metaRouter } from './routes/meta.js';
import { adminRouter } from './routes/admin.js';

const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // behind Nginx / a cloud load balancer

  // Keep the raw body: Meta's webhook signature is computed over it
  app.use(express.json({ limit: '200kb', verify: (req, res, buf) => { req.rawBody = buf; } }));

  // Only the chat API is opened to the college website's origins
  app.use(
    '/api',
    cors({
      origin(origin, cb) {
        if (!origin || config.allowedOrigins.includes('*') || config.allowedOrigins.includes(origin)) return cb(null, true);
        cb(null, false);
      },
    })
  );

  app.use(express.static(publicDir, { maxAge: '1h' }));
  app.use(webRouter);
  app.use(metaRouter);
  app.use(adminRouter);
  return app;
}
