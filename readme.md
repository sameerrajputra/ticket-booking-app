# Concert Ticket Booking

Ticket booking app for a single concert across three tiers (VIP, Front Row, GA). It has a React + Vite frontend, an Express API, and Postgres migrations. Auth, real payments, and production deployment aren't part of this—payments are mocked, and stock safety is handled in Postgres.

Tiers in the seed data:

* VIP: \$100 (50)

* Front Row: \$50 (100)

* General Admission: \$10 (500)

Stack:

* `client/`: React 19, TypeScript, Vite, Tailwind CSS, TanStack Query

* `server/`: Node.js, TypeScript, Express 5, `pg` with raw SQL (no ORM)

* Postgres 16 via Docker Compose

## Running it locally

Needs Docker and Node.js 22 LTS (22.22.2+) or 24.15+.

```bash
npm run setup
npm run dev
```

`npm run setup` installs dependencies across root, `server`, and `client`, creates `server/.env` if missing, starts Postgres, applies migrations, and seeds the event. Re-running `npm run db:seed` resets stock back to full and clears existing bookings.

`npm run dev` starts both the API (`http://localhost:4000`) and UI (`http://localhost:5173`) in one terminal, prefixing logs with `[api]` and `[web]`. Vite proxies `/api/*` requests to the backend so CORS isn't an issue locally.

| Root script | What it does |
| --- | --- |
| `npm run setup` | First-time setup (keeps existing `server/.env`, re-seeds demo stock) |
| `npm run dev` | Run API and UI together |
| `npm run db:up` / `db:down` | Start / stop Postgres (data persists in a Docker volume) |
| `npm run db:migrate` / `db:seed` | Run SQL migrations / reset demo event |

You can also run each package on its own:

```bash
docker compose up -d --wait
cd server && cp -n .env.example .env && npm install && npm run db:migrate && npm run db:seed && npm run dev
cd client && npm install && npm run dev
```

If port 5432 is already in use, stop the conflicting Postgres instance or change the host port in `docker-compose.yml` and `DATABASE_URL` in `server/.env`.

### Configuration

Env vars are validated with Zod at startup in `server/src/config/` so invalid config fails immediately rather than at request time. Defaults are in `server/.env.example`:

* `PORT` (default `4000`)

* `DATABASE_URL` (local `ticketing` DB)

* `CORS_ORIGIN` (default `http://localhost:5173`)

* `DB_POOL_MAX` (default `20` connections per API process)

* `MAX_TICKETS_PER_BOOKING` (default `10`, across all tiers in one booking)

* `RESERVATION_TTL_SECONDS` (default `300`, how long an unpaid hold lasts)

* `EXPIRY_SWEEP_INTERVAL_SECONDS` (default `30`, how often expired holds are released)

