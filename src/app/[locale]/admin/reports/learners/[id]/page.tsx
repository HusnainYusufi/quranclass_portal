import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { isUuid } from '@/components/admin-ops/page-utils';
import { ListSkeleton } from '@/components/admin-ops/states';
import { AcademicStatement } from '@/components/reports/academic-statement';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('reports.academic');
  return { title: t('title') };
}

/** Staff view of a learner's academic statement (needs students.read, as the API does). */
async function Statement({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireArea('admin');
  const t = await getTranslations('reports.academic');
  if (!viewer.can('students.read')) return <Forbidden title={t('title')} />;
  const { id } = await params;
  if (!isUuid(id)) notFound();
  return <AcademicStatement studentId={id} name="" timeZone="Asia/Karachi" />;
}

export default function StaffAcademicStatementPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Statement params={params} />
    </Suspense>
  );
}
