import type { ConcertEvent } from '../api/types';
import { formatDateTime, viewerTimeZone } from '../lib/format';

export function EventHeader({ event }: { event: ConcertEvent }) {
  const sameZone = viewerTimeZone() === event.venueTimezone;

  return (
    <header className="bg-slate-900 text-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <p className="text-sm font-semibold tracking-wider text-indigo-300 uppercase">
          Live in concert
        </p>

        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-5xl">
          {event.name}
        </h1>

        <p className="mt-3 text-lg text-slate-300">{event.venue}</p>

        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2 sm:gap-6">
          <div>
            <dt className="text-slate-400">Venue time</dt>
            <dd className="mt-0.5 font-medium">
              <time dateTime={event.startsAt}>
                {formatDateTime(event.startsAt, event.venueTimezone)}
              </time>
            </dd>
          </div>

          <div>
            <dt className="text-slate-400">Your time</dt>
            <dd className="mt-0.5 font-medium">
              {sameZone ? (
                'Same as venue time'
              ) : (
                <time dateTime={event.startsAt}>
                  {formatDateTime(event.startsAt)}
                </time>
              )}
            </dd>
          </div>
        </dl>
      </div>
    </header>
  );
}