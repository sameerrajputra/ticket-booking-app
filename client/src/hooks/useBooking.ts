
import { useRef } from 'react';
import { useMutation } from '@tanstack/react-query';

import { createBooking } from '../api/endpoints';
import type { ApiError } from '../api/client';
import type {
  Booking,
  BookingRequestItem,
  SimulatedPayment,
} from '../api/types';

import { getDemoUserId } from '../lib/demoUser';

interface BookingInput {
  eventId: string;
  items: BookingRequestItem[];
  simulatePayment: SimulatedPayment;
}

export function useBooking() {
  const requestRef = useRef<{
    input: BookingInput;
    idempotencyKey: string;
  } | null>(null);

  const mutation = useMutation<
    Booking,
    ApiError,
    { input: BookingInput; idempotencyKey: string }
  >({
    mutationFn: ({ input, idempotencyKey }) =>
      createBooking({
        eventId: input.eventId,
        userId: getDemoUserId(),
        idempotencyKey,
        items: input.items,
        simulatePayment: input.simulatePayment,
      }),
  });

  function book(input: BookingInput) {
    const idempotencyKey = crypto.randomUUID();

    requestRef.current = {
      input,
      idempotencyKey,
    };

    mutation.mutate({
      input,
      idempotencyKey,
    });
  }

  function retry() {
    if (!requestRef.current) return;

    mutation.mutate(requestRef.current);
  }

  function reset() {
    requestRef.current = null;
    mutation.reset();
  }

  return {
    book,
    retry,
    reset,
    booking: mutation.data,
    error: mutation.error,
    isPending: mutation.isPending,
  };
}