* `PAYMENT_FAILURE_RATE` (`0`–`1`, random failure chance when `simulatePayment` isn't sent)

* `PAYMENT_DELAY_MS` (default `0`, artificial latency to see in-flight UI states)

In `client/`, `API_URL` sets the dev proxy target (default `http://localhost:4000`).

## Project layout

```text
server/
  src/
    app.ts, index.ts          # Express setup, startup, graceful shutdown, expiry worker
    config/                   # Zod env validation and HTTP status config
    database/                 # pg pool, withTransaction helper, SQL migrations, runner, seed
    dto/, enum/, utils/       # DTOs, error code enums, AppError
    modules/events/           # event and tier queries
    modules/bookings/         # validation, reservation service, idempotency, lifecycle transitions
    modules/payments/         # mock payment gateway
  scripts/load-test.mjs       # dependency-free load generator
client/
  src/
    api/                      # typed fetch wrapper, endpoints, response types
    hooks/                    # TanStack Query hooks (useBooking handles idempotency)
    lib/                      # idempotency rules, formatting, demo user, client limits
    components/               # header, tier cards, stepper, summary, feedback, bookings table
```

## How a booking flows

1. Validate headers and body, merge duplicate `tierId` entries, and sort items by `tierId`.

2. Check `(event_id, user_id, idempotency_key)` for an existing booking (return `200` if already settled, or `409` if payload differs or payment is still in progress).

3. **Transaction A:** verify tiers belong to the event and fetch prices, insert a `PENDING` booking, atomically decrement `available_quantity` on each tier, and insert `booking_items`. Commit.

4. Run the mock payment outside any database transaction.

5. **Transaction B:** conditionally move status from `PENDING` to `CONFIRMED` or `FAILED`. On failure, restock `available_quantity` in the same transaction.

6. If the server crashes between step 3 and step 5, a background worker runs every 30s to release expired `PENDING` bookings (`expires_at <= now()`) and restore their stock.

## Data model

Schema migrations live in `server/src/database/migrations/` and run forward-only under a Postgres advisory lock so multiple instances can't run migrations concurrently.

* `events`: `id`, `name`, `venue`, `venue_timezone` (IANA zone like `America/New_York`), `starts_at` (`timestamptz`)

* `ticket_tiers`: `id`, `event_id`, `code` (`VIP`, `FRONT_ROW`, `GA`), `price_cents`, `total_quantity`, `available_quantity` with `CHECK (available_quantity >= 0 AND available_quantity <= total_quantity)`

* `bookings`: `id`, `event_id`, `user_id`, `status` (`PENDING`, `CONFIRMED`, `FAILED`, `EXPIRED`), `idempotency_key`, `request_hash`, `total_amount_cents`, `expires_at` (with a partial index where `status = 'PENDING'`)

* `booking_items`: `id`, `booking_id`, `ticket_tier_id`, `quantity` (`CHECK (quantity > 0)`), `unit_price_cents`

All money values are stored as integer cents and formatted to USD only for display. The server always computes totals from database prices and ignores any client-provided amounts. `unit_price_cents` is snapshotted on `booking_items` so historical records stay accurate if tier prices change later.

## API

Responses use a consistent `{ "message": "...", "data": { ... } }` envelope.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/events` | Events ordered by start time |
| `GET` | `/api/events/:eventId` | Single event |
| `GET` | `/api/events/:eventId/tickets` | Tiers with price and current availability (`Cache-Control: max-age=2`) |
| `POST` | `/api/events/:eventId/bookings` | Book one or more tiers |
| `GET` | `/api/events/:eventId/bookings` | Caller's bookings for the event, newest first (all statuses) |
| `GET` | `/api/bookings/:bookingId` | Single booking (`404` if missing or owned by another user) |
| `GET` | `/health/live`, `/health/ready` | Liveness and DB readiness check (`503` if DB is unreachable) |

### Booking request example

```http
POST /api/events/11111111-1111-4111-8111-111111111111/bookings
X-User-Id: alice
Idempotency-Key: 6f1c2a9e-1d7b-4c55-9a51-2f8e7d0b3c41
Content-Type: application/json

{
  "items": [
    { "tierId": "<VIP id>", "quantity": 2 },
    { "tierId": "<GA id>", "quantity": 1 }
  ],
  "simulatePayment": "success"
}
```

* `X-User-Id` (required): mock user ID, 1–64 chars (`[A-Za-z0-9_-]`).

* `Idempotency-Key` (required): 8–100 printable ASCII chars, generated per booking attempt.

* `items`: 1–20 entries, positive integer quantities, total tickets `<= MAX_TICKETS_PER_BOOKING`. Duplicate tier IDs are merged.

* `simulatePayment` (optional): `"success"` or `"fail"`. Defaults to success unless `PAYMENT_FAILURE_RATE` triggers a failure.

### Response (`201 Created`)

```json
{
  "message": "Booking created successfully",
  "data": {
    "id": "53d5d194-eb7d-43ab-8e93-76e12a30e255",
    "eventId": "11111111-1111-4111-8111-111111111111",
    "status": "CONFIRMED",
    "currency": "USD",
    "totalAmountCents": 21000,
    "failureReason": null,
    "expiresAt": "2026-12-14T18:30:42.781Z",
    "createdAt": "2026-12-14T18:25:42.781Z",
    "updatedAt": "2026-12-14T18:25:42.798Z",
    "items": [
      {
        "tierId": "3db9511f-…",
        "tierCode": "VIP",
        "tierName": "VIP",
        "quantity": 2,
        "unitPriceCents": 10000,
        "subtotalCents": 20000
      },
      {
        "tierId": "503f3497-…",
        "tierCode": "GA",
        "tierName": "General Admission",
        "quantity": 1,
        "unitPriceCents": 1000,
        "subtotalCents": 1000
      }
    ]
  }
}
```

A declined payment also returns `201` with `"status": "FAILED"` and a `failureReason`—the booking attempt is recorded, and no tickets are deducted.

### HTTP status codes

| Status | When |
| --- | --- |
| 200 | Read succeeded, or idempotent replay (`Idempotent-Replayed: true`) |
| 201 | New booking created (`CONFIRMED` or `FAILED`) |
| 400 | Invalid headers, IDs, quantities, malformed JSON, or ticket limit exceeded |
| 404 | Unknown event, booking, or route; or a booking belonging to another user |
| 409 | Insufficient inventory, idempotency key reused with a different body, or booking already in progress |
| 500 | Unexpected server error |
| 503 | `/health/ready` only: database unreachable |

## Preventing double booking

Tickets are interchangeable quantities per tier rather than specific numbered seats. Two users booking the same ticket means racing for the last available unit(s) of a tier.

### Atomic SQL decrement

Stock is never read into Node memory and written back. Checking availability and decrementing happen in one `UPDATE` statement (`server/src/modules/bookings/bookings.service.ts`):

```sql
UPDATE ticket_tiers
   SET available_quantity = available_quantity - $qty
 WHERE id = $tierId
   AND event_id = $eventId
   AND available_quantity >= $qty;
```

When two buyers hit the last ticket at the same time under Postgres's default `READ COMMITTED` isolation:

1. Buyer A acquires the row lock, sees `available_quantity >= 1`, and updates it to `0`.

2. Buyer B blocks on the row lock until Buyer A commits.

3. Once Buyer A commits, Postgres re-evaluates the `WHERE` clause against the newly committed row (`0 >= 1` is false).

4. Buyer B gets `rowCount = 0`, rolls back its transaction, and returns `409`.

### Extra safeguards

* **DB constraints:** `CHECK (available_quantity >= 0 AND available_quantity <= total_quantity)` blocks negative stock or over-restocking even if a query has a bug.

* **All-or-nothing multi-tier bookings:** all tiers in a request are updated in one transaction; if any tier is short, the whole transaction rolls back.

* **Deadlock avoidance:** items are sorted by `tierId` before running updates so multi-tier bookings always lock rows in the same order.

* **Short lock duration:** the payment call runs after commit, so row locks are held for milliseconds rather than waiting on external network calls.

*(Note: if assigned seating were required later, each seat would be a row with status `AVAILABLE` / `HELD` / `SOLD`, claimed via `UPDATE seats SET status = 'HELD' ... WHERE id = ANY($ids) AND status = 'AVAILABLE'` or `SELECT ... FOR UPDATE SKIP LOCKED` for best-available selection.)*

## Idempotency & reservation lifecycle

* **Idempotency:** Each booking request requires an `Idempotency-Key`, enforced by `UNIQUE (event_id, user_id, idempotency_key)` plus a SHA-256 hash of the normalized payload (merged and sorted items + `simulatePayment`).

  * Same key + same normalized body + settled -> `200` with `Idempotent-Replayed: true`.

  * Same key + different body -> `409` (`IDEMPOTENCY_KEY_REUSED`).

  * Same key while original is still `PENDING` -> `409` (`BOOKING_IN_PROGRESS`), signaling the client to retry shortly rather than treating an unfinished payment as final.

  * Concurrent identical requests hitting a unique index violation (`23505`) catch the error outside the aborted transaction and replay the winning booking.

  * Failed stock checks roll back without saving the key so the user can retry with the same key if stock frees up.

* **Conditional state transitions:** `UPDATE bookings SET status = ... WHERE id = $1 AND status = 'PENDING'` ensures only one transition wins. Status update and restock happen in the same transaction so stock is returned at most once.

* **Expiry worker:** Every 30s, a background loop claims expired `PENDING` rows using `SELECT ... FOR UPDATE SKIP LOCKED` in small transactions so multiple API instances won't collide. If a payment finishes after expiry, the booking is already `EXPIRED` and won't be confirmed (a real system would trigger a refund here).

## Frontend & global user support

Single-page app showing the event header, tier cards, booking summary, and the user's booking history:

* **Availability & sold-out handling:** Ticket counts refresh every 10s, on window focus, and after booking attempts. If a tier sells out mid-checkout (`409`), availability refetches and the UI clamps the selected quantity to whatever remains.

* **Safe client retries:** `src/lib/idempotency.ts` generates one `Idempotency-Key` per logical booking attempt—reusing it on network errors, 5xx responses, or `BOOKING_IN_PROGRESS` (which auto-retries up to 3 times, 1s apart), and generating a fresh key once an attempt settles or the user changes quantities.

* **Global users:** Event timestamps are stored in UTC (`timestamptz`) alongside the venue's IANA timezone so the UI displays both venue local time and the buyer's browser local time. All pricing displays in USD via `Intl.NumberFormat`.

* **Mock user & UX:** Generates a demo `X-User-Id` in `localStorage`, caps total tickets per booking at 10 in the UI to match the server limit, and handles loading skeletons, empty states, and live-region feedback for errors/confirmations.

## Scaling and reliability considerations

The brief sets targets of 99.99% availability, \~1M DAU, 50k concurrent users, and a sub-500ms p95 booking latency. None of that is deployed in this local repo, so here is how the architecture would evolve to meet those numbers.

### Horizontal API scaling & read replicas

The API tier is completely stateless (no in-memory session or stock state), so it can be scaled out horizontally across at least 3 availability zones behind a load balancer routing only to instances passing `/health/ready`:

* Multiple Node instances spread out HTTP parsing, Zod validation, request hashing, and concurrent connections waiting on the payment gateway so a single event loop isn't overwhelmed during a 50k-user spike.

* Rolling deployments rely on the existing graceful shutdown hook (stop accepting new connections, finish in-flight requests, close the DB pool) so deploys don't drop active bookings.

* Because each API instance runs the 30-second expiry sweep, `SELECT ... FOR UPDATE SKIP LOCKED` lets all replicas run the sweeper safely without colliding on the same expired rows.

* Most traffic is read-heavy (50k users polling availability every 10s is \~5k req/s). Static frontend assets and `GET /events` or `/tickets` endpoints can sit behind a CDN with short TTLs (`Cache-Control: max-age=2` is already set on availability) backed by **Postgres read replicas** or a short-TTL Redis cache. Slightly stale display numbers are fine because the primary database remains the authority on writes.

### Connection pooling & write contention on popular tiers

Scaling out API servers solves compute and network concurrency, but it also sends more simultaneous requests to the primary database:

* Put **PgBouncer** in transaction mode in front of Postgres so that `(API replicas × DB_POOL_MAX)` doesn't exhaust Postgres connection limits.

* When thousands of buyers try to book the same tier at once, Postgres serializes them on that single `ticket_tiers` row lock. To keep p95 under 500ms:

  * Move the `ticket_tiers` `UPDATE` to the very end of Transaction A right before `COMMIT`, so the row lock isn't held while inserting into `bookings` and `booking_items`.

  * Split high-demand tiers into multiple bucket rows (for example, 16 rows per tier) and decrement a random bucket with fallback to the others. That cuts single-row lock contention roughly 16x while keeping total availability as a `SUM` across buckets.

  * Add a virtual waiting room / queue at the edge during major on-sales to meter incoming booking requests to a rate Postgres can drain within the 500ms budget.

### Database HA, failover, and global traffic

* Run managed Postgres with a **synchronous standby replica in another availability zone** and automatic failover, plus point-in-time recovery backups and a cross-region standby replica for disaster recovery. Forward-only additive migrations keep schema updates zero-downtime. If a primary failover takes 20–30 seconds, CDN/read-replica catalog views stay up and clients safely retry interrupted bookings using the same `Idempotency-Key`.

* Serve static assets and cached reads from CDN edges close to global users, while routing booking writes to a single primary region near the venue. Cross-region distributed consensus on every ticket write would blow past the 500ms budget, whereas a single cross-region round trip (\~100–250ms) to one primary still fits if lock wait times stay low.

* Instrument p50/p95/p99 booking latency, `409` rates, connection pool wait times, row lock waits (`pg_stat_activity`), and expiry worker releases with structured logs and request tracing.

## Trade-offs and decisions

| Decision | Chosen | Alternative | Why |
| --- | --- | --- | --- |
| Inventory model | Quantity per tier | One row per seat | Tiers are interchangeable; updating one counter row is simpler and faster than locking individual seat rows. |
| Concurrency control | Conditional `UPDATE` in Postgres | `SELECT … FOR UPDATE`, `SERIALIZABLE`, Redis locks | Single atomic statement without retry loops or a separate lock store that could drift from DB state. |
| Data access | `pg` + plain SQL | ORM | Keeps locking queries, constraints, and partial indexes explicit and easy to inspect. |
| Payment timing | Outside transaction + conditional transition | Inside transaction | Avoids holding database row locks during external network calls; requires `PENDING` state and expiry cleanup. |
| Unpaid holds | 5-min TTL + background worker | No holds | Prevents lost inventory if a process crashes mid-payment. |
| Idempotency scope | `(event_id, user_id, idempotency_key)` + body hash | Global keys | Prevents cross-user key collisions and catches accidental key reuse with modified payloads. |
| Concurrent replay | `409 BOOKING_IN_PROGRESS` | Blocking until first request finishes | Avoids holding extra HTTP connections open; client retries safely with the same key. |
| Declined payment | `201` with `status: FAILED` | `402` error | Persists the booking record with a failure reason so the user can view it in history. |
| Availability updates | Short cache headers + polling | WebSockets / SSE | Much simpler to cache and scale horizontally; push updates can be added later for live on-sales. |

## Assumptions and out of scope

* **Assumptions:** Single active demo event in seed data (schema supports multiple events), USD currency only, `X-User-Id` header standing in for authentication, and a 10-ticket per-booking cap.

* **Out of scope:** Real auth/user management, real payment gateway integration, rate limiting (`429`), multi-region deployment, and assigned seat maps.