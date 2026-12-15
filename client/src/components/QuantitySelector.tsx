interface QuantitySelectorProps {
    label: string;
    value: number;
    max: number;
    disabled?: boolean;
    onChange: (value: number) => void;
  }
  
export function QuantitySelector({
label,
value,
max,
disabled = false,
onChange,
}: QuantitySelectorProps) {
const button =
    'grid size-10 place-items-center rounded-full text-xl font-semibold ring-1 ring-slate-300 transition ' +
    'enabled:hover:bg-slate-100 enabled:active:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40';

return (
    <div role="group" aria-label={`${label} quantity`} className="flex items-center gap-3">
    <button
        type="button"
        className={button}
        aria-label={`Remove one ${label} ticket`}
        disabled={disabled || value <= 0}
        onClick={() => onChange(value - 1)}
    >
        −
    </button>

    <output
        aria-live="polite"
        aria-label={`${label} tickets selected`}
        className="w-6 text-center text-lg font-semibold tabular-nums"
    >
        {value}
    </output>

    <button
        type="button"
        className={button}
        aria-label={`Add one ${label} ticket`}
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
    >
        +
    </button>
    </div>
);
}