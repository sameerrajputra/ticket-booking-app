
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import type { SimulatedPayment } from './api/types';

import { EventHeader } from './components/EventHeader';
import { TicketTierCard } from './components/TicketTierCard';
import { BookingSummary } from './components/BookingSummary';
import {
  BookingResult,
  BookingError,
} from './components/BookingFeedback';

import { useEvents, useTickets, queryKeys } from './hooks/useCatalog';
import { useBooking } from './hooks/useBooking';
import { MAX_TICKETS_PER_BOOKING } from './lib/limits';
import { MyBookings } from './components/MyBooking';

export function App() {
  const queryClient = useQueryClient();

  const [cart, setCart] = useState<Record<string, number>>({});
  const [simulatePayment, setSimulatePayment] =
    useState<SimulatedPayment>('success');

  const bookingMutation = useBooking();

  const eventsQuery = useEvents();
  const event = eventsQuery.data?.[0];

  const ticketsQuery = useTickets(event?.id);
  const tiers = ticketsQuery.data ?? [];

  const lines = tiers
    .map((tier) => ({
      tier,
      quantity: Math.min(
        cart[tier.id] ?? 0,
        tier.availableQuantity
      ),
    }))
    .filter((line) => line.quantity > 0);

  const selectedTotal = lines.reduce(
    (sum, line) => sum + line.quantity,
    0
  );

  // Refresh inventory and booking history after a booking response.
  useEffect(() => {
    if (!bookingMutation.booking || !event) return;

    queryClient.invalidateQueries({
      queryKey: queryKeys.tickets(event.id),
    });

    queryClient.invalidateQueries({
      queryKey: queryKeys.myBookings(event.id),
    });
  }, [bookingMutation.booking, event, queryClient]);

  function setQuantity(tierId: string, quantity: number) {
    setCart((current) => ({
      ...current,
      [tierId]: quantity,
    }));
  }

  function handleBook() {
    if (!event || lines.length === 0 || bookingMutation.isPending) {
      return;
    }

    bookingMutation.book({
      eventId: event.id,
      items: lines.map(({ tier, quantity }) => ({
        tierId: tier.id,
        quantity,
      })),
      simulatePayment,
    });
  }

  function handleDone() {
    bookingMutation.reset();
    setCart({});
  }

  if (eventsQuery.isLoading) {
    return (
      <main className="grid min-h-screen place-items-center">
        Loading events...
      </main>
    );
  }

  if (eventsQuery.isError) {
    return (
      <main className="mx-auto max-w-3xl p-8">
        <p className="text-red-600">
          Could not load events: {eventsQuery.error.message}
        </p>
        <button onClick={() => eventsQuery.refetch()}>
          Try again
        </button>
      </main>
    );
  }

  if (!event) {
    return (
      <main className="grid min-h-screen place-items-center">
        No events are currently available.
      </main>
    );
  }

  return (
    <>
      <EventHeader event={event} />

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-3 lg:py-10">
        <section
          aria-labelledby="tickets-heading"
          className="lg:col-span-2"
        >
          <h2 id="tickets-heading" className="text-xl font-semibold">
            Choose your tickets
          </h2>

          {ticketsQuery.isLoading && (
            <p className="mt-4 text-slate-600">
              Loading ticket types...
            </p>
          )}

          {ticketsQuery.isError && (
            <div className="mt-4 rounded-xl bg-red-50 p-4 text-red-700">
              <p>{ticketsQuery.error.message}</p>
              <button
                onClick={() => ticketsQuery.refetch()}
                className="mt-2 font-semibold underline"
              >
                Try again
              </button>
            </div>
          )}

          <div className="mt-4 space-y-4">
            {tiers.map((tier) => {
              const quantity = Math.min(
                cart[tier.id] ?? 0,
                tier.availableQuantity
              );

              const otherSelected = selectedTotal - quantity;

              const maxForTier = Math.min(
                tier.availableQuantity,
                MAX_TICKETS_PER_BOOKING - otherSelected
              );

              return (
                <TicketTierCard
                  key={tier.id}
                  tier={tier}
                  quantity={quantity}
                  max={maxForTier}
                  limitReached={
                    selectedTotal >= MAX_TICKETS_PER_BOOKING &&
                    tier.availableQuantity > quantity
                  }
                  disabled={
                    ticketsQuery.isFetching ||
                    bookingMutation.isPending ||
                    Boolean(bookingMutation.booking)
                  }
                  onQuantityChange={(newQuantity) =>
                    setQuantity(tier.id, newQuantity)
                  }
                />
              );
            })}
          </div>
        </section>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          {bookingMutation.booking ? (
            <BookingResult
              booking={bookingMutation.booking}
              onDone={handleDone}
            />
          ) : (
            <BookingSummary
              lines={lines}
              simulatePayment={simulatePayment}
              onSimulatePaymentChange={setSimulatePayment}
              onBook={handleBook}
              isPending={bookingMutation.isPending}
              feedback={
                bookingMutation.error ? (
                  <BookingError
                    error={bookingMutation.error}
                    onRetry={bookingMutation.retry}
                    isRetrying={bookingMutation.isPending}
                  />
                ) : undefined
              }
            />
          )}
        </aside>
      </main>

      <div className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
        <MyBookings eventId={event.id} />
      </div>
    </>
  );
}
