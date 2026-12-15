
import { useQuery } from '@tanstack/react-query';

import {
  getTickets,
  listEvents,
  listMyBookings,
} from '../api/endpoints';

import { getDemoUserId } from '../lib/demoUser';

export const queryKeys = {
  events: ['events'] as const,

  tickets: (eventId: string) =>
    ['tickets', eventId] as const,

  myBookings: (eventId: string) =>
    ['my-bookings', eventId] as const,
};

// Fetch events
export function useEvents() {
  return useQuery({
    queryKey: queryKeys.events,
    queryFn: listEvents,
    staleTime: 60_000,
  });
}

// Fetch ticket availability
export function useTickets(
  eventId: string | undefined,
) {
  return useQuery({
    queryKey: queryKeys.tickets(eventId ?? ''),

    queryFn: () => getTickets(eventId!),

    enabled: eventId !== undefined,

    staleTime: 2_000,

    refetchInterval: 10_000,
  });
}

// Fetch the user's bookings
export function useMyBookings(eventId: string) {
  return useQuery({
    queryKey: queryKeys.myBookings(eventId),

    queryFn: () =>
      listMyBookings(eventId, getDemoUserId()),

    refetchInterval: (query) =>
      query.state.data?.some(
        (booking) => booking.status === 'PENDING',
      )
        ? 3_000
        : false,
  });
}
