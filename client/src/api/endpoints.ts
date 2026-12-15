
import { apiFetch } from './client';

import type {
  Booking,
  BookingRequestItem,
  ConcertEvent,
  SimulatedPayment,
  TicketTier,
} from './types';

// GET /api/events
export function listEvents(): Promise<ConcertEvent[]> {
  return apiFetch('/api/events');
}

// GET /api/events/:id/tickets
export function getTickets(
  eventId: string,
): Promise<TicketTier[]> {
  return apiFetch(`/api/events/${eventId}/tickets`);
}

// GET /api/events/:id/bookings
export function listMyBookings(
  eventId: string,
  userId: string,
): Promise<Booking[]> {
  return apiFetch(
    `/api/events/${eventId}/bookings`,
    {
      headers: {
        'X-User-Id': userId,
      },
    },
  );
}

export interface CreateBookingRequest {
  eventId: string;
  userId: string;
  idempotencyKey: string;
  items: BookingRequestItem[];
  simulatePayment: SimulatedPayment;
}

// POST /api/events/:id/bookings
export function createBooking(
  req: CreateBookingRequest,
): Promise<Booking> {
  return apiFetch(
    `/api/events/${req.eventId}/bookings`,
    {
      method: 'POST',

      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': req.userId,
        'Idempotency-Key': req.idempotencyKey,
      },

      body: JSON.stringify({
        items: req.items,
        simulatePayment: req.simulatePayment,
      }),
    },
  );
}
