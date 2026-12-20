import http from 'node:http';
import { env } from './config/environment.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import app from './app.js';

let server;
let isShuttingDown = false;

async function startServer() {
  try {
    // Connect to MongoDB before accepting requests
    await connectDatabase(env.MONGODB_URI);

    server = http.createServer(app);
    server.listen(env.PORT, () => {
      console.log(`[server] Running in ${env.NODE_ENV} mode on port ${env.PORT}`);
    });
  } catch (error) {
    console.error('[server] Failed to start:', error.message);
    process.exit(1);
  }
}

async function shutdown(signal, exitCode = 0) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`\n[server] Received ${signal}. Starting graceful shutdown...`);

  const forceExitTimer = setTimeout(() => {
    console.error('[server] Forced shutdown after timeout');
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      console.log('[server] HTTP server closed');
    }
    await disconnectDatabase();
    console.log('[database] Connection closed');
    clearTimeout(forceExitTimer);
    process.exit(exitCode);
  } catch (error) {
    console.error('[server] Error during shutdown:', error.message);
    clearTimeout(forceExitTimer);
    process.exit(1);
  }
}

process.on('SIGINT', () => shutdown('SIGINT', 0));
process.on('SIGTERM', () => shutdown('SIGTERM', 0));
process.on('unhandledRejection', (reason) => {
  console.error('[server] Unhandled promise rejection:', reason);
  shutdown('unhandledRejection', 1);
});
process.on('uncaughtException', (error) => {
  console.error('[server] Uncaught exception:', error);
  shutdown('uncaughtException', 1);
});

startServer();
