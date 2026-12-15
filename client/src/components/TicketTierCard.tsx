import type { TicketTier, TierCode } from '../api/types';
import { formatUsd } from '../lib/format';
import { LOW_STOCK_THRESHOLD, MAX_TICKETS_PER_BOOKING } from '../lib/limits';
import { QuantitySelector } from './QuantitySelector';

const tierAccent: Record<TierCode, string> = {
  VIP: 'bg-amber-400',
  FRONT_ROW: 'bg-violet-500',
  GA: 'bg-sky-500',
};

const tierBlurb: Record<TierCode, string> = {
  VIP: 'Best seats, early entry and exclusive merch.',
  FRONT_ROW: 'Right up against the stage.',
  GA: 'Standing room on the main floor.',
};

interface TicketTierCardProps {
  tier: TicketTier;
  quantity: number;
  max: number;
  limitReached: boolean;
  disabled: boolean;
  onQuantityChange: (quantity: number) => void;
}

export function TicketTierCard({
  tier,
  quantity,
  max,
  limitReached,
  disabled,
  onQuantityChange,
}: TicketTierCardProps) {
  const soldOut = tier.availableQuantity === 0;
  const lowStock =
    !soldOut && tier.availableQuantity <= LOW_STOCK_THRESHOLD;

  const headingId = `tier-${tier.id}`;

  return (
    <article
      aria-labelledby={headingId}
      className={`relative overflow-hidden rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-6 ${
        soldOut ? 'opacity-70' : ''
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1.5 ${tierAccent[tier.code]}`}
      />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 id={headingId} className="text-lg font-semibold">
            {tier.name}
          </h3>

          <p className="mt-1 text-sm text-slate-600">
            {tierBlurb[tier.code]}
          </p>
        </div>

        <p className="text-2xl font-bold tabular-nums">
          {formatUsd(tier.priceCents)}
          <span className="ml-1 text-sm font-normal text-slate-500">
            each
          </span>
        </p>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm">
          {soldOut ? (
            <span className="inline-flex rounded-full bg-slate-200 px-2.5 py-1 font-semibold text-slate-700">
              Sold out
            </span>
          ) : lowStock ? (
            <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-1 font-semibold text-amber-900">
              Only {tier.availableQuantity} left
            </span>
          ) : (
            <span className="text-slate-600">
              <span className="font-semibold text-slate-900 tabular-nums">
                {tier.availableQuantity}
              </span>{' '}
              of {tier.totalQuantity} available
            </span>
          )}
        </p>

        <QuantitySelector
          label={tier.name}
          value={quantity}
          max={max}
          disabled={disabled || soldOut}
          onChange={onQuantityChange}
        />
      </div>

      {limitReached && !soldOut && (
        <p className="mt-3 text-sm text-slate-600">
          Up to {MAX_TICKETS_PER_BOOKING} tickets per booking.
        </p>
      )}
    </article>
  );
}