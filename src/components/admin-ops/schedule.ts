import type { useFormatter } from 'next-intl';
import type { WeeklySlot } from '@/lib/api/admin-bookings';

type DateFormatter = Pick<ReturnType<typeof useFormatter>, 'dateTime'>;

/**
 * "Mon 18:00, Wed 18:00" from ISO weekdays and minutes after local midnight.
 * Formats fixed UTC instants (1 Jan 2024 was a Monday) in UTC, so the wall
 * time is shown as written in the booking's own zone.
 */
export function formatWeeklySlots(format: DateFormatter, slots: WeeklySlot[]): string {
  return [...slots]
    .sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute)
    .map((slot) => {
      const at = new Date(Date.UTC(2024, 0, slot.weekday, 0, slot.startMinute));
      const day = format.dateTime(at, { weekday: 'short', timeZone: 'UTC' });
      const time = format.dateTime(at, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
      return `${day} ${time}`;
    })
    .join(', ');
}
