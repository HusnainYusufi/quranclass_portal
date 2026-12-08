import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { TeacherStatementView } from '@/components/finance/teacher-statement-view';
import { Notice } from '@/components/ui/notice';
import { ButtonLink } from '@/components/ui/button-link';
import { getEarningsStatement, type TeacherStatement } from '@/lib/api/earnings';
import { ApiProblemError } from '@/lib/api/errors';
import { csvHref } from '@/lib/api/finance-shared';
import { requireArea } from '@/lib/auth/viewer';
import { AreaSkeleton } from '../../../area-skeleton';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const date = (value: string | string[] | undefined) =>
  typeof value === 'string' && ISO_DATE.test(value) ? value : undefined;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('finance.earningsStatement');
  return { title: t('title') };
}

/** The Ustad's earnings statement (PRD §29): classes, adjustments and payouts for a range. */
async function Statement({ searchParams }: { searchParams: SearchParams }) {
  await requireArea('ustad');
  const t = await getTranslations('finance.earningsStatement');
  const params = await searchParams;
  let statement: TeacherStatement;
  try {
    statement = await getEarningsStatement({ from: date(params.from), to: date(params.to) });
  } catch (error) {
    if (error instanceof ApiProblemError && error.problem.code === 'statement-range-invalid') {
      return (
        <>
          <PageHeader eyebrow={t('eyebrow')} title={t('title')} />
          <Notice title={t('rangeInvalid')}>
            <p>{t('rangeInvalidBody')}</p>
          </Notice>
        </>
      );
    }
    throw error;
  }
  return (
    <TeacherStatementView
      statement={statement}
      csv={csvHref('earnings', { from: statement.from, to: statement.to })}
      actions={
        <ButtonLink href="/app/ustad/earnings" variant="ghost" className="print:hidden">
          {t('back')}
        </ButtonLink>
      }
    />
  );
}

export default function EarningsStatementPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<AreaSkeleton />}>
      <Statement searchParams={searchParams} />
    </Suspense>
  );
}
