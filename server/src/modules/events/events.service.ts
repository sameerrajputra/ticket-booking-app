import { pool } from "../../database/pool.js";
import { EventDto } from "../../dto/event.dto.js";
import { TicketTierDto } from "../../dto/ticket.dto.js";
import { NotFoundException } from "../../utils/appError.js";

const EVENT_COLUMNS = `id, name, venue, venue_timezone AS "venueTimezone", starts_at AS "startsAt"`;

export const listEventsService = async (): Promise<{ events: EventDto[] }> => {
    const { rows } = await pool.query<EventDto>(`SELECT ${EVENT_COLUMNS} FROM events ORDER BY starts_at`);
    return { events: rows };
}

export const getEventByIdService = async (eventId: string): Promise<EventDto> => {
    const { rows } = await pool.query<EventDto>(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1`, [eventId])
    const event = rows[0]
    if (!event) {
        throw new NotFoundException("Event not found")
    }
    return event;
}

export const getEventTicketsService = async (eventId: string): Promise< { tickets: TicketTierDto[] } > => {
    await getEventByIdService(eventId)
    const { rows } = await pool.query<TicketTierDto>(
        `SELECT id, code, name,
                price_cents AS "priceCents",
                total_quantity AS "totalQuantity",
                available_quantity AS "availableQuantity"
        FROM ticket_tiers WHERE event_id = $1
        ORDER BY sort_order`
        , [eventId]
    )
    return {
        tickets: rows
    };
}