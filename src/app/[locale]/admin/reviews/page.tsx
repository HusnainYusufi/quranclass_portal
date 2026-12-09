import type { Metadata } from 'next';
import { StarIcon, XIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import {
  FilterChips,
  Pager,
  compact,
  pick,
  uuidParam,
  type Chip,
  type SearchParams,
} from '@/components/admin-trust/listing';
import { ReviewActions } from '@/components/admin-trust/review-actions';
import { ReviewStatusPill } from '@/components/admin-trust/status';
import { PageHeader } from '@/components/app/page-header';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { listAdminReviews, type AdminReview, type ReviewStatus } from '@/lib/api/admin-reviews';
import { isNotFound } from '@/lib/api/errors';
import { getTeacher } from '@/lib/api/teachers';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';
import { DimensionAverages } from '@/components/reports/review-dimensions';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('reviews') };
}

const VIEWS = ['all', 'published', 'hidden', 'low'] as const;
type View = (typeof VIEWS)[number];

const PRESET: Record<View, { status?: ReviewStatus; maxRating?: number }> = {
  all: {},
  published: { status: 'PUBLISHED' },
  hidden: { status: 'HIDDEN' },
  low: { status: 'PUBLISHED', maxRating: 2 },
};

/** The Ustad's public name, or null when the profile is not public. */
async function ustadName(id: string): Promise<string | null> {
  return getTeacher(id)
    .then((teacher) => teacher.displayName)
    .catch(() => null);
}

function Stars({ rating, label }: { rating: number; label: string }) {
  return (
    <span role="img" aria-label={label} className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((value) => (
        <StarIcon
          key={value}
          aria-hidden="true"
          className={cn(
            'size-4',
            value <= rating
              ? rating <= 2
                ? 'fill-danger text-danger'
                : 'fill-gold text-gold'
              : 'text-rule',
          )}
        />
      ))}
    </span>
  );
}

