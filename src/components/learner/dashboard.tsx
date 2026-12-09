import {
  ArrowUpRightIcon,
  CalendarClockIcon,
  CircleAlertIcon,
  ReceiptTextIcon,
} from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Panel } from '@/components/app/panel';
import { LearnerHomeExtras } from '@/components/lms/home-extras';
import { ButtonLink } from '@/components/ui/button-link';
import { Link } from '@/i18n/navigation';
import {
  listMyBookings,
  listUpcomingClasses,
  type BookingSummaryView,
  type SessionView,
} from '@/lib/api/bookings';
import { listInvoices, type InvoiceView } from '@/lib/api/invoices';
import { getProgress, type ProgressView } from '@/lib/api/progress';
import type { Viewer } from '@/lib/auth/viewer';
import { learnerOptions, type LearnerOption } from './access';
import { ClassRow } from './classes/class-row';
import { zonedFormatter } from './format-server';
import { ProgressRing } from './progress/progress-ring';
import { InvoiceStatusPill } from './status-pill';

interface Action {
  key: string;
  href: string;
  title: string;
  body: string;
  icon: ReactNode;
}

async function settle<T>(work: Promise<T>, fallback: T): Promise<{ value: T; failed: boolean }> {
  try {
    return { value: await work, failed: false };
  } catch {
    return { value: fallback, failed: true };
  }
}

/**
 * The learner's home: what needs doing, the next classes with Join, progress
 * at a glance and payments. Every panel says plainly when there is nothing.
 */
export async function LearnerDashboard({ viewer }: { viewer: Viewer }) {
  const t = await getTranslations('learner.dashboard');
  const format = await getFormatter();
  const zone = viewer.me.timezone;
  const z = await zonedFormatter(zone);
  const options = await learnerOptions(viewer);

  const [classes, bookings, invoices, progress] = await Promise.all([
    settle(listUpcomingClasses(6), [] as SessionView[]),
    settle(
      listMyBookings({ limit: 50 }).then((page) => page.items),
      [] as BookingSummaryView[],
    ),
    settle(
      listInvoices({ limit: 20 }).then((page) => page.items),
      [] as InvoiceView[],
    ),
    Promise.all(
      options.map(async (option) => ({
        option,
        progress: await getProgress(option.id).catch((): ProgressView | null => null),
      })),
    ),
  ]);

  const now = new Date();
  const actions: Action[] = [];
  for (const booking of bookings.value) {
    if (booking.status !== 'AWAITING_PAYMENT' && booking.status !== 'PAST_DUE') continue;
    actions.push({
      key: `b-${booking.id}`,
      href: `/app/bookings/${booking.id}`,
      title: t('actionBooking', { ustad: booking.teacher.displayName }),
      body:
        booking.holdExpiresAt && booking.status === 'AWAITING_PAYMENT'
          ? t('actionBookingBody', { time: z.dateTime(booking.holdExpiresAt) })
          : t('actionPastDue'),
      icon: <CircleAlertIcon aria-hidden="true" />,
    });
  }
  for (const session of classes.value) {
    const move = session.pendingReschedule;
    if (!move || move.requestedByMe) continue;
    actions.push({
      key: `r-${move.id}`,
      href: `/app/classes/${session.id}`,
      title: t('actionMove', { ustad: session.teacher.displayName }),
      body: t('actionMoveBody', { time: z.dateTime(move.proposedStartsAt) }),
      icon: <CalendarClockIcon aria-hidden="true" />,
    });
  }
  const owing = invoices.value.filter((i) => i.status === 'UNPAID' || i.status === 'OVERDUE');
  for (const invoice of owing) {
    if (invoice.bookingId && actions.some((a) => a.key === `b-${invoice.bookingId}`)) continue;
    actions.push({
      key: `i-${invoice.id}`,
      href: `/app/invoices/${invoice.id}`,
      title: t('actionInvoice', { number: invoice.number }),
      body: t('actionInvoiceBody', {
        amount: z.money(invoice.totalMinor, invoice.currency),
        date: z.date(invoice.dueAt),
      }),
      icon: <ReceiptTextIcon aria-hidden="true" />,
    });
  }

  const showLearner = options.length > 1;
  const recentInvoices = invoices.value.slice(0, 4);
  const pct = (value: number) =>
    format.number(value / 100, { style: 'percent', maximumFractionDigits: 1 });
  const learnerName = (option: LearnerOption) => (option.self ? t('you') : option.name);

  return (
    <div className="space-y-md">
      {actions.length > 0 && (
        <section
          aria-labelledby="todo-title"
          className="rounded-xl border border-gold/50 bg-gold-tint p-md"
        >
          <h2 id="todo-title" className="mb-sm text-body font-medium text-ink-1">
            {t('todo', { count: actions.length })}
          </h2>
          <ul className="grid gap-xs md:grid-cols-2">
            {actions.slice(0, 6).map((action) => (
              <li key={action.key}>
                <Link
                  href={action.href}
                  className="group flex h-full gap-sm rounded-lg bg-paper-raised p-sm transition-colors duration-[250ms] hover:bg-paper motion-reduce:transition-none [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:text-gold-ink"
                >
                  {action.icon}
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="block text-body-sm font-medium text-ink-1" dir="auto">
                      {action.title}
                    </span>
                    <span className="block text-body-sm text-ink-3">{action.body}</span>
                  </span>
                  <ArrowUpRightIcon
                    aria-hidden="true"
                    className="!size-4 !text-ink-4 rtl:-scale-x-100"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <LearnerHomeExtras viewer={viewer} />

      <div className="grid gap-md xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="min-w-0 rounded-xl border border-rule bg-paper-raised">
          <div className="flex flex-wrap items-baseline justify-between gap-sm p-md pb-sm">
            <h2 className="text-body font-medium text-ink-1">{t('upcoming')}</h2>
            <ButtonLink href="/app/classes" variant="link" size="sm">
              {t('allClasses')}
            </ButtonLink>
          </div>
          {classes.failed ? (
            <p className="px-md pb-md text-body-sm text-ink-3">{t('classesError')}</p>
          ) : classes.value.length === 0 ? (
            <div className="space-y-sm px-md pb-md">
              <p className="text-body-sm text-ink-3">{t('noClasses')}</p>
              <ButtonLink href="/ustads" size="sm">
                {t('findUstad')}
              </ButtonLink>
            </div>
          ) : (
            <ul className="divide-y divide-rule border-t border-rule">
              {classes.value.slice(0, 5).map((session) => (
                <ClassRow
                  key={session.id}
                  session={session}
                  viewerTimezone={zone}
                  renderedAt={now.toISOString()}
                  showLearner={showLearner}
                  joinable
                />
              ))}
            </ul>
          )}
        </section>

        <Panel title={t('progress')}>
          {progress.length === 0 ? (
            <p className="text-body-sm text-ink-3">{t('progressEmpty')}</p>
          ) : (
            <ul className="space-y-sm">
              {progress.map(({ option, progress: view }) => (
                <li key={option.id}>
                  <Link
                    href={{ pathname: '/app/progress', query: { student: option.id } }}
                    className="flex items-center gap-sm rounded-lg p-xs transition-colors duration-[250ms] hover:bg-green-tint motion-reduce:transition-none"
                  >
                    <ProgressRing
                      percent={view?.memorization.percent ?? 0}
                      label={t('ringLabel', {
                        name: learnerName(option),
                        percent: pct(view?.memorization.percent ?? 0),
                      })}
                      size={56}
                    />
                    <span className="min-w-0 space-y-0.5">
                      <span
                        className="block truncate text-body-sm font-medium text-ink-1"
                        dir="auto"
                      >
                        {learnerName(option)}
                      </span>
                      <span className="block text-body-sm text-ink-3">
                        {view
                          ? t('progressLine', {
                              percent: pct(view.memorization.percent),
                              count: view.assessmentsSubmitted,
                            })
                          : t('progressNone')}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title={t('payments')}>
        {invoices.failed ? (
          <p className="text-body-sm text-ink-3">{t('paymentsError')}</p>
        ) : recentInvoices.length === 0 ? (
          <p className="text-body-sm text-ink-3">{t('paymentsEmpty')}</p>
        ) : (
          <>
            <ul className="divide-y divide-rule">
              {recentInvoices.map((invoice) => (
                <li key={invoice.id}>
                  <Link
                    href={`/app/invoices/${invoice.id}`}
                    className="flex flex-wrap items-center justify-between gap-sm py-xs text-body-sm hover:text-ink-1"
                  >
                    <span className="min-w-0 truncate text-ink-2" dir="auto">
                      {invoice.description}
                    </span>
                    <span className="flex items-center gap-sm">
                      <span className="tabular text-ink-1">
                        {z.money(invoice.totalMinor, invoice.currency)}
                      </span>
                      <InvoiceStatusPill status={invoice.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <ButtonLink href="/app/invoices" variant="link" size="sm" className="mt-xs px-0">
              {t('allInvoices')}
            </ButtonLink>
          </>
        )}
      </Panel>
    </div>
  );
}
