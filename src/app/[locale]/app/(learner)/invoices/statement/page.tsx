import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { PayerStatementView } from '@/components/finance/payer-statement-view';
import { requireLearner } from '@/components/learner/access';
import { DetailSkeleton, LoadError } from '@/components/learner/page-states';
import { Notice } from '@/components/ui/notice';
import { ApiProblemError } from '@/lib/api/errors';
import { csvHref } from '@/lib/api/finance-shared';
import { getMyStatement, type PayerStatement } from '@/lib/api/invoices';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('finance.statement');
  return { title: t('title') };
}

const date = (value: string | string[] | undefined) =>
  typeof value === 'string' && ISO_DATE.test(value) ? value : undefined;

/**
 * The payer's statement (PRD §29): invoices, payments, refunds and class
 * credit for a date range. Print it or save it as a PDF from the browser,
 * which shapes Urdu correctly; the CSV is for spreadsheets.
 */
async function Statement({ searchParams }: { searchParams: SearchParams }) {
  await requireLearner();
  const t = await getTranslations('finance.statement');
  const params = await searchParams;
  const query = { from: date(params.from), to: date(params.to) };
  let statement: PayerStatement;
  try {
    statement = await getMyStatement(query);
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
    return <LoadError as="h1" />;
  }
  return (
    <PayerStatementView
      statement={statement}
      csv={csvHref('statement', { from: statement.from, to: statement.to })}
    />
  );
}

export default function StatementPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Statement searchParams={searchParams} />
    </Suspense>
  );
}
