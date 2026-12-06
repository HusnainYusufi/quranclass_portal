import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { AddChildDialog } from '@/components/app/add-child-dialog';
import { LearnerDashboard } from '@/components/learner/dashboard';
import { Notice } from '@/components/ui/notice';
import { listChildren } from '@/lib/api/me';
import type { Child } from '@/lib/api/types';
import { requireArea } from '@/lib/auth/viewer';
import { AreaSkeleton } from '../area-skeleton';
import { Greeting } from '../greeting';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app.parent');
  return { title: t('metaTitle') };
}

function yearsSince(date: string, now: Date): number {
  const born = new Date(`${date}T00:00:00`);
  let age = now.getFullYear() - born.getFullYear();
  if (
    now.getMonth() < born.getMonth() ||
    (now.getMonth() === born.getMonth() && now.getDate() < born.getDate())
  ) {
    age -= 1;
  }
  return Math.max(0, age);
}

async function Children() {
  const t = await getTranslations();
  let children: Child[];
  try {
    children = await listChildren();
  } catch {
    return <Notice tone="problem" title={t('app.parent.childrenError')} />;
  }
  if (children.length === 0) return <Notice title={t('app.parent.noChildren')} />;
  const now = new Date();
  return (
    <ul className="grid gap-md md:grid-cols-2 xl:grid-cols-3">
      {children.map((child) => (
        <li
          key={child.id}
          className="space-y-xs rounded-xl border border-rule bg-paper-raised p-md"
        >
          <p className="headline text-h3" dir="auto">
            {child.fullName}
          </p>
          <p className="text-body-sm text-ink-3">
            {t('app.parent.age', { age: yearsSince(child.dateOfBirth, now) })} ·{' '}
            {t(`enums.gender.${child.gender}`)}
          </p>
          <p className="text-body-sm text-ink-2">
            {t(`enums.specialization.${child.learningObjective}`)} ·{' '}
            {t(`enums.level.${child.currentLevel}`)}
          </p>
        </li>
      ))}
    </ul>
  );
}

async function ParentHome() {
  const viewer = await requireArea('parent');
  const t = await getTranslations('app');
  return (
    <>
      <Greeting viewer={viewer} eyebrow={t('parent.eyebrow')} />
      <section aria-labelledby="children-title" className="space-y-md">
        <div className="flex flex-wrap items-center justify-between gap-sm">
          <h2 id="children-title" className="headline text-h3">
            {t('parent.children')}
          </h2>
          <AddChildDialog />
        </div>
        <Children />
      </section>
      <div className="mt-xl">
        <LearnerDashboard viewer={viewer} />
      </div>
    </>
  );
}

export default function ParentPage() {
  return (
    <Suspense fallback={<AreaSkeleton />}>
      <ParentHome />
    </Suspense>
  );
}
