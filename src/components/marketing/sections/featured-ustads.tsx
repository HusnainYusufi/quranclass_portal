import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { ArrowIcon } from '@/components/ui/arrow-icon';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { UstadCard } from '@/components/ustad/ustad-card';
import { getSiteSettings } from '@/lib/api/public-content';
import { listTeachers } from '@/lib/api/teachers';
import type { Page, TeacherCard } from '@/lib/api/types';
import { SectionHeading } from './section-heading';

const FEATURED_COUNT = 6;

async function FeaturedList() {
  const t = await getTranslations('home.teachers');
  let page: Page<TeacherCard>;
  const settings = await getSiteSettings().catch(() => null);
  try {
    page = await listTeachers({ limit: FEATURED_COUNT });
  } catch {
    return (
      <Notice
        title={t('error')}
        actions={
          <ButtonLink href="/ustads" variant="outline">
            {t('viewAll')}
          </ButtonLink>
        }
      />
    );
  }
  if (page.items.length === 0) return <Notice title={t('empty')} />;
  return (
    <ul className="grid gap-md sm:grid-cols-2 lg:grid-cols-3">
      {page.items.map((teacher) => (
        <li key={teacher.id}>
          <UstadCard teacher={teacher} showRating={settings?.reviewsEnabled ?? true} />
        </li>
      ))}
    </ul>
  );
}

function FeaturedSkeleton() {
  return (
    <div className="grid gap-md sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="block h-56 rounded-xl" />
      ))}
    </div>
  );
}

/** Verified Ustads from the API. Streams in; the page never waits for it. */
export async function FeaturedUstads() {
  const t = await getTranslations('home.teachers');
  return (
    <section aria-labelledby="teachers-title" className="page-container py-2xl">
      <div className="flex flex-wrap items-end justify-between gap-md">
        <SectionHeading
          id="teachers-title"
          eyebrow={t('eyebrow')}
          title={t('title')}
          body={t('body')}
        />
        <ButtonLink href="/ustads" variant="outline">
          {t('viewAll')}
          <ArrowIcon />
        </ButtonLink>
      </div>
      <div className="mt-xl">
        <Suspense fallback={<FeaturedSkeleton />}>
          <FeaturedList />
        </Suspense>
      </div>
    </section>
  );
}
