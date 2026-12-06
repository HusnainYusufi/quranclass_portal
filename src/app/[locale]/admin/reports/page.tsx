import type { Metadata } from 'next';
import { ArrowUpRightIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { BarList, Meter } from '@/components/admin-ops/charts';
import { Block } from '@/components/admin-ops/facts';
import { ModuleHeader } from '@/components/admin-ops/module-header';
import { ListSkeleton } from '@/components/admin-ops/states';
import { Link } from '@/i18n/navigation';
import { BOOKING_STATUSES, type BookingStatus } from '@/lib/api/admin-bookings';
import { getOverviewReport, type Money } from '@/lib/api/reports';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('reports') };
}

function Kpi({
  label,
  value,
  note,
  href,
  openLabel,
  urgent,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  href?: string;
  openLabel?: string;
  urgent?: boolean;
}) {
  const body = (
    <>
      <p className="flex items-start justify-between gap-sm text-body-sm text-ink-3">
        {label}
        {href && (
          <ArrowUpRightIcon
            aria-hidden="true"
            className="size-4 shrink-0 text-ink-4 transition-colors group-hover:text-green rtl:-scale-x-100"
          />
        )}
      </p>
      <p className="mt-sm headline tabular text-h2 text-ink-1">{value}</p>
      {note && <p className="mt-1 text-body-sm text-ink-3">{note}</p>}
    </>
  );
  const frame = cn(
    'group block rounded-2xl border p-md transition-colors duration-[250ms]',
    urgent ? 'border-gold/60 bg-gold-tint' : 'border-rule bg-paper-raised',
    href &&
      'hover:border-green/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
  );
  return href ? (
    <Link href={href} className={frame} aria-label={`${label}: ${openLabel ?? ''}`}>
      {body}
    </Link>
  ) : (
    <div className={frame}>{body}</div>
  );
}

/** Today at a glance (PRD §18 dashboard): queues that need staff, and the last 30 days. */
async function Overview() {
  const viewer = await requireArea('admin');
  if (!viewer.can('reports.read')) {
    return <Forbidden title={(await getTranslations('admin'))('reports')} />;
  }
  const t = await getTranslations('adminOps.reports.overview');
  const tReports = await getTranslations('adminOps.reports');
  const tBooking = await getTranslations('adminOps.status.booking');
  const tSession = await getTranslations('adminOps.sessionStatus');
  const format = await getFormatter();
  const report = await getOverviewReport();

  const money = (amounts: Money[]) =>
    amounts.length === 0
      ? format.number(0, { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 })
      : amounts
          .map((m) =>
            format.number(m.amountMinor / 100, {
              style: 'currency',
              currency: m.currency,
              maximumFractionDigits: 0,
            }),
          )
          .join(' + ');
  const percent = (bp: number | null) =>
    bp === null
      ? tReports('noData')
      : format.number(bp / 10_000, { style: 'percent', maximumFractionDigits: 1 });
  const bookings = BOOKING_STATUSES.map((status) => ({
    key: status,
    label: tBooking(status),
    value: report.bookingsByStatus[status] ?? 0,
  })).filter((item) => item.value > 0);
  const today = Object.entries(report.classesTodayByStatus).sort((a, b) => b[1] - a[1]);
  const todayTotal = today.reduce((sum, [, n]) => sum + n, 0);
  const l30 = report.last30Days;

  return (
    <>
      <ModuleHeader module="reports" current="overview" viewer={viewer} />
      <p className="-mt-sm mb-md text-body-sm text-ink-3">
        {t('generated', {
          time: format.dateTime(new Date(report.generatedAt), {
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone: report.timeZone,
          }),
        })}
      </p>

      <div className="grid gap-sm sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label={t('pendingPayments')}
          value={report.pendingPayments.count}
          note={money(report.pendingPayments.amounts)}
          href={viewer.can('payments.verify') ? '/admin/payments' : undefined}
          openLabel={t('open')}
          urgent={report.pendingPayments.count > 0}
        />
        <Kpi
          label={t('payoutsPending')}
          value={report.payoutsPending.count}
          note={money(report.payoutsPending.amounts)}
          href={viewer.can('payouts.manage') ? '/admin/payouts' : undefined}
          openLabel={t('open')}
          urgent={report.payoutsPending.count > 0}
        />
        <Kpi
          label={t('pendingApplications')}
          value={report.pendingApplications}
          href={viewer.can('teacher_applications.review') ? '/admin/applications' : undefined}
          openLabel={t('open')}
          urgent={report.pendingApplications > 0}
        />
        <Kpi label={t('revenueMonth')} value={money(report.revenueThisMonth)} />
        <Kpi
          label={t('students')}
          value={t('studentsValue', { active: report.students.active })}
          note={t('studentsOf', { registered: report.students.registered })}
        />
        <Kpi label={t('activeUstads')} value={report.activeUstads} />
      </div>

      <div className="mt-md grid gap-md lg:grid-cols-3">
        <Block title={t('bookingsTitle')} className="lg:col-span-2">
          {bookings.length === 0 ? (
            <p className="text-body-sm text-ink-3">{tReports('noData')}</p>
          ) : (
            <BarList
              items={bookings.sort(
                (a, b) =>
                  BOOKING_STATUSES.indexOf(a.key as BookingStatus) -
                  BOOKING_STATUSES.indexOf(b.key as BookingStatus),
              )}
            />
          )}
        </Block>

        <Block title={t('classesTodayTitle')}>
          {todayTotal === 0 ? (
            <p className="text-body-sm text-ink-3">{t('noClassesToday')}</p>
          ) : (
            <>
              <p className="headline tabular text-h1">{todayTotal}</p>
              <ul className="mt-sm space-y-1 text-body-sm">
                {today.map(([status, count]) => (
                  <li key={status} className="flex justify-between gap-sm">
                    <span className="text-ink-2">
                      {tSession.has(status as 'SCHEDULED')
                        ? tSession(status as 'SCHEDULED')
                        : status}
                    </span>
                    <span className="tabular text-ink-1">{count}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Block>

        <Block title={t('attendanceTitle')} className="lg:col-span-3">
          <div className="grid gap-lg md:grid-cols-[1fr_1fr_auto] md:items-end">
            <Meter
              label={t('attendance')}
              basisPoints={l30.attendanceRateBp}
              formatted={percent(l30.attendanceRateBp)}
            />
            <Meter
              label={t('noShows')}
              basisPoints={l30.noShowRateBp}
              formatted={percent(l30.noShowRateBp)}
              invert
            />
            <p className="text-body-sm text-ink-3">{t('finalized', { count: l30.finalized })}</p>
          </div>
        </Block>
      </div>
    </>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Overview />
    </Suspense>
  );
}
