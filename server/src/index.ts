import { env } from './config/env.config.js'
import { createApp } from './app.js'
import { pool } from './database/pool.js'
import { startBookingExpiryWorker } from './modules/bookings/bookings.lifecycle.js'

const server = createApp().listen(env.PORT, () => {
    console.log(`API is listening on port ${env.PORT}`)
})

// Started here rather than in createApp() so tests control expiry themselves.
const stopWorker = startBookingExpiryWorker(env.EXPIRY_SWEEP_INTERVAL_SECONDS * 1000);

function shutdown(signal: string) {
    console.log(`${signal} received, shutting down...`);
    stopWorker();
    server.close(() => {
      pool.end().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  }
  
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));