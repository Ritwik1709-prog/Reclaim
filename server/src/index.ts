import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';

async function bootstrap() {
  await connectDatabase(env.MONGODB_URI);
  const app = createApp();

  const server = app.listen(env.PORT, env.HOST, () => {
    logger.info('RECLAIM API server listening', {
      host: env.HOST,
      port: env.PORT,
      env: env.NODE_ENV
    });
  });

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error('Failed to start RECLAIM API server', {
    error: err instanceof Error ? err.message : String(err)
  });
  process.exit(1);
});
