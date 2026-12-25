import { createServer } from 'node:http';
import { createApp } from './app.js';
import { bootstrap } from './bootstrap.js';
import { prisma } from './config/database.js';
import { ENV } from './config/env.js';
import { startScheduler, stopScheduler } from './events/scheduler.js';
import { EventBus } from './shared/events/event-bus.js';
import { createLogger } from './shared/utils/logger.js';

const log = createLogger('server');
const SHUTDOWN_LIMIT_MS = 10_000;

async function start() {
  await bootstrap();
  EventBus.start();
  startScheduler();

  const server = createServer(createApp()).listen({ port: ENV.PORT, host: ENV.HOST }, () => {
    log.info(`Listening on http://localhost:${ENV.PORT}`, { mode: ENV.NODE_ENV, sandbox: ENV.SANDBOX_MODE });
  });
  server.on('error', (error) => {
    log.error('Could not start the server', { error: error.message });
    process.exit(1);
  });

  let isStopping = false;
  const shutdown = () => {
    if (isStopping) return;
    isStopping = true;
    log.info('Shutting down');
    setTimeout(() => process.exit(1), SHUTDOWN_LIMIT_MS).unref();
    stopScheduler();
    server.close(async () => {
      await EventBus.stop();
      await prisma.$disconnect();
      process.exit(0);
    });
    server.closeIdleConnections();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((error: Error) => {
  log.error('Startup failed', { error: error.message });
  process.exit(1);
});
