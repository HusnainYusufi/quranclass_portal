import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { GuardianStatusCard } from '@/components/account/guardian-status-card';
import { LearnerDashboard } from '@/components/learner/dashboard';
import { requireArea } from '@/lib/auth/viewer';
import { AreaSkeleton } from '../area-skeleton';
import { Greeting } from '../greeting';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.student');
  return { title: t('metaTitle') };
}

async function StudentHome() {
  const viewer = await requireArea('student');
  const t = await getTranslations('app');
  return (
    <>
      <Greeting viewer={viewer} eyebrow={t('student.eyebrow')} />
      <GuardianStatusCard viewer={viewer} />
      <LearnerDashboard viewer={viewer} />
    </>
  );
}

export default function StudentPage() {
  return (
    <Suspense fallback={<AreaSkeleton />}>
      <StudentHome />
    </Suspense>
  );
}
