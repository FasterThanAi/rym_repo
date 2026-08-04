import mongoose from 'mongoose';
import { env } from './env.js';

const READY_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * Connect to MongoDB with exponential-backoff retry.
 * Does not throw on final failure — the server still boots and
 * GET /health reports the real connection state, rather than crashing
 * the whole process because Atlas hiccuped once.
 * @param {{ logger?: import('pino').Logger, retries?: number }} [opts]
 */
export async function connectDb(opts = {}) {
  const { logger = console, retries = 3 } = opts;

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
      logger.info?.('[db] connected') ?? logger.log('[db] connected');
      return;
    } catch (err) {
      const isLast = attempt === retries;
      const msg = `[db] connection attempt ${attempt}/${retries} failed: ${err.message}`;
      logger.warn?.(msg) ?? logger.warn(msg);
      if (isLast) {
        logger.error?.('[db] all connection attempts exhausted; server will start anyway') ??
          logger.error('[db] all connection attempts exhausted; server will start anyway');
        return;
      }
      const backoffMs = 500 * 2 ** (attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }
}

/** @returns {'disconnected'|'connected'|'connecting'|'disconnecting'} */
export function getDbStatus() {
  return READY_STATES[mongoose.connection.readyState] ?? 'unknown';
}

/** Gracefully close the mongoose connection (used on SIGTERM). */
export async function disconnectDb() {
  await mongoose.connection.close();
}
