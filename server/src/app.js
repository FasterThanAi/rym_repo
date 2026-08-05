import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import pinoHttp from 'pino-http';
import { randomUUID } from 'node:crypto';
import { env } from './config/env.js';
import { requestId } from './middleware/requestId.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { healthRouter } from './routes/health.routes.js';
import { summaryRouter } from './routes/summary.routes.js';

const allowedExtensionIds = env.ALLOWED_EXTENSION_IDS.split(',')
  .map((id) => id.trim())
  .filter(Boolean);

/**
 * Only a Chrome extension (chrome-extension://<id>) should ever call this
 * API from a browser context. Requests with no Origin header (curl, health
 * checks, server-to-server) are always allowed. In development, localhost
 * origins are allowed too (the Vite dev server, manual testing). In
 * production, if ALLOWED_EXTENSION_IDS is unset we fail open rather than
 * locking everyone out on a first deploy before the extension ID is known —
 * set it as soon as the extension's ID is visible in chrome://extensions.
 */
function corsOriginCheck(origin, callback) {
  if (!origin) return callback(null, true);

  if (env.NODE_ENV !== 'production' && /^https?:\/\/localhost(:\d+)?$/.test(origin)) {
    return callback(null, true);
  }

  if (allowedExtensionIds.length === 0) {
    return callback(null, true);
  }

  const isAllowed = allowedExtensionIds.some((id) => origin === `chrome-extension://${id}`);
  return callback(isAllowed ? null : new Error('Not allowed by CORS'), isAllowed);
}

/**
 * Builds and returns the Express app. Exported separately from index.js
 * (which calls .listen()) so tests can import the app and use supertest
 * without binding a real port.
 */
export function createApp() {
  const app = express();

  // Render (and most PaaS hosts) sit behind a reverse proxy — trust the
  // first hop so req.ip / X-Forwarded-For are read correctly instead of
  // resolving to the proxy's own address.
  if (env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }

  app.use(helmet());
  app.use(cors({ origin: corsOriginCheck }));
  app.use(express.json({ limit: '1mb' }));
  app.use(requestId);
  app.use(
    pinoHttp({
      genReqId: (req) => req.id ?? randomUUID(),
      customLogLevel: (req, res, err) => {
        if (err || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
      autoLogging: env.NODE_ENV !== 'test',
    }),
  );

  app.use('/health', healthRouter);
  app.use('/api/summaries', summaryRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
