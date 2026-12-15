
import { useMyBookings } from '../hooks/useCatalog';
import type { Booking, BookingStatus } from '../api/types';
import { formatUsd, formatDateTime } from '../lib/format';

function getStatusStyle(status: BookingStatus): string {
  switch (status) {
    case 'CONFIRMED':
      return 'bg-green-100 text-green-700';
    case 'PENDING':
      return 'bg-amber-100 text-amber-700';
    case 'FAILED':
      return 'bg-red-100 text-red-700';
    case 'EXPIRED':
      return 'bg-slate-100 text-slate-600';
  }
}

export function MyBookings({ eventId }: { eventId: string }) {
  const bookingsQuery = useMyBookings(eventId);

  if (bookingsQuery.isLoading) {
    return <p className="mt-3 text-sm text-slate-500">Loading bookings...</p>;
  }

  if (bookingsQuery.isError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4">
        <p className="text-sm text-red-700">Could not load your bookings.</p>
        <button
          onClick={() => bookingsQuery.refetch()}
          className="mt-2 text-sm font-semibold text-red-700 underline"
        >
          Try again
        </button>
      </div>
    );
  }

  const bookings = bookingsQuery.data ?? [];

  return (
    <section className="mt-10">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">My bookings</h2>
          <p className="mt-1 text-sm text-slate-500">
            Your booking history for this event.
          </p>
        </div>

        <button
          onClick={() => bookingsQuery.refetch()}
          disabled={bookingsQuery.isFetching}
          className="text-sm font-medium text-indigo-600 hover:text-indigo-800 disabled:opacity-50"
        >
          {bookingsQuery.isFetching ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {bookings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="font-medium text-slate-700">No bookings yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Your bookings will appear here after you reserve tickets.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-4 font-semibold">Booking ID</th>
                <th className="px-5 py-4 font-semibold">Tickets</th>
                <th className="px-5 py-4 font-semibold">Date</th>
                <th className="px-5 py-4 font-semibold">Total</th>
                <th className="px-5 py-4 font-semibold">Status</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {bookings.map((booking: Booking) => (
                <tr key={booking.id} className="hover:bg-slate-50">
                  <td className="px-5 py-4">
                    <span className="font-mono text-xs font-medium text-slate-700">
                      {booking.id}
                    </span>
                  </td>

                  <td className="px-5 py-4">
                    <div className="space-y-1">
                      {booking.items.map((item) => (
                        <p key={item.tierId} className="text-slate-700">
                          {item.tierName} × {item.quantity}
                        </p>
                      ))}
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                    {formatDateTime(booking.createdAt)}
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 font-medium text-slate-900">
                    {formatUsd(booking.totalAmountCents)}
                  </td>

                  <td className="px-5 py-4">
                    <div className="flex flex-col items-start gap-1">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(booking.status)}`}
                      >
                        {booking.status}
                      </span>

                      {booking.status === 'FAILED' && booking.failureReason && (
                        <span className="max-w-48 text-xs text-red-600">
                          {booking.failureReason}
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
