import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { AdminIcon } from '@/components/app/admin-icon';
import { PageHeader } from '@/components/app/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { getOverviewReport } from '@/lib/api/reports';
import { sectionsFor } from '@/lib/auth/permissions';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('metaTitle') };
}

interface Kpi {
  label: string;
  value: string;
  note?: string;
  href?: string;
}

/** Live counts from the reports overview; staff without reports.read see the modules only. */
async function loadKpis(canRead: boolean): Promise<Kpi[] | null> {
  if (!canRead) return null;
  const [t, format, overview] = await Promise.all([
    getTranslations('admin'),
    getFormatter(),
    getOverviewReport().catch(() => null),
  ]);
  if (!overview) return null;
  const money = (amounts: { currency: string; amountMinor: number }[]) =>
    amounts
      .map((a) =>
        format.number(a.amountMinor / 100, {
          style: 'currency',
          currency: a.currency,
          maximumFractionDigits: 0,
        }),
      )
      .join(' · ');
  const live = overview.classesTodayByStatus['IN_PROGRESS'] ?? 0;
  const today = Object.values(overview.classesTodayByStatus).reduce((sum, n) => sum + n, 0);
  return [
    {
      label: t('kpiApplications'),
      value: format.number(overview.pendingApplications),
      href: '/admin/applications',
    },
    {
      label: t('kpiPayments'),
      value: format.number(overview.pendingPayments.count),
      note: money(overview.pendingPayments.amounts),
      href: '/admin/payments',
    },
    {
      label: t('kpiLive'),
      value: format.number(live),
      note: t('kpiClassesToday', { count: today }),
      href: '/admin/monitoring',
    },
    {
      label: t('kpiPayouts'),
      value: format.number(overview.payoutsPending.count),
      note: money(overview.payoutsPending.amounts),
      href: '/admin/payouts',
    },
  ];
}

async function Desk() {
  const viewer = await requireArea('admin');
  const t = await getTranslations('admin');
  const sections = sectionsFor({ roles: viewer.roles, permissions: viewer.me.permissions });
  const kpis = await loadKpis(viewer.can('reports.read'));

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} />
      {kpis && (
        <ul className="grid gap-md sm:grid-cols-2 xl:grid-cols-4">
          {kpis.map((kpi) => (
            <li key={kpi.label}>
              <Link
                href={kpi.href ?? '/admin'}
                className="block h-full rounded-xl border border-rule bg-paper-raised p-md transition-colors duration-[250ms] hover:border-rule-strong"
              >
                <p className="text-body-sm text-ink-3">{kpi.label}</p>
                <p className="mt-xs tabular text-h2 font-semibold text-ink-1">{kpi.value}</p>
                {kpi.note && (
                  <p dir="auto" className="tabular text-label text-ink-3">
                    {kpi.note}
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {sections.length > 0 && (
        <section aria-labelledby="modules-title" className="mt-xl">
          <h2 id="modules-title" className="mb-md headline text-h3">
            {t('modules')}
          </h2>
          <ul className="grid gap-sm sm:grid-cols-2 xl:grid-cols-3">
            {sections.map((section) => (
              <li key={section.slug}>
                <Link
                  href={`/admin/${section.slug}`}
                  className="flex h-full gap-sm rounded-xl border border-rule p-md transition-colors duration-[250ms] hover:border-rule-strong hover:bg-paper-raised"
                >
                  <AdminIcon name={section.icon} className="mt-0.5 size-5 shrink-0 text-green" />
                  <span>
                    <span className="block text-body font-medium text-ink-1">
                      {t(section.slug)}
                    </span>
                    <span className="text-body-sm text-ink-3">{t(`hint.${section.slug}`)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="grid gap-md sm:grid-cols-2 xl:grid-cols-4" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="block h-32 rounded-xl" />
          ))}
        </div>
      }
    >
      <Desk />
    </Suspense>
  );
}
