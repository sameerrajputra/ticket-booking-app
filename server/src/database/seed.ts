import { fileURLToPath } from 'node:url';
import { pool, withTransaction } from './pool.js';

// A fixed ID makes the demo event easy to reference from the frontend, curl
// examples and tests. The schema itself supports any number of events.
export const DEMO_EVENT_ID = '11111111-1111-4111-8111-111111111111';

export const DEMO_TIERS = [
  { code: 'VIP', name: 'VIP', priceCents: 10_000, quantity: 50, sortOrder: 1 },
  { code: 'FRONT_ROW', name: 'Front Row', priceCents: 5_000, quantity: 100, sortOrder: 2 },
  { code: 'GA', name: 'General Admission', priceCents: 1_000, quantity: 500, sortOrder: 3 },
] as const;

/**
 * Reset the demo event to a known state: removes its bookings and restores
 * full inventory
 */
export async function seed(): Promise<void> {
  await withTransaction(async (client) => {
    await client.query('DELETE FROM bookings WHERE event_id = $1', [DEMO_EVENT_ID]);
    await client.query(
      `INSERT INTO events (id, name, venue, venue_timezone, starts_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO UPDATE
         SET name = EXCLUDED.name, venue = EXCLUDED.venue,
             venue_timezone = EXCLUDED.venue_timezone, starts_at = EXCLUDED.starts_at`,
      [DEMO_EVENT_ID, 'Aurora Live: World Tour 2027', 'Madison Square Garden, New York', 'America/New_York', '2027-06-20T00:00:00Z'],
    );
    for (const t of DEMO_TIERS) {
      await client.query(
        `INSERT INTO ticket_tiers (event_id, code, name, price_cents, total_quantity, available_quantity, sort_order)
         VALUES ($1, $2, $3, $4, $5, $5, $6)
         ON CONFLICT (event_id, code) DO UPDATE
           SET name = EXCLUDED.name, price_cents = EXCLUDED.price_cents,
               total_quantity = EXCLUDED.total_quantity,
               available_quantity = EXCLUDED.total_quantity,
               sort_order = EXCLUDED.sort_order`,
        [DEMO_EVENT_ID, t.code, t.name, t.priceCents, t.quantity, t.sortOrder],
      );
    }
  });
}

// Run directly: `npm run db:seed`
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  seed()
    .then(() => console.log(`Seeded demo event ${DEMO_EVENT_ID}`))
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
