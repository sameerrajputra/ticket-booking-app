import { DbClient, pool, withTransaction } from "../../database/pool.js";

export async function confirmBooking(bookingId: string): Promise<boolean> {
    const result = await pool.query(
        `UPDATE bookings SET status = 'CONFIRMED', updated_at = now()
        WHERE id = $1 AND status = 'PENDING'`,
        [bookingId],
    );
    return result.rowCount === 1;
}

export function failBooking(bookingId: string, reason: string): Promise<boolean> {
    return withTransaction((client) => releaseBooking(client, bookingId, 'FAILED', reason));
}

async function releaseBooking(
    client: DbClient,
    bookingId: string,
    status: 'FAILED' | 'EXPIRED',
    reason: string,
  ): Promise<boolean> {
    const transition = await client.query(
      `UPDATE bookings SET status = $2::booking_status, failure_reason = $3, updated_at = now()
        WHERE id = $1 AND status = 'PENDING'`,
      [bookingId, status, reason],
    );
    if (transition.rowCount !== 1) return false;

    const { rows: items } = await client.query<{ ticket_tier_id: string; quantity: number }>(
      `SELECT ticket_tier_id, quantity FROM booking_items
        WHERE booking_id = $1 ORDER BY ticket_tier_id`,
      [bookingId],
    );
    for (const item of items) {
      await client.query(
        'UPDATE ticket_tiers SET available_quantity = available_quantity + $2 WHERE id = $1',
        [item.ticket_tier_id, item.quantity],
      );
  }
  return true;
  }

  /**
 * Release PENDING holds whose expires_at has passed
 * Release expired PENDING bookings to restore reserved inventory.
 * Each booking uses a short transaction to avoid conflicts with other
 * inventory updates. SKIP LOCKED allows multiple worker to run safely.
 */
export async function expireStaleBookings(maxBatch = 100): Promise<number> {
  let expired = 0;
  while (expired < maxBatch) {
    const released = await withTransaction(async (client) => {
      const { rows: [stale] } = await client.query<{ id: string }>(
        `SELECT id FROM bookings
          WHERE status = 'PENDING' AND expires_at <= now()
          ORDER BY expires_at
          LIMIT 1
          FOR UPDATE SKIP LOCKED`,
      );
      if (!stale) return null;
      return releaseBooking(client, stale.id, 'EXPIRED', 'Reservation expired before payment completed.');
    });
    if (released === null) break;
    if (released) expired += 1;
  }
  return expired;
}

/** Run the worker on an interval. Returns a function that stops it. */
export function startBookingExpiryWorker(intervalMs: number): () => void {
  console.log('Woker started')
  let running = false;
  const timer = setInterval(async () => {
    if (running) return; // never overlap runs if one is slow
    running = true;
    try {
      const count = await expireStaleBookings();
      if (count > 0) console.log(`Booking expiry worker released ${count} booking(s).`);
    } catch (err) {
      console.error('Booking expiry worker failed:', err);
    } finally {
      running = false;
    }
  }, intervalMs);
  timer.unref(); // do not keep the process alive just for the worker
  return () => clearInterval(timer);
}