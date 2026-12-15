import { ApiError } from '../api/client';

/**
 * Idempotency-Key rules for the booking button.
 *
 * One key identifies one logical booking attempt. The server guarantees that
 * the same key never books twice.
 */
export interface PendingAttempt {
  key: string;
  /** Description of what this key was used for. */
  fingerprint: string;
}

/** Key to send for this submit: reuse the pending attempt's key only if the request is unchanged. */
export function keyForSubmit(pending: PendingAttempt | null, fingerprint: string): PendingAttempt {
  if (pending && pending.fingerprint === fingerprint) return pending;
  return { key: crypto.randomUUID(), fingerprint };
}

/** True when we cannot know whether the server booked, so a retry must reuse the key. */
export function isOutcomeUnknown(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true;
  return error.statusCode === 0 || error.statusCode >= 500 || error.errorCode === 'BOOKING_IN_PROGRESS';
}

/** Stable description of a request: same cart in any order gives the same fingerprint. */
export function requestFingerprint(
  items: ReadonlyArray<{ tierId: string; quantity: number }>,
  simulatePayment: string,
): string {
  const sorted = [...items].sort((a, b) => a.tierId.localeCompare(b.tierId));
  return JSON.stringify({ items: sorted, simulatePayment });
}
