
import type { ReactNode } from 'react';
import type { SimulatedPayment, TicketTier } from '../api/types';
import { formatUsd, pluralize } from '../lib/format';

export interface SummaryLine {
  tier: TicketTier;
  quantity: number;
}

interface BookingSummaryProps {
  lines: SummaryLine[];
  simulatePayment: SimulatedPayment;
  onSimulatePaymentChange: (value: SimulatedPayment) => void;
  onBook: () => void;
  isPending: boolean;
  feedback?: ReactNode;
}

export function BookingSummary({
  lines,
  simulatePayment,
  onSimulatePaymentChange,
  onBook,
  isPending,
  feedback,
}: BookingSummaryProps) {
  const tickets = lines.reduce(
    (sum, line) => sum + line.quantity,
    0
  );

  const estimatedCents = lines.reduce(
    (sum, line) => sum + line.quantity * line.tier.priceCents,
    0
  );

  return (
    <section
      aria-labelledby="summary-heading"
      className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-6"
    >
      <h2 id="summary-heading" className="text-lg font-semibold">
        Your booking
      </h2>

      {lines.length === 0 ? (
        <p className="mt-3 text-sm text-slate-600">
          No tickets selected yet. Use + on a ticket type to add some.
        </p>
      ) : (
        <ul className="mt-3 space-y-2 text-sm">
          {lines.map(({ tier, quantity }) => (
            <li
              key={tier.id}
              className="flex justify-between gap-4"
            >
              <span>
                {quantity} × {tier.name}
              </span>

              <span className="tabular-nums">
                {formatUsd(quantity * tier.priceCents)}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 border-t border-slate-200 pt-4">
        <p className="flex justify-between text-base font-semibold">
          <span>Estimated total</span>
          <span className="tabular-nums">
            {formatUsd(estimatedCents)}
          </span>
        </p>

        <p className="mt-1 text-xs text-slate-500">
          All prices in USD. The final amount is confirmed when you book.
        </p>
      </div>

      <fieldset className="mt-5 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
        <legend className="px-1 text-xs font-semibold tracking-wide text-slate-600 uppercase">
          Demo: simulated payment
        </legend>

        <div className="flex gap-4 text-sm">
          {(['success', 'fail'] as const).map((value) => (
            <label
              key={value}
              className="flex cursor-pointer items-center gap-2"
            >
              <input
                type="radio"
                name="simulate-payment"
                value={value}
                checked={simulatePayment === value}
                onChange={() => onSimulatePaymentChange(value)}
                className="size-4 accent-indigo-600"
              />

              {value === 'success'
                ? 'Payment succeeds'
                : 'Payment is declined'}
            </label>
          ))}
        </div>
      </fieldset>

      {feedback && <div className="mt-4">{feedback}</div>}

      <button
        type="button"
        onClick={onBook}
        disabled={tickets === 0 || isPending}
        aria-busy={isPending}
        className="mt-5 w-full rounded-xl bg-indigo-600 px-4 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
      >
        {isPending
          ? 'Booking…'
          : tickets === 0
            ? 'Select tickets to book'
            : `Book ${pluralize(tickets, 'ticket')} · ${formatUsd(estimatedCents)}`}
      </button>
    </section>
  );
}