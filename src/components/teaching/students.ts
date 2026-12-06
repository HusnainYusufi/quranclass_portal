import 'server-only';
import { listTaughtBookings, type TaughtBooking } from '@/lib/api/teaching';

/**
 * Students the Ustad teaches, one booking per student: the running booking
 * if there is one, else the newest. There is no students endpoint for
 * Ustads, so this reads their bookings (GET /bookings?as=ustad).
 */
export async function taughtStudents(): Promise<TaughtBooking[]> {
  const page = await listTaughtBookings({ limit: 50 });
  const seen = new Map<string, TaughtBooking>();
  for (const booking of page.items) {
    const current = seen.get(booking.student.id);
    if (!current || (current.status !== 'CONFIRMED' && booking.status === 'CONFIRMED')) {
      seen.set(booking.student.id, booking);
    }
  }
  return [...seen.values()];
}
