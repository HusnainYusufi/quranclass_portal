import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { ModuleHeader } from '@/components/admin-ops/module-header';
import { dateParam, type SearchParams } from '@/components/admin-ops/page-utils';
import { RangeForm } from '@/components/admin-ops/range-form';
import { ListSkeleton } from '@/components/admin-ops/states';
import { CsvLink } from '@/components/reports/filters';
import { listCsvHref, type ListCsvKind } from '@/lib/api/reports-shared';
import type { Permission } from '@/lib/auth/permissions';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('exports') };
}

/** Each export needs reports.read and the permission of the list itself (backend). */
const EXPORTS: { kind: ListCsvKind; permission: Permission }[] = [
  { kind: 'payments', permission: 'payments.verify' },
  { kind: 'invoices', permission: 'ledger.read' },
  { kind: 'payouts', permission: 'payouts.manage' },
  { kind: 'bookings', permission: 'bookings.manage' },
  { kind: 'learners', permission: 'students.read' },
  { kind: 'ustads', permission: 'teachers.manage' },
  { kind: 'tickets', permission: 'support.handle' },
  { kind: 'reviews', permission: 'reviews.moderate' },
];

/** CSV of the main admin lists, rows created in the range (PRD §31). */
async function Exports({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  if (!viewer.can('reports.read')) {
    return <Forbidden title={(await getTranslations('adminOps.nav'))('exports')} />;
  }
  const t = await getTranslations('reports.exports');
  const params = await searchParams;
  const from = dateParam(params.from) ?? '';
  const to = dateParam(params.to) ?? '';
  const allowed = EXPORTS.filter((e) => viewer.can(e.permission));
  return (
    <>
      <ModuleHeader module="reports" current="exports" viewer={viewer} />
      <RangeForm from={from} to={to} shown={from || to ? '' : t('defaultRange')} />
      <ul className="grid gap-sm sm:grid-cols-2 lg:grid-cols-4">
        {allowed.map((e) => (
          <li
            key={e.kind}
            className="flex flex-col justify-between gap-sm rounded-2xl border border-rule bg-paper-raised p-md"
          >
            <div>
              <p className="text-body font-medium text-ink-1">{t(`kinds.${e.kind}.title`)}</p>
              <p className="mt-1 text-body-sm text-ink-3">{t(`kinds.${e.kind}.body`)}</p>
            </div>
            <CsvLink href={listCsvHref(e.kind, { from: from || undefined, to: to || undefined })} />
          </li>
        ))}
      </ul>
      <p className="mt-md max-w-[70ch] text-body-sm text-ink-3">{t('note')}</p>
    </>
  );
}

export default function ExportsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Exports searchParams={searchParams} />
    </Suspense>
  );
}
