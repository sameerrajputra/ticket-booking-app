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