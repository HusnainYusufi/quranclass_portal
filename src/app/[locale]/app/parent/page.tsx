import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { ChildActions } from '@/components/account/child-actions';
import { GuardianRequests } from '@/components/account/guardian-requests';
import { AddChildDialog } from '@/components/app/add-child-dialog';
import { LearnerDashboard } from '@/components/learner/dashboard';
import { Notice } from '@/components/ui/notice';
import { Link } from '@/i18n/navigation';
import { listGuardianRequests } from '@/lib/api/account';
import { listChildren } from '@/lib/api/me';
import type { Child } from '@/lib/api/types';
import { requireArea, type Viewer } from '@/lib/auth/viewer';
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

/** Learners who named this parent as guardian and wait for an answer (PRD §5). */
async function PendingRequests({ viewer }: { viewer: Viewer }) {
  const requests = await listGuardianRequests().catch(() => []);
  if (requests.length === 0) return null;
  const t = await getTranslations('account.requests');
  return (
    <section aria-labelledby="guardian-requests-title" className="mb-xl space-y-sm">
      <h2 id="guardian-requests-title" className="headline text-h3">
        {t('title')}
      </h2>
      <GuardianRequests requests={requests} timeZone={viewer.me.timezone} />
    </section>
  );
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
          className={`space-y-xs rounded-xl border border-rule p-md ${
            child.archived ? 'bg-paper-sunken' : 'bg-paper-raised'
          }`}
        >
          <div className="flex items-start justify-between gap-sm">
            <p className={`headline text-h3 ${child.archived ? 'text-ink-3' : ''}`} dir="auto">
              {child.fullName}
            </p>
            <ChildActions
              child={{
                id: child.id,
                fullName: child.fullName,
                dateOfBirth: child.dateOfBirth,
                gender: child.gender,
                relation: child.relation,
                hasLogin: child.hasLogin,
                archived: child.archived,
              }}
            />
          </div>
          {(child.archived || child.hasLogin || child.guardianConsentStatus === 'DECLINED') && (
            <p className="flex flex-wrap gap-xs text-body-sm">
              {child.archived && (
                <span className="rounded-full bg-paper px-2 py-0.5 text-ink-3">
                  {t('account.child.archivedTag')}
                </span>
              )}
              {child.hasLogin && (
                <span className="rounded-full bg-green-tint px-2 py-0.5 text-green">
                  {t('account.child.ownLoginTag')}
                </span>
              )}
            </p>
          )}
          {(child.dateOfBirth || child.gender) && (
            <p className="text-body-sm text-ink-3">
              {[
                child.dateOfBirth &&
                  t('app.parent.age', { age: yearsSince(child.dateOfBirth, now) }),
                child.gender && t(`enums.gender.${child.gender}`),
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
          <p className="text-body-sm text-ink-2">
            {t(`enums.specialization.${child.learningObjective}`)} ·{' '}
            {t(`enums.level.${child.currentLevel}`)}
          </p>
          {!child.archived && (
            <Link
              href={`/app/parent/children/${child.studentId}`}
              className="inline-flex min-h-11 items-center text-body-sm text-green underline-offset-4 hover:underline"
            >
              {t('lms.child.open')}
            </Link>
          )}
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
      <Suspense fallback={null}>
        <PendingRequests viewer={viewer} />
      </Suspense>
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
