import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { learnerOptions, requireLearner } from '@/components/learner/access';
import { DetailSkeleton } from '@/components/learner/page-states';
import { LearnerSwitch } from '@/components/learner/progress/learner-switch';
import { AcademicStatement } from '@/components/reports/academic-statement';
import { Notice } from '@/components/ui/notice';

type SearchParams = Promise<{ student?: string | string[] }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('reports.academic');
  return { title: t('title') };
}

/** The learner's or a parent's child's academic statement, to print or save as PDF. */
async function Statement({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireLearner();
  const t = await getTranslations('reports.academic');
  const options = await learnerOptions(viewer);
  const { student } = await searchParams;
  const wanted = Array.isArray(student) ? student[0] : student;
  const selected = options.find((o) => o.id === wanted) ?? options[0];
  if (!selected) {
    return (
      <Notice title={t('noneTitle')}>
        <p>{t('noneBody')}</p>
      </Notice>
    );
  }
  return (
    <>
      <div className="print:hidden">
        <LearnerSwitch options={options} selected={selected.id} path="/app/progress/statement" />
      </div>
      <AcademicStatement
        studentId={selected.id}
        name={selected.name}
        timeZone={viewer.me.timezone}
      />
    </>
  );
}

export default function AcademicStatementPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Statement searchParams={searchParams} />
    </Suspense>
  );
}
