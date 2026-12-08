import 'server-only';
import { getFormatter, getTranslations } from 'next-intl/server';
import type { ReportRange } from '@/lib/api/reports';

/** Formatting shared by the report pages: rates, calendar days, hours, ranges. */
export async function reportFormat() {
  const format = await getFormatter();
  const tReports = await getTranslations('adminOps.reports');
  const percent = (bp: number | null) =>
    bp === null
      ? tReports('noData')
      : format.number(bp / 10_000, { style: 'percent', maximumFractionDigits: 1 });
  const day = (iso: string) =>
    format.dateTime(new Date(`${iso}T00:00:00Z`), { dateStyle: 'medium', timeZone: 'UTC' });
  const month = (ym: string) =>
    format.dateTime(new Date(`${ym}-01T00:00:00Z`), {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    });
  const decimal = (value: number | null, digits = 1) =>
    value === null ? '—' : format.number(value, { maximumFractionDigits: digits });
  const hours = (minutes: number) => format.number(minutes / 60, { maximumFractionDigits: 0 });
  const shown = (range: ReportRange) =>
    tReports('rangeShown', { from: day(range.from), to: day(range.to), zone: range.timeZone });
  return { format, percent, day, month, decimal, hours, shown };
}
