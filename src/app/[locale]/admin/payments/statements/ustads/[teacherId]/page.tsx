import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { dateParam, isUuid, type SearchParams } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { TeacherStatementView } from '@/components/finance/teacher-statement-view';
import { Notice } from '@/components/ui/notice';
import { getTeacherStatementForStaff } from '@/lib/api/admin-statements';
import type { TeacherStatement } from '@/lib/api/earnings';
import { ApiProblemError } from '@/lib/api/errors';
import { staffStatementCsvHref } from '@/lib/api/reports-shared';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ teacherId: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('finance.earningsStatement');
  return { title: t('title') };
}

/** Staff copy of the statement (PRD §29), for support and finance questions. Needs ledger.read. */
async function Statement({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const t = await getTranslations('finance.earningsStatement');
  if (!viewer.can('ledger.read')) return <Forbidden title={t('title')} />;
  const { teacherId } = await params;
  if (!isUuid(teacherId)) notFound();
  const query = await searchParams;
  const range = { from: dateParam(query.from), to: dateParam(query.to) };
  let statement: TeacherStatement;
  try {
    statement = await getTeacherStatementForStaff(teacherId, range);
  } catch (error) {
    if (error instanceof ApiProblemError && error.problem.status === 404) notFound();
    if (error instanceof ApiProblemError && error.problem.code === 'statement-range-invalid') {
      return (
        <Notice title={t('rangeInvalid')}>
          <p>{t('rangeInvalidBody')}</p>
        </Notice>
      );
    }
    throw error;
  }
  return (
    <TeacherStatementView
      statement={statement}
      csv={staffStatementCsvHref('ustad', teacherId, { from: statement.from, to: statement.to })}
    />
  );
}

export default function StaffUstadStatementPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Statement params={params} searchParams={searchParams} />
    </Suspense>
  );
}
