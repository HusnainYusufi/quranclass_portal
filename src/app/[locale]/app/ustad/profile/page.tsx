import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { unstable_rethrow } from 'next/navigation';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { optional } from '@/components/teaching/load';
import { Rates } from '@/components/teaching/rates';
import { AgreementCard } from '@/components/ustad-profile/agreement-card';
import { ChangeRequests } from '@/components/ustad-profile/change-requests';
import { ProfileForm } from '@/components/ustad-profile/profile-form';
import { getOwnTeacherProfile } from '@/lib/api/applications';
import { isNotFound } from '@/lib/api/errors';
import { getTeacher } from '@/lib/api/teachers';
import { listRateProposals } from '@/lib/api/teaching';
import { listOwnChangeRequests } from '@/lib/api/ustad-lifecycle';
import type { OwnTeacherProfile, TeacherProfile } from '@/lib/api/types';
import { requireArea } from '@/lib/auth/viewer';
import { AreaSkeleton } from '../../area-skeleton';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('ustadProfile');
  return { title: t('metaTitle') };
}

async function load<T>(work: () => Promise<T>): Promise<T | null> {
  try {
    return await work();
  } catch (error) {
    unstable_rethrow(error);
    if (isNotFound(error)) return null;
    throw error;
  }
}

/** Approved Ustad: agreement, status, rank and rates, and the fields they may edit. */
async function UstadProfile() {
  const viewer = await requireArea('ustad');
  const t = await getTranslations('ustadProfile');
  const tStatus = await getTranslations('enums.teacherStatus');
  const tRank = await getTranslations('enums.rankInternal');
  const format = await getFormatter();
  const profile = await load(getOwnTeacherProfile);

  if (!profile) {
    return (
      <>
        <PageHeader eyebrow={t('eyebrow')} title={t('title')} />
        <Notice title={t('missingTitle')}>
          <p>{t('missingBody')}</p>
        </Notice>
      </>
    );
  }

  // GET /me/teacher-profile now carries headline and bio; older APIs only had
  // them on the public profile, once published.
  const own = profile as OwnTeacherProfile & { headline?: string | null; bio?: string | null };
  const [published, proposals, changes] = await Promise.all([
    own.headline === undefined && profile.publishedAt
      ? load((): Promise<TeacherProfile> => getTeacher(profile.id))
      : Promise.resolve(null),
    optional(() => listRateProposals({ limit: 20 })),
    optional(() => listOwnChangeRequests({ limit: 20 })),
  ]);
  const money = (minor: number | null) =>
    minor === null
      ? '—'
      : format.number(minor / 100, {
          style: 'currency',
          currency: profile.currency,
          maximumFractionDigits: 0,
        });
  const date = (iso: string | null) =>
    iso ? format.dateTime(new Date(iso), { dateStyle: 'long', timeZone: viewer.me.timezone }) : '—';

  const facts: [string, string][] = [
    [t('facts.status'), tStatus(profile.status)],
    [t('facts.rank'), profile.rank ? tRank(profile.rank) : '—'],
    [t('facts.hourly'), money(profile.hourlyRateMinor)],
    [t('facts.monthly'), money(profile.monthlyRateMinor)],
    [t('facts.trial'), profile.offersTrial ? t('yes') : t('no')],
    [t('facts.approved'), date(profile.approvedAt)],
    [t('facts.agreement'), date(profile.agreementAcceptedAt)],
  ];

  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        actions={
          profile.status === 'ACTIVE' && profile.publishedAt ? (
            <ButtonLink href={`/ustads/${profile.id}`} variant="outline">
              {t('viewPublic')}
            </ButtonLink>
          ) : undefined
        }
      />
      <div className="space-y-lg">
        {profile.status === 'PENDING_AGREEMENT' && (
          <AgreementCard version={profile.agreementVersion} />
        )}
        {(profile.status === 'SUSPENDED' || profile.status === 'DEACTIVATED') && (
          <Notice title={t(`blocked.${profile.status}`)} tone="problem">
            {profile.statusReason && <p dir="auto">{profile.statusReason}</p>}
            <p className="mt-sm text-body-sm text-ink-3">{t('blocked.contact')}</p>
          </Notice>
        )}
        <div className="grid gap-lg lg:grid-cols-[minmax(0,1fr)_20rem]">
          <ProfileForm
            acceptingBookings={profile.acceptingBookings}
            headline={own.headline ?? published?.headline ?? ''}
            bio={own.bio ?? published?.bio ?? ''}
            canToggle={profile.status === 'ACTIVE'}
          />
          <aside
            aria-labelledby="facts-title"
            className="h-fit rounded-2xl border border-rule bg-paper-raised p-lg"
          >
            <h2 id="facts-title" className="mb-sm text-body font-medium text-ink-1">
              {t('facts.title')}
            </h2>
            <dl className="divide-y divide-rule text-body-sm">
              {facts.map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-md py-2">
                  <dt className="text-ink-3">{label}</dt>
                  <dd className="text-end tabular whitespace-nowrap text-ink-1">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-sm text-body-sm text-ink-3">{t('facts.note')}</p>
          </aside>
        </div>
        <Rates
          currency={profile.currency}
          hourlyRateMinor={profile.hourlyRateMinor}
          monthlyRateMinor={profile.monthlyRateMinor}
          proposals={proposals?.items ?? []}
          canPropose={profile.status === 'ACTIVE'}
          timeZone={viewer.me.timezone}
        />
        <ChangeRequests
          requests={changes?.items ?? []}
          canRequest={
            profile.status === 'ACTIVE' ||
            profile.status === 'PENDING_AGREEMENT' ||
            profile.status === 'SUSPENDED'
          }
          displayName={profile.displayName}
          timeZone={viewer.me.timezone}
        />
      </div>
    </>
  );
}

export default function UstadProfilePage() {
  return (
    <Suspense fallback={<AreaSkeleton />}>
      <UstadProfile />
    </Suspense>
  );
}
