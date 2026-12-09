import type { Metadata } from 'next';
import { PinIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { CmsNav } from '@/components/admin-trust/cms/cms-nav';
import {
  FilterChips,
  Pager,
  compact,
  one,
  uuidParam,
  type Chip,
  type SearchParams,
} from '@/components/admin-trust/listing';
import { PageHeader } from '@/components/app/page-header';
import {
  AnnouncementDialog,
  AnnouncementStatusActions,
} from '@/components/lms/admin/announcement-dialog';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { listAnnouncements } from '@/lib/api/announcements';
import { ANNOUNCEMENT_STATUSES, type AnnouncementStatus } from '@/lib/api/lms-shared';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('lms.admin.announcements');
  return { title: t('metaTitle') };
}

type View = AnnouncementStatus | 'all';
const VIEWS: View[] = [...ANNOUNCEMENT_STATUSES, 'all'];

/** Announcements on learner, parent and Ustad dashboards (PRD §16), by status. */
async function Announcements({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('cms.manage')) return <Forbidden title={tAdmin('cms')} />;
  const t = await getTranslations('lms.admin.announcements');
  const format = await getFormatter();
  const params = await searchParams;
  const view = VIEWS.find((value) => value === one(params.view)) ?? 'all';
  const cursor = uuidParam(params.cursor);
  const page = await listAnnouncements({
    status: view === 'all' ? undefined : view,
    cursor,
    limit: 25,
  });
  const base = '/admin/cms/announcements';
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: viewer.me.timezone,
    });
  const chips: Chip[] = VIEWS.map((value) => ({
    key: value,
    label: t(`view.${value}`),
    href: { pathname: base, query: compact({ view: value }) },
    current: value === view,
  }));

  return (
    <>
      <PageHeader eyebrow={tAdmin('cms')} title={t('title')} actions={<AnnouncementDialog />} />
      <CmsNav tab="announcements" />
      <FilterChips label={t('views')} chips={chips} />
      {page.items.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t('emptyBody')}</p>
        </Notice>
      ) : (
        <ul className="space-y-sm">
          {page.items.map((item) => (
            <li
              key={item.id}
              className="space-y-xs rounded-xl border border-rule bg-paper-raised p-md"
            >
              <div className="flex flex-wrap items-start justify-between gap-sm">
                <div className="min-w-0 space-y-0.5">
                  <p className="flex items-center gap-xs font-medium text-ink-1">
                    {item.pinned && (
                      <PinIcon aria-label={t('pinned')} className="size-3.5 text-gold-ink" />
                    )}
                    <span dir="auto">{item.title}</span>
                  </p>
                  {item.titleUr && (
                    <p dir="rtl" lang="ur" className="text-body-sm text-ink-2">
                      {item.titleUr}
                    </p>
                  )}
                </div>
                <span
                  className={cn(
                    'inline-flex shrink-0 rounded-full px-2 py-0.5 text-label',
                    item.status === 'PUBLISHED' && 'bg-green-tint text-green',
                    item.status === 'DRAFT' && 'bg-gold-tint text-gold-ink',
                    item.status === 'ARCHIVED' && 'bg-paper-sunken text-ink-3',
                  )}
                >
                  {t(`status.${item.status}`)}
                </span>
              </div>
              <p dir="auto" className="line-clamp-3 text-body-sm whitespace-pre-line text-ink-2">
                {item.body}
              </p>
              <p className="text-label text-ink-3">
                {t(`audienceName.${item.audience}`)} ·{' '}
                {item.locale ? (item.locale === 'ur' ? 'اردو' : 'English') : t('languageAll')}
                {item.startsAt && ` · ${t('from', { when: when(item.startsAt) })}`}
                {item.endsAt && ` · ${t('until', { when: when(item.endsAt) })}`}
                {item.publishedAt && ` · ${t('publishedOn', { when: when(item.publishedAt) })}`}
              </p>
              {item.status !== 'ARCHIVED' && (
                <div className="flex flex-wrap justify-end gap-xs pt-xs">
                  <AnnouncementDialog announcement={item} />
                  <AnnouncementStatusActions id={item.id} status={item.status} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <Pager
        first={cursor ? { pathname: base, query: compact({ view }) } : undefined}
        next={
          page.nextCursor
            ? { pathname: base, query: compact({ view, cursor: page.nextCursor }) }
            : undefined
        }
        firstLabel={t('first')}
        nextLabel={t('next')}
      />
    </>
  );
}

export default function AnnouncementsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<Skeleton className="block h-96 w-full rounded-xl" />}>
      <Announcements searchParams={searchParams} />
    </Suspense>
  );
}
