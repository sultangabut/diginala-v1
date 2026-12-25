import 'dotenv/config';
import compression from 'compression';
import express from 'express';
import { HOST, IS_PRODUCTION, PORTS } from './config.ts';
import { closeDb, getDb, startDbMaintenance } from './db.ts';
import { createApiRouter, flushProductViews, startViewsFlush, stopViewsFlush } from './routes.ts';
import { corsMiddleware } from './security.ts';
import { ensureStorageDirectories } from './storage.ts';

getDb();
ensureStorageDirectories();

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(compression({ threshold: 1024 }));
app.use(corsMiddleware);

// Preserve raw body for HMAC webhook verification
app.use(
  express.json({
    limit: '1mb',
    verify: (req, _res, buf) => {
      (req as express.Request).rawBody = buf;
    },
  }),
);

// Prevent search engines from indexing the API microservice (api.diginala.com)
app.use((_req, res, next) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/robots.txt', (_req, res) => {
  res.type('text/plain; charset=utf-8').send('User-agent: *\nDisallow: /\n');
});

app.use(createApiRouter());

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[diginala-api] Unhandled error:', err);
  res.status(500).json({ error: 'Terjadi kesalahan internal server.' });
});

startDbMaintenance();
startViewsFlush();

const server = app.listen(PORTS.api, HOST, () => {
  console.log(`[diginala-api] Listening on http://${HOST}:${PORTS.api} (${IS_PRODUCTION ? 'production' : 'development'})`);
});

function shutdown() {
  stopViewsFlush();
  server.close(() => {
    void flushProductViews().finally(() => {
      closeDb();
      process.exit(0);
    });
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
