import { env } from './config/env.config.js'
import { createApp } from './app.js'
import { pool } from './database/pool.js'

const server = createApp().listen(env.PORT, () => {
    console.log(`API is listening on port ${env.PORT}`)
})

function shutdown(signal: string) {
    console.log(`${signal} received, shutting down...`);
    server.close(() => {
      pool.end().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  }
  
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));