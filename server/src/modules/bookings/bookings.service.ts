import { env } from "../../config/env.config.js";
import { HTTPSTATUS } from "../../config/http.config.js";
import { isUniqueViolation } from "../../database/error.js";
import { DbClient, pool, withTransaction } from "../../database/pool.js";
import { BookingDto, BookingItemDto, CreateBookingInput, CreateBookingResult } from "../../dto/booking.dto.js";
import { TierRow } from "../../dto/ticket.dto.js";
import { AppError, BadRequestException, HttpException, NotFoundException } from "../../utils/appError.js";
import { chargePayment } from "../payment/payment.service.js";
import { confirmBooking, failBooking } from "./bookings.lifecycle.js";

export const createBookingService = async (body: CreateBookingInput): Promise<CreateBookingResult> => {
    // Checking to see if the request is already processed
    const existing = await findBookingByKey(body)
    if (existing) return replay(existing, body.requestHash)
    
    let bookingId: string;
    try {
        bookingId = await reserveBooking(body)
    } catch (err) {
        // Another request may have inserted the same key while we were checking.
        // The unique constraint we defined in our sequel catches and gets failed
        // with code 23505.
        //
        // Failed inventory checks roll back the booking, so the key remains available
        // for a retry when tickets become available.
        if (isUniqueViolation(err, 'bookings_idempotency_unique')) {
            const winner = await findBookingByKey(body);
            if (winner) return replay(winner, body.requestHash);
        }
        throw err;
    }

    // Inventory is now held by a committed PENDING booking, and no locks are held
    // while we wait on the payment gateway to process. If the payment gateway doesn't 
    // succeed, we will run a cronjob function to release the hold after TTL.
    const bookingReserved = await findBookingById(bookingId)
    const payment = await chargePayment({
        bookingId,
        amountCents: bookingReserved!.totalAmountCents,
        currency: 'USD',
        simulate: body.simulatePayment,
    })

    if (payment.status === 'succeeded') {
        const bookingConfirmed = await confirmBooking(bookingId);
        if (!bookingConfirmed) {
            // Booking got cancelled because the update scenario didn't match 
            // for eg: payment processing might have taken time and the hold might have expired
            console.warn(`Booking ${bookingId}: payment succeeded after the hold expired; refund needed.`);
        }
    } else {
        // In case payment fails
        await failBooking(bookingId, payment.reason);
    }
    const booking = await findBookingById(bookingId);
    return { booking: toBookingDto(booking!), replayed: false };
}

/**
 * 
 * Reserve inventory for every requested tier and record a PENDING booking,
 * all in One transaction: either every tier is reserved or none is
 */
const reserveBooking = async (body: CreateBookingInput): Promise<string> => {
    const { eventId, userId, idempotencyKey, requestHash, items } = body

    // Booking is done as a transaction so that we can rollback in case of error
    return withTransaction(async(client) => {
        const event = await client.query('SELECT 1 FROM events WHERE id = $1', [eventId])
        if (event.rowCount === 0) throw new NotFoundException('Event not found')

        // Checking ticket price tier from the database and also
        // checking if the tier belongs to tat specific event_id
        const tierIds = items.map((i) => i.tierId)
        console.log('tierIds', tierIds)
        const { rows: tiers } = await client.query<TierRow>(
            `SELECT id, code, name, price_cents
            FROM ticket_tiers
            WHERE event_id = $1 AND id = ANY($2::uuid[])`,
            [eventId, tierIds]
        )
        const tierById = new Map(tiers.map((t) => [t.id, t]))
        const unknown = tierIds.filter((id) => !tierById.has(id))
        if (unknown.length) {
            throw new BadRequestException('One or more ticket tiers do not belong to this event.')
        }

        const totalAmountCents = items.reduce(
            (sum, items) => sum + items.quantity * tierById.get(items.tierId)!.price_cents,
            0
        )

        const { rows: [booking] } = await client.query<{ id: string }>(
            `INSERT INTO bookings
                    (event_id, user_id, status, idempotency_key, request_hash, total_amount_cents, expires_at)
             VALUES ($1, $2, 'PENDING', $3, $4, $5, now() + make_interval(secs => $6))
             RETURNING id`,
            [eventId, userId, idempotencyKey, requestHash, totalAmountCents, env.RESERVATION_TTL_SECONDS],
          );
        const bookingId = booking!.id;

        // Prevents overselling by checking and decrementing inventory in one UPDATE.
        // Postgres locks the row, so concurrent requests wait and re-check the
        // available quantity after the previous transaction commits. If there isn't
        // enough stock left, the UPDATE affects no rows and the transaction rolls back.
        //
        // Items are sorted by tier ID so concurrent bookings lock rows in the same
        // order, reducing the chance of deadlocks.
        for (const item of items) {
            const result = await client.query(
                `UPDATE ticket_tiers
                SET available_quantity = available_quantity - $3
                WHERE id = $1 AND event_id = $2 AND available_quantity >= $3`,
                [item.tierId, eventId, item.quantity],
            )
            if (result.rowCount !== 1) {
                // throwing rolls back the whole transaction
                // everything is completed or rolled back
                await throwInsufficientInventory(client, tierById.get(item.tierId)!, item.quantity) 
            }
        }

        // Price per item is saved, so later price changes never alter a booking.
        for (const item of items) {
            await client.query(
                `INSERT INTO booking_items (booking_id, ticket_tier_id, quantity, unit_price_cents)
                VALUES ($1, $2, $3, $4)`,
                [bookingId, item.tierId, item.quantity, tierById.get(item.tierId)!.price_cents],
            );
        }
        return bookingId
    })
}

