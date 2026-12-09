import type { Metadata } from 'next';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { ArrowIcon } from '@/components/ui/arrow-icon';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { isTeachingLanguage } from '@/components/ustad/language-list';
import { RankBadge } from '@/components/ustad/rank-badge';
import { UstadPhoto } from '@/components/ustad/ustad-photo';
import { UstadRates } from '@/components/ustad/ustad-rates';
import { UstadRating } from '@/components/ustad/ustad-rating';
import { VerifiedMark } from '@/components/ustad/verified-mark';
import { JsonLd } from '@/components/site/json-ld';
import { Link } from '@/i18n/navigation';
import { getFreeSlots } from '@/lib/api/bookings';
import { ApiProblemError, isNotFound } from '@/lib/api/errors';
import { getSiteSettings } from '@/lib/api/public-content';
import { DimensionAverages } from '@/components/reports/review-dimensions';
import { getReviewSummary, listTeacherReviews, type ReviewSummary } from '@/lib/api/reviews';
import { getTeacher } from '@/lib/api/teachers';
import type { TeacherProfile } from '@/lib/api/types';
import { alternatesFor, localizedPath, siteUrl } from '@/lib/site';

type Params = Promise<{ id: string }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const t = await getTranslations('ustad');
  const { id } = await params;
  if (!UUID.test(id)) return { title: t('metaFallback'), robots: { index: false } };
  try {
    const teacher = await getTeacher(id);
    return {
      title: teacher.displayName,
      description: teacher.headline ?? t('metaDescription', { name: teacher.displayName }),
      alternates: alternatesFor(await getLocale(), `/ustads/${id}`),
    };
  } catch {
    return { title: t('metaFallback') };
  }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-sm border-t border-rule pt-lg">
      <h2 className="headline text-h3">{title}</h2>
      {children}
    </section>
  );
}

