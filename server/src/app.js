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

/**
 * Builds and returns the Express app. Exported separately from index.js
 * (which calls .listen()) so tests can import the app and use supertest
 * without binding a real port.
 */
export function createApp() {
  const app = express();

  app.use(helmet());
  // Phase 9 replaces this with a real allowlist (chrome-extension:// origins).
  app.use(cors());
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
