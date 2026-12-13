import 'dotenv/config';
import { z } from 'zod';

// Validate configuration once at startup so a misconfigured deploy fails fast
// instead of failing on the first request.
const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string(),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  DB_POOL_MAX: z.coerce.number().int().positive().default(20),
  MAX_TICKETS_PER_BOOKING: z.coerce.number().int().positive().default(10),
  RESERVATION_TTL_SECONDS: z.coerce.number().int().positive().default(300),
  // Payment simulation (real payments are out of scope)
  PAYMENT_FAILURE_RATE: z.coerce.number().min(0).max(1).default(0),
  PAYMENT_DELAY_MS: z.coerce.number().int().min(0).max(10_000).default(0),
  EXPIRY_SWEEP_INTERVAL_SECONDS: z.coerce.number().int().positive().default(30),
});

export const env = EnvSchema.parse(process.env);
export type Env = typeof env;