async function Profile({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const t = await getTranslations();

  let teacher: TeacherProfile;
  try {
    teacher = await getTeacher(id);
  } catch (error) {
    if (isNotFound(error)) notFound();
    return (
      <Notice as="h1" tone="problem" title={t('ustad.profileErrorTitle')}>
        <p>{t('ustad.profileErrorBody')}</p>
      </Notice>
    );
  }

  const languages = teacher.languages.map((code) =>
    isTeachingLanguage(code) ? t(`languages.${code}`) : code.toUpperCase(),
  );
  const zone = teacher.timezone.split('/').pop()?.replaceAll('_', ' ') ?? teacher.timezone;
  // Reviews switched off (PRD §15 flag): no rating, no reviews section.
  const reviewsOn = (await getSiteSettings().catch(() => null))?.reviewsEnabled ?? true;
  const locale = await getLocale();
  const profileUrl = `${siteUrl().origin}${localizedPath(locale, `/ustads/${teacher.id}`)}`;

  return (
    <div className="grid gap-xl lg:grid-cols-[1fr_22rem]">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ProfilePage',
          url: profileUrl,
          inLanguage: locale,
          mainEntity: {
            '@type': 'Person',
            name: teacher.displayName,
            description: teacher.headline ?? undefined,
            image: teacher.photoUrl ?? undefined,
            url: profileUrl,
            knowsLanguage: teacher.languages,
            knowsAbout: teacher.specializations.map((s) => t(`enums.specialization.${s}`)),
            worksFor: { '@type': 'EducationalOrganization', name: 'Quran Class' },
          },
        }}
      />
      <article className="min-w-0 space-y-lg">
        <header className="flex flex-col gap-md sm:flex-row sm:items-end">
          <UstadPhoto name={teacher.displayName} photoUrl={teacher.photoUrl} className="size-32" />
          <div className="space-y-xs">
            <div className="flex flex-wrap items-center gap-sm">
              <RankBadge rank={teacher.rank} />
              <VerifiedMark />
            </div>
            <h1 className="headline text-h1">{teacher.displayName}</h1>
            {teacher.headline && (
              <p className="max-w-[56ch] text-body-lg text-ink-2" dir="auto">
                {teacher.headline}
              </p>
            )}
          </div>
        </header>

        <ul
          className={`grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-rule bg-rule ${reviewsOn ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}
        >
          {[
            t('ustad.experience', { count: teacher.yearsExperience }),
            t('ustad.classes', { count: teacher.completedClasses }),
            t('ustad.students', { count: teacher.activeStudents }),
          ].map((fact) => (
            <li key={fact} className="bg-paper-raised p-sm tabular text-body-sm text-ink-1">
              {fact}
            </li>
          ))}
          {reviewsOn && (
            <li className="bg-paper-raised p-sm">
              <UstadRating rating={teacher.rating} />
            </li>
          )}
        </ul>

        <Section title={t('ustad.about')}>
          <p className="max-w-[68ch] text-body whitespace-pre-line text-ink-2" dir="auto">
            {teacher.bio ?? t('ustad.noBio')}
          </p>
          <dl className="grid gap-sm pt-sm sm:grid-cols-3">
            <div>
              <dt className="label-caps text-ink-3">{t('ustads.filters.specialization')}</dt>
              <dd className="text-body-sm text-ink-1">
                {teacher.specializations.map((s) => t(`enums.specialization.${s}`)).join(' · ')}
              </dd>
            </div>
            <div>
              <dt className="label-caps text-ink-3">{t('ustad.languages')}</dt>
              <dd className="text-body-sm text-ink-1">{languages.join(' · ')}</dd>
            </div>
            {teacher.ageGroups.length > 0 && (
              <div>
                <dt className="label-caps text-ink-3">{t('ustad.ageGroups')}</dt>
                <dd className="text-body-sm text-ink-1">
                  {teacher.ageGroups.map((a) => t(`enums.ageGroup.${a}`)).join(' · ')}
                </dd>
              </div>
            )}
          </dl>
        </Section>

        <Section title={t('ustad.qualifications')}>
          {teacher.credentials.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label={t('ustad.credentials')}>
              {teacher.credentials.map((c) => (
                <li
                  key={c}
                  className="rounded-full bg-green-tint px-2.5 py-0.5 text-body-sm text-green"
                >
                  {t(`enums.credential.${c}`)}
                </li>
              ))}
            </ul>
          )}
          {teacher.qualifications.length > 0 ? (
            <ul className="divide-y divide-rule">
              {teacher.qualifications.map((q) => (
                <li
                  key={`${q.type}-${q.title}`}
                  className="flex flex-wrap justify-between gap-sm py-sm"
                >
                  <span>
                    <span className="block text-body text-ink-1" dir="auto">
                      {q.title}
                    </span>
                    <span className="text-body-sm text-ink-3" dir="auto">
                      {[t(`enums.credential.${q.type}`), q.institution].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  {q.year && <span className="tabular text-body-sm text-ink-3">{q.year}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-body-sm text-ink-3">{t('ustad.noQualifications')}</p>
          )}
        </Section>

        {teacher.introVideoUrl && (
          <Section title={t('ustad.introVideo')}>
            <video
              controls
              preload="none"
              src={teacher.introVideoUrl}
              className="aspect-video w-full rounded-lg bg-paper-sunken"
            />
          </Section>
        )}

        <Section title={t('ustad.availability')}>
          <Suspense fallback={<Skeleton className="h-32 w-full rounded-lg" />}>
            <FreeTimes teacherId={teacher.id} timeZone={teacher.timezone} />
          </Suspense>
          <p className="text-body-sm text-ink-3">{t('ustad.teachesIn', { zone })}</p>
        </Section>

        {reviewsOn && (
          <Section title={t('learner.ustadPage.reviews')}>
            <Suspense fallback={<Skeleton className="h-32 w-full rounded-lg" />}>
              <Reviews teacherId={teacher.id} />
            </Suspense>
          </Section>
        )}
      </article>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="space-y-md rounded-xl border border-rule bg-paper-raised p-md">
          <h2 className="label-caps text-ink-3">{t('ustad.rates')}</h2>
          <UstadRates rates={teacher.rates} />
          {teacher.offersTrial && (
            <p className="inline-flex rounded-full bg-gold-tint px-2.5 py-0.5 text-body-sm text-gold-ink">
              {t('ustad.trial')}
            </p>
          )}
          {!teacher.acceptingBookings && (
            <p className="text-body-sm text-ink-3">{t('ustad.paused')}</p>
          )}
          {teacher.acceptingBookings ? (
            <ButtonLink href={`/app/book/${teacher.id}`} size="lg" className="w-full">
              {teacher.offersTrial ? t('learner.ustadPage.bookTrial') : t('learner.ustadPage.book')}
            </ButtonLink>
          ) : (
            <Button size="lg" className="w-full" disabled>
              {t('ustad.paused')}
            </Button>
          )}
          <p className="text-body-sm text-ink-3">{t('ustad.bookNote')}</p>
        </div>
      </aside>
    </div>
  );
}

/** The next week of free class times, in the Ustad's own zone, from the live calendar. */
async function FreeTimes({ teacherId, timeZone }: { teacherId: string; timeZone: string }) {
  const t = await getTranslations('learner.ustadPage');
  const format = await getFormatter();
  let slots: string[];
  try {
    slots = (await getFreeSlots(teacherId, { duration: 30 })).slots;
  } catch {
    return <p className="text-body-sm text-ink-3">{t('freeError')}</p>;
  }
  const dayKey = (iso: string) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(iso));
  const days = new Map<string, string[]>();
  for (const slot of slots) {
    const key = dayKey(slot);
    if (!days.has(key) && days.size >= 7) break;
    days.set(key, [...(days.get(key) ?? []), slot]);
  }
  if (days.size === 0) return <p className="text-body-sm text-ink-3">{t('freeNone')}</p>;
  return (
    <ul className="grid grid-cols-2 gap-xs sm:grid-cols-4 lg:grid-cols-7">
      {[...days.entries()].map(([day, times]) => (
        <li key={day} className="space-y-1 rounded-lg border border-rule bg-paper-raised p-xs">
          <p className="text-label text-ink-3">
            {format.dateTime(new Date(`${day}T12:00:00Z`), {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              timeZone: 'UTC',
            })}
          </p>
          <ul className="space-y-0.5">
            {times.slice(0, 3).map((time) => (
              <li key={time} className="tabular text-body-sm text-ink-1">
                {format.dateTime(new Date(time), { timeStyle: 'short', timeZone })}
              </li>
            ))}
          </ul>
          {times.length > 3 && (
            <p className="text-label text-ink-3">{t('freeMore', { count: times.length - 3 })}</p>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Published reviews, first names only. No reviews means an honest empty state. */
async function Reviews({ teacherId }: { teacherId: string }) {
  const t = await getTranslations('learner.ustadPage');
  const format = await getFormatter();
  let reviews;
  let summary: ReviewSummary | null;
  try {
    [reviews, summary] = await Promise.all([
      listTeacherReviews(teacherId, { limit: 6 }).then((page) => page.items),
      getReviewSummary(teacherId).catch(() => null),
    ]);
  } catch (error) {
    // Switched off since the settings were read: show nothing rather than an error.
    if (error instanceof ApiProblemError && error.problem.code === 'reviews-disabled') {
      return <p className="text-body-sm text-ink-3">{t('reviewsEmpty')}</p>;
    }
    return <p className="text-body-sm text-ink-3">{t('reviewsError')}</p>;
  }
  if (reviews.length === 0) return <p className="text-body-sm text-ink-3">{t('reviewsEmpty')}</p>;
  return (
    <>
      {summary && summary.count > 0 && (
        <DimensionAverages
          dimensions={summary.dimensions}
          className="mb-md grid gap-x-lg gap-y-1 rounded-lg border border-rule p-md text-body-sm sm:grid-cols-2 lg:grid-cols-3"
        />
      )}
      <ul className="grid gap-sm md:grid-cols-2">
        {reviews.map((review) => (
          <li
            key={review.id}
            className="space-y-xs rounded-lg border border-rule bg-paper-raised p-md"
          >
            <p
              className="flex items-center gap-0.5"
              role="img"
              aria-label={t('stars', { rating: review.rating })}
            >
              {[1, 2, 3, 4, 5].map((star) => (
                <span
                  key={star}
                  aria-hidden="true"
                  className={star <= review.rating ? 'text-gold' : 'text-rule-strong'}
                >
                  ★
                </span>
              ))}
            </p>
            {review.comment && (
              <p className="text-body-sm text-ink-2" dir="auto">
                {review.comment}
              </p>
            )}
            <p className="text-label text-ink-3">
              <span dir="auto">{review.authorFirstName}</span> ·{' '}
              {format.dateTime(new Date(review.createdAt), { dateStyle: 'medium' })}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

function ProfileSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="grid gap-xl lg:grid-cols-[1fr_22rem]">
      <div className="space-y-md">
        <div className="flex items-end gap-md">
          <Skeleton className="size-32 rounded-lg" />
          <div className="flex-1 space-y-sm">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-12 w-72" />
          </div>
        </div>
        <Skeleton className="h-16 w-full rounded-lg" />
        <Skeleton className="h-40 w-full rounded-lg" />
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

export default async function UstadProfilePage({ params }: { params: Params }) {
  const t = await getTranslations('ustad');
  return (
    <div className="page-container py-xl">
      <Link
        href="/ustads"
        className="mb-lg inline-flex items-center gap-1.5 rounded-sm text-body-sm text-ink-2 hover:text-ink-1"
      >
        <ArrowIcon className="size-4 rotate-180" />
        {t('allUstads')}
      </Link>
      <Suspense fallback={<ProfileSkeleton label={t('loadingProfile')} />}>
        <Profile params={params} />
      </Suspense>
    </div>
  );
}