/** Review moderation (PRD §17). Reviews publish at once; staff hide abuse and restore mistakes. */
async function Moderation({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('reviews.moderate')) return <Forbidden title={tAdmin('reviews')} />;
  const t = await getTranslations('adminTrust.reviews');
  const tCommon = await getTranslations('adminTrust.common');
  const format = await getFormatter();

  const params = await searchParams;
  const view = pick(params.view, VIEWS) ?? 'published';
  const teacherId = uuidParam(params.teacherId);
  const cursor = uuidParam(params.cursor);
  const base = '/admin/reviews';
  const keep = compact({ view, teacherId });

  let reviews: AdminReview[] = [];
  let nextCursor: string | null = null;
  let disabled = false;
  try {
    const page = await listAdminReviews({ ...PRESET[view], teacherId, cursor, limit: 25 });
    reviews = page.items;
    nextCursor = page.nextCursor;
  } catch (error) {
    if (!isNotFound(error)) throw error;
    disabled = true;
  }

  const teacherIds = [
    ...new Set([...reviews.map((review) => review.teacherId), ...(teacherId ? [teacherId] : [])]),
  ];
  const names = new Map(
    await Promise.all(teacherIds.map(async (id) => [id, await ustadName(id)] as const)),
  );
  const canOpenBookings = viewer.can('bookings.manage');

  const chips: Chip[] = VIEWS.map((value) => ({
    key: value,
    label: t(`view.${value}`),
    href: { pathname: base, query: compact({ view: value, teacherId }) },
    current: value === view,
  }));

  return (
    <>
      <PageHeader eyebrow={tAdmin('eyebrow')} title={tAdmin('reviews')} />
      <p className="-mt-md mb-md max-w-[64ch] text-body-sm text-ink-3">{t('intro')}</p>
      <FilterChips label={t('views')} chips={chips} />
      {teacherId && (
        <p className="mb-md flex flex-wrap items-center gap-sm text-body-sm text-ink-2">
          {t('scopedTo', { name: names.get(teacherId) ?? teacherId.slice(0, 8) })}
          <Link
            href={{ pathname: base, query: compact({ view }) }}
            className="inline-flex min-h-11 items-center gap-1 rounded-full border border-rule px-3 text-ink-2 hover:border-ink-3"
          >
            <XIcon aria-hidden="true" className="size-3.5" />
            {t('allUstads')}
          </Link>
        </p>
      )}

      {disabled ? (
        <Notice title={t('disabledTitle')}>
          <p>{t('disabledBody')}</p>
        </Notice>
      ) : reviews.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t(view === 'hidden' ? 'emptyHidden' : 'emptyBody')}</p>
        </Notice>
      ) : (
        <ul className="divide-y divide-rule overflow-hidden rounded-2xl border border-rule bg-paper-raised">
          {reviews.map((review) => {
            const name = names.get(review.teacherId);
            const hidden = review.status === 'HIDDEN';
            return (
              <li
                key={review.id}
                className={cn(
                  'grid gap-sm p-md md:grid-cols-[1fr_auto]',
                  hidden && 'bg-paper-sunken/40',
                )}
              >
                <article className="min-w-0 space-y-sm">
                  <header className="flex flex-wrap items-center gap-x-sm gap-y-1">
                    <Stars
                      rating={review.rating}
                      label={t('ratingLabel', { rating: review.rating })}
                    />
                    <ReviewStatusPill status={review.status} />
                    <time dateTime={review.createdAt} className="text-body-sm text-ink-3">
                      {format.dateTime(new Date(review.createdAt), {
                        dateStyle: 'medium',
                        timeZone: viewer.me.timezone,
                      })}
                    </time>
                  </header>
                  {review.comment ? (
                    <p
                      dir="auto"
                      className={cn('max-w-[72ch] text-body text-ink-1', hidden && 'text-ink-2')}
                    >
                      {review.comment}
                    </p>
                  ) : (
                    <p className="text-body-sm text-ink-3 italic">{t('noComment')}</p>
                  )}
                  <DimensionAverages
                    dimensions={review.dimensions}
                    className="grid max-w-xl gap-x-md gap-y-0.5 text-body-sm sm:grid-cols-2"
                  />
                  <p className="flex flex-wrap gap-x-md gap-y-1 text-body-sm text-ink-2">
                    <span>
                      <span className="text-ink-3">{t('by')} </span>
                      <span dir="auto" className="font-medium text-ink-1">
                        {review.authorName}
                      </span>
                    </span>
                    <span>
                      <span className="text-ink-3">{t('for')} </span>
                      {name ? (
                        <Link
                          href={`/ustads/${review.teacherId}`}
                          className="font-medium text-green underline-offset-4 hover:underline"
                        >
                          {name}
                        </Link>
                      ) : (
                        <span dir="ltr" className="font-mono text-[0.8125rem] text-ink-3">
                          {review.teacherId.slice(0, 8)}
                        </span>
                      )}
                    </span>
                    {!teacherId && (
                      <Link
                        href={{
                          pathname: base,
                          query: compact({ view, teacherId: review.teacherId }),
                        }}
                        className="text-ink-3 underline-offset-4 hover:text-ink-1 hover:underline"
                      >
                        {t('onlyThisUstad')}
                      </Link>
                    )}
                    {canOpenBookings && (
                      <Link
                        href={`/admin/bookings/${review.bookingId}`}
                        className="text-ink-3 underline-offset-4 hover:text-ink-1 hover:underline"
                      >
                        {t('booking')}
                      </Link>
                    )}
                  </p>
                  {review.moderationNote && (
                    <p className="rounded-lg border border-dashed border-rule px-sm py-xs text-body-sm text-ink-2">
                      <span className="me-1 label-caps text-ink-3">{t('note')}</span>
                      <span dir="auto">{review.moderationNote}</span>
                    </p>
                  )}
                </article>
                <div className="flex items-start md:justify-end">
                  <ReviewActions id={review.id} status={review.status} author={review.authorName} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pager
        first={cursor ? { pathname: base, query: keep } : undefined}
        next={nextCursor ? { pathname: base, query: { ...keep, cursor: nextCursor } } : undefined}
        firstLabel={tCommon('first')}
        nextLabel={tCommon('next')}
      />
    </>
  );
}

export default function ReviewsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-96 w-full rounded-2xl" />
        </div>
      }
    >
      <Moderation searchParams={searchParams} />
    </Suspense>
  );
}