const findBookingByKey = async (input: CreateBookingInput) => {
    const { rows } = await pool.query<{ id: string }>(
        `SELECT id FROM bookings
        WHERE event_id = $1 AND user_id = $2 and idempotency_key = $3`,
        [input.eventId, input.userId, input.idempotencyKey]
    )
    return rows[0] ? findBookingById(rows[0].id) : null
}

const findBookingById = async (bookingId: string, db: Pick<DbClient, 'query'> = pool): Promise<(BookingDto & { userId: string, requestHash: string }) | null> => {
    const { rows: [b] } = await db.query(
        `SELECT id, event_id, user_id, status, request_hash, total_amount_cents,
        failure_reason, expires_at, updated_at
        FROM bookings where id = $1`,
        [bookingId]
    )
    if (!b) return null;

    const { rows: items } = await db.query<BookingItemDto>(
        `SELECT bi.ticket_tier_id AS "tierID",
        t.code AS "tierCode",
        t.name AS "tierName",
        bi.quantity,
        bi.unit_price_cents AS "unitPriceCents",
        bi.quantity * bi.unit_price_cents AS "subtotalCents"
        FROM booking_items bi
        JOIN ticket_tiers t on t.id = bi.ticket_tier_id
        WHERE bi.booking_id = $1
        ORDER by t.sort_order`,
        [bookingId]
    )

    return {
        id: b.id,
        eventId: b.event_id,
        userId: b.user_id,
        requestHash: b.request_hash,
        status: b.status,
        currency: 'USD',
        totalAmountCents: b.total_amount_cents,
        failureReason: b.failure_reason,
        expiresAt: b.expires_at,
        createdAt: b.created_at,
        updatedAt: b.updated_at,
        items,
    }
}


const replay = (booking: BookingDto & { requestHash: string }, requestHash: string): CreateBookingResult => {
    if (booking.requestHash !== requestHash) {
        throw new HttpException(
            'This Idempotency-Key was already used for a different booking request.',
            HTTPSTATUS.CONFLICT,
            'IDEMPOTENCY_KEY_REUSED'
        )
    }

    if (booking.status === "PENDING") {
        throw new HttpException(
            'A request with this Idempotency-Key is still being processed. Retry shortly.',
            HTTPSTATUS.CONFLICT,
            'BOOKING_IN_PROGRESS'
        )
    }

    return { booking: toBookingDto(booking), replayed: true };
}

export const toBookingDto = (b: BookingDto & { userId?: string; requestHash?: string }): BookingDto => {
    const { userId: _u, requestHash: _h, ...dto } = b;
    return dto;
}

const throwInsufficientInventory = async (client: DbClient, tier: TierRow, requested: number): Promise<never> => {
    const { rows } = await client.query<{ available_quantity: number }>(
        'SELECT available_quantity FROM ticket_tiers WHERE id = $1',
        [tier.id],
    )
    const available = rows[0]?.available_quantity ?? 0
    throw new HttpException(
        available === 0
      ? `${tier.name} tickets are sold out.`
      : `Only ${available} ${tier.name} ticket(s) left; you requested ${requested}.`,
      HTTPSTATUS.CONFLICT,
      'INSUFFICIENT_INVENTORY'
    )
}

// Get booking by booking id
export async function getBookingForUserService(bookingId: string, userId: string): Promise<BookingDto> {
    const booking = await findBookingById(bookingId);
    if (!booking || booking.userId !== userId) throw new NotFoundException('Booking not found');
    return toBookingDto(booking);
}

// List all user bookings
export async function listUserBookingsService(eventId: string, userId: string): Promise<BookingDto[]> {
    const event = await pool.query('SELECT 1 FROM events WHERE id = $1', [eventId]);
    if (event.rowCount === 0) throw new NotFoundException('Event not found');
  
    const { rows } = await pool.query<Omit<BookingDto, 'currency'>>(
      `SELECT b.id,
              b.event_id           AS "eventId",
              b.status,
              b.total_amount_cents AS "totalAmountCents",
              b.failure_reason     AS "failureReason",
              b.expires_at         AS "expiresAt",
              b.created_at         AS "createdAt",
              b.updated_at         AS "updatedAt",
              coalesce(
                json_agg(
                  json_build_object(
                    'tierId',         bi.ticket_tier_id,
                    'tierCode',       t.code,
                    'tierName',       t.name,
                    'quantity',       bi.quantity,
                    'unitPriceCents', bi.unit_price_cents,
                    'subtotalCents',  bi.quantity * bi.unit_price_cents
                  ) ORDER BY t.sort_order
                ) FILTER (WHERE bi.id IS NOT NULL),
                '[]'
              ) AS items
         FROM bookings b
         LEFT JOIN booking_items bi ON bi.booking_id = b.id
         LEFT JOIN ticket_tiers t   ON t.id = bi.ticket_tier_id
        WHERE b.event_id = $1 AND b.user_id = $2
        GROUP BY b.id
        ORDER BY b.created_at DESC, b.id DESC -- id: deterministic order on equal timestamps`,
      [eventId, userId],
    );
    return rows.map((row) => ({ ...row, currency: 'USD' }));
  }