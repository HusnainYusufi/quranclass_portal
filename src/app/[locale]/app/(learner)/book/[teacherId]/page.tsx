import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AddChildDialog } from '@/components/app/add-child-dialog';
import { PageHeader } from '@/components/app/page-header';
import { requireLearner } from '@/components/learner/access';
import {
  BookingFlow,
  type FlowLearner,
  type FlowPackage,
} from '@/components/learner/booking/booking-flow';
import { dateInZone } from '@/components/learner/zoned-format';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { listPackages, type PackageView } from '@/lib/api/bookings';
import { isNotFound } from '@/lib/api/errors';
import { listChildren } from '@/lib/api/me';
import { getTeacher } from '@/lib/api/teachers';
import type { Child, TeacherProfile } from '@/lib/api/types';

type Params = Promise<{ teacherId: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.book');
  return { title: t('metaTitle'), robots: { index: false } };
}

/** Packages this Ustad can be booked for: the API would refuse the rest. */
function bookable(packages: PackageView[], teacher: TeacherProfile): PackageView[] {
  return packages
    .filter((pkg) => {
      switch (pkg.type) {
        case 'TRIAL':
          return teacher.offersTrial;
        case 'HOURLY':
        case 'REVISION':
          return teacher.rates.hourlyMinor !== null;
        case 'MONTHLY':
          return teacher.rates.monthlyMinor !== null;
        case 'CUSTOM':
          return pkg.fixedPriceMinor !== null;
      }
    })
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function toFlowPackage(pkg: PackageView): FlowPackage {
  return {
    id: pkg.id,
    key: pkg.key,
    name: pkg.name,
    nameUr: pkg.nameUr,
    description: pkg.description,
    descriptionUr: pkg.descriptionUr,
    type: pkg.type,
    sessionsPerWeek: pkg.sessionsPerWeek,
    durationMinutes: pkg.durationMinutes,
    sessionCount: pkg.sessionCount,
  };
}

async function Book({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { teacherId } = await params;
  if (!UUID.test(teacherId)) notFound();
  const viewer = await requireLearner();
  const t = await getTranslations('learner.book');

  let teacher: TeacherProfile;
  try {
    teacher = await getTeacher(teacherId);
  } catch (error) {
    if (isNotFound(error)) notFound();
    return <Notice as="h1" tone="problem" title={t('loadError')} />;
  }

  const header = (
    <PageHeader eyebrow={t('eyebrow')} title={t('title', { name: teacher.displayName })} />
  );
  if (!teacher.acceptingBookings) {
    return (
      <>
        {header}
        <Notice
          title={t('pausedTitle')}
          actions={<ButtonLink href="/ustads">{t('findAnother')}</ButtonLink>}
        >
          <p>{t('pausedBody', { name: teacher.displayName })}</p>
        </Notice>
      </>
    );
  }

  const isParent = viewer.roles.includes('parent');
  // A minor who signed up themself never books alone: their guardian books for them (PRD §3, §5).
  const guardianStatus = viewer.me.guardianConsent;
  const selfBlocked = guardianStatus !== null && guardianStatus !== 'NOT_REQUIRED';
  if (selfBlocked && !isParent) {
    const tAccount = await getTranslations('account.book');
    const status = guardianStatus === 'GRANTED' ? 'GRANTED' : 'PENDING';
    return (
      <>
        {header}
        <Notice
          title={tAccount(`title.${status}`)}
          actions={
            status === 'PENDING' ? (
              <ButtonLink href="/app/settings#guardian">{tAccount('manage')}</ButtonLink>
            ) : undefined
          }
        >
          <p>{tAccount(`body.${status}`, { name: teacher.displayName })}</p>
        </Notice>
      </>
    );
  }
  const [packages, children] = await Promise.all([
    listPackages().catch(() => null),
    isParent ? listChildren().catch(() => [] as Child[]) : Promise.resolve([] as Child[]),
  ]);
  if (!packages) return <Notice as="h1" tone="problem" title={t('loadError')} />;

  const learners: FlowLearner[] = [
    ...(viewer.roles.includes('student') && !selfBlocked
      ? [
          {
            studentId: null,
            name: viewer.me.fullName,
            self: true,
            specialization: null,
            level: null,
          },
        ]
      : []),
    // Archived children and minors still waiting for this guardian cannot be booked.
    ...children
      .filter(
        (child) =>
          !child.archived &&
          child.guardianConsentStatus !== 'PENDING' &&
          child.guardianConsentStatus !== 'DECLINED',
      )
      .map((child) => ({
        studentId: child.studentId,
        name: child.fullName,
        self: false,
        specialization: child.learningObjective,
        level: child.currentLevel,
      })),
  ];
  const options = bookable(packages, teacher).map(toFlowPackage);
  const search = await searchParams;
  const wanted = typeof search.package === 'string' ? search.package : null;
  const initial = options.find((p) => p.key === wanted || p.id === wanted)?.id ?? null;
  const timezone = viewer.me.timezone || 'Asia/Karachi';

  return (
    <>
      {header}
      {/* Adds the `scheduling` messages for the agreement preview. */}
      <BookingFlow
        teacher={{
          id: teacher.id,
          displayName: teacher.displayName,
          photoUrl: teacher.photoUrl,
          headline: teacher.headline,
          specializations: teacher.specializations,
          timezone: teacher.timezone,
        }}
        packages={options}
        learners={learners}
        viewerTimezone={timezone}
        today={dateInZone(new Date(), timezone)}
        initialPackageId={initial}
        addChild={
          <div className="space-y-sm rounded-lg border border-dashed border-rule-strong p-md">
            <p className="text-body-sm text-ink-2">{t('addChildFirst')}</p>
            <AddChildDialog />
          </div>
        }
      />
    </>
  );
}

function BookSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-lg">
      <div className="space-y-sm">
        <Skeleton className="block h-4 w-28" />
        <Skeleton className="block h-10 w-96 max-w-full" />
      </div>
      <div className="grid gap-xl lg:grid-cols-[1fr_22rem]">
        <div className="space-y-lg">
          <Skeleton className="block h-40 rounded-xl" />
          <Skeleton className="block h-56 rounded-xl" />
        </div>
        <Skeleton className="block h-96 rounded-xl" />
      </div>
    </div>
  );
}

export default function BookPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<BookSkeleton />}>
      <Book params={params} searchParams={searchParams} />
    </Suspense>
  );
}
