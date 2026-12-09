import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { LearningNav } from '@/components/admin-trust/curriculum/learning-nav';
import { PageHeader } from '@/components/app/page-header';
import { EditionActions } from '@/components/lms/admin/edition-actions';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { listAllEditions } from '@/lib/api/lms';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('lms.admin');
  return { title: t('tabMushaf') };
}

/**
 * Mushaf editions (PRD §13): text is imported by an engineer from a licensed
 * source, then verified here by an academic reviewer. Learners see verified
 * editions only.
 */
async function Editions() {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('curriculum.manage') && !viewer.can('assessments.review')) {
    return <Forbidden title={tAdmin('curriculum')} />;
  }
  const t = await getTranslations('lms.admin.mushaf');
  const tAdminLms = await getTranslations('lms.admin');
  const format = await getFormatter();
  const editions = await listAllEditions()
    .then((r) => r.items)
    .catch(() => null);

  return (
    <>
      <PageHeader eyebrow={tAdmin('curriculum')} title={tAdminLms('tabMushaf')} />
      <LearningNav
        current="mushaf"
        curricula={viewer.can('curriculum.manage')}
        assessments={viewer.can('assessments.review')}
        mushaf
      />
      <p className="mb-md max-w-prose text-body-sm text-ink-2">{t('intro')}</p>
      {editions === null ? (
        <Notice tone="problem" title={t('loadError')} />
      ) : editions.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t('emptyBody')}</p>
        </Notice>
      ) : (
        <ul className="space-y-sm">
          {editions.map((edition) => (
            <li
              key={edition.id}
              className="flex flex-wrap items-start justify-between gap-md rounded-xl border border-rule bg-paper-raised p-md"
            >
              <div className="min-w-0 space-y-1">
                <p className="flex flex-wrap items-center gap-xs font-medium text-ink-1">
                  {edition.name}
                  {edition.nameUr && (
                    <span lang="ur" dir="rtl" className="font-normal text-ink-2">
                      {edition.nameUr}
                    </span>
                  )}
                  <span
                    className={cn(
                      'inline-flex rounded-full px-2 py-0.5 text-label',
                      edition.status === 'VERIFIED' && 'bg-green-tint text-green',
                      edition.status === 'IMPORTED' && 'bg-gold-tint text-gold-ink',
                      edition.status === 'WITHDRAWN' && 'bg-paper-sunken text-ink-3',
                    )}
                  >
                    {t(`status.${edition.status}`)}
                  </span>
                </p>
                <p className="text-body-sm text-ink-3">
                  <span dir="ltr">{edition.key}</span> · {t(`script.${edition.script}`)} ·{' '}
                  {t('counts', { pages: edition.pageCount, ayahs: edition.ayahCount })}
                </p>
                <p className="text-body-sm text-ink-2">
                  {t('source', { source: edition.sourceName })} · {edition.licence}
                </p>
                {edition.verifiedAt && (
                  <p className="text-body-sm text-ink-3">
                    {t('verifiedOn', {
                      when: format.dateTime(new Date(edition.verifiedAt), {
                        dateStyle: 'medium',
                        timeZone: viewer.me.timezone,
                      }),
                    })}
                  </p>
                )}
              </div>
              <EditionActions edition={edition} canVerify={viewer.can('assessments.review')} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function MushafPage() {
  return (
    <Suspense fallback={<Skeleton className="block h-72 w-full rounded-xl" />}>
      <Editions />
    </Suspense>
  );
}
