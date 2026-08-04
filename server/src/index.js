import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDb, disconnectDb } from './config/db.js';

const app = createApp();

await connectDb();

const server = app.listen(env.PORT, () => {
  console.log(`[server] listening on :${env.PORT} (${env.NODE_ENV})`);
});

/** Graceful shutdown: stop accepting connections, close DB, exit within 10s. */
async function shutdown(signal) {
  console.log(`[server] received ${signal}, shutting down gracefully...`);
  const forceExit = setTimeout(() => {
    console.error('[server] shutdown timed out, forcing exit');
    process.exit(1);
  }, 10_000).unref();

  server.close(async () => {
    await disconnectDb();
    clearTimeout(forceExit);
    console.log('[server] shutdown complete');
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
