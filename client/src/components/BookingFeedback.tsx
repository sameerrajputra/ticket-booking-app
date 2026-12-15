
import type { ApiError } from '../api/client';
import type { Booking, InsufficientInventoryDetails } from '../api/types';
import { formatUsd, pluralize } from '../lib/format';
import { isOutcomeUnknown } from '../lib/idempotency';

/** Outcome of a booking the server answered: confirmed, or payment failed. */
export function BookingResult({
  booking,
  onDone,
}: {
  booking: Booking;
  onDone: () => void;
}) {
  const confirmed = booking.status === 'CONFIRMED';
  const tickets = booking.items.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  return (
    <div
      role="status"
      className={`rounded-2xl p-5 ring-1 ${
        confirmed
          ? 'bg-emerald-50 ring-emerald-200'
          : 'bg-rose-50 ring-rose-200'
      }`}
    >
      <h2
        className={`text-lg font-semibold ${
          confirmed ? 'text-emerald-900' : 'text-rose-900'
        }`}
      >
        {confirmed
          ? 'You’re going! Booking confirmed.'
          : 'Payment failed: no tickets were booked.'}
      </h2>

      {confirmed ? (
        <>
          <ul className="mt-3 space-y-1 text-sm text-emerald-950">
            {booking.items.map((item) => (
              <li
                key={item.tierId}
                className="flex justify-between gap-4"
              >
                <span>
                  {item.quantity} × {item.tierName}
                </span>
                <span className="tabular-nums">
                  {formatUsd(item.subtotalCents)}
                </span>
              </li>
            ))}
          </ul>

          <p className="mt-3 flex justify-between border-t border-emerald-200 pt-3 font-semibold text-emerald-950">
            <span>Charged for {pluralize(tickets, 'ticket')}</span>
            <span className="tabular-nums">
              {formatUsd(booking.totalAmountCents)}
            </span>
          </p>

          <p className="mt-2 text-xs break-all text-emerald-800">
            Booking reference: {booking.id}
          </p>
        </>
      ) : (
        <p className="mt-2 text-sm text-rose-950">
          {booking.failureReason ?? 'The payment did not go through.'}
          {' '}The tickets were released and you were not charged.
          You can try again.
        </p>
      )}

      <button
        type="button"
        onClick={onDone}
        className="mt-4 w-full rounded-xl bg-white px-4 py-2.5 text-sm font-semibold ring-1 ring-slate-300 hover:bg-slate-50"
      >
        {confirmed ? 'Book more tickets' : 'Back to my selection'}
      </button>
    </div>
  );
}

/** Explains a failed booking request and, when safe, offers a retry. */
export function BookingError({
  error,
  onRetry,
  isRetrying,
}: {
  error: ApiError;
  onRetry: () => void;
  isRetrying: boolean;
}) {
  const unknownOutcome = isOutcomeUnknown(error);

  return (
    <div
      role="alert"
      className="rounded-xl bg-amber-50 p-4 text-sm text-amber-950 ring-1 ring-amber-200"
    >
      <p className="font-semibold">{errorTitle(error)}</p>
      <p className="mt-1">{errorBody(error)}</p>

      {unknownOutcome && (
        <button
          type="button"
          onClick={onRetry}
          disabled={isRetrying}
          className="mt-3 rounded-lg bg-amber-900 px-3 py-2 font-semibold text-white hover:bg-amber-950 disabled:opacity-60"
        >
          {isRetrying ? 'Retrying…' : 'Try again'}
        </button>
      )}
    </div>
  );
}

function errorTitle(error: ApiError): string {
  switch (error.errorCode) {
    case 'INSUFFICIENT_INVENTORY':
      return 'Not enough tickets left';
    case 'BOOKING_IN_PROGRESS':
      return 'Still processing your booking';
    case 'NETWORK_ERROR':
      return 'Connection problem';
    case 'VALIDATION_ERROR':
    case 'INVALID_TIER':
      return 'We couldn’t accept that selection';
    default:
      return 'Something went wrong';
  }
}

function errorBody(error: ApiError): string {
  switch (error.errorCode) {
    case 'INSUFFICIENT_INVENTORY': {
      const d = error.details as
        | InsufficientInventoryDetails
        | undefined;

      const next =
        d && d.available > 0
          ? ' Your selection now matches what is left: check it and book again.'
          : ' Please choose another ticket type.';

      return `${error.message}${next}`;
    }

    case 'BOOKING_IN_PROGRESS':
      return 'Your payment is taking longer than usual. Trying again is safe: you will not be charged twice.';

    case 'NETWORK_ERROR':
    case 'INTERNAL_ERROR':
    case 'UNEXPECTED_RESPONSE':
      return 'We can’t tell whether your booking went through. Trying again is safe: it will not book or charge twice.';

    default:
      return error.message;
  }
}
