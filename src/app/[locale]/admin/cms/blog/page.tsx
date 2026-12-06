import type { Metadata } from 'next';
import { PlusIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { CmsNav, LocaleTag } from '@/components/admin-trust/cms/cms-nav';
import {
  DataTable,
  FilterChips,
  Pager,
  RowChevron,
  RowLink,
  THead,
  Th,
  compact,
  pick,
  uuidParam,
  type SearchParams,
} from '@/components/admin-trust/listing';
import { ContentStatusPill } from '@/components/admin-trust/status';
import { PageHeader } from '@/components/app/page-header';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { CMS_LOCALES, CONTENT_STATUSES, listBlogPosts } from '@/lib/api/admin-cms';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminTrust.cms');
  return { title: t('blogTitle') };
}

/** Blog posts for the public site, by language and status. */
async function Blog({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('cms.manage')) return <Forbidden title={tAdmin('cms')} />;
  const t = await getTranslations('adminTrust.cms');
  const tCommon = await getTranslations('adminTrust.common');
  const tStatus = await getTranslations('adminTrust.enums.contentStatus');
  const format = await getFormatter();
  const params = await searchParams;
  const locale = pick(params.locale, CMS_LOCALES);
  const status = pick(params.status, CONTENT_STATUSES);
  const cursor = uuidParam(params.cursor);
  const page = await listBlogPosts({ locale, status, cursor, limit: 25 });
  const base = '/admin/cms/blog';
  const keep = compact({ locale, status });

  return (
    <>
      <PageHeader
        eyebrow={tAdmin('cms')}
        title={t('blogTitle')}
        actions={
          <ButtonLink href="/admin/cms/blog/new">
            <PlusIcon aria-hidden="true" />
            {t('newPost')}
          </ButtonLink>
        }
      />
      <CmsNav tab="blog" locale={locale} />
      <FilterChips
        label={t('statusFilter')}
        chips={[undefined, ...CONTENT_STATUSES].map((value) => ({
          key: value ?? 'all',
          label: value ? tStatus(value) : t('allStatuses'),
          href: { pathname: base, query: compact({ locale, status: value }) },
          current: value === status,
        }))}
      />
      {page.items.length === 0 ? (
        <Notice title={t('noPostsTitle')}>
          <p>{t('noPostsBody')}</p>
        </Notice>
      ) : (
        <DataTable caption={t('blogTitle')}>
          <THead>
            <Th>{t('fieldTitle')}</Th>
            <Th className="hidden lg:table-cell">{t('fieldAuthor')}</Th>
            <Th className="hidden md:table-cell">{t('fieldTags')}</Th>
            <Th>{t('status')}</Th>
            <Th className="hidden sm:table-cell">{t('updated')}</Th>
            <Th className="w-10">
              <span className="sr-only">{tCommon('open')}</span>
            </Th>
          </THead>
          <tbody className="divide-y divide-rule">
            {page.items.map((post) => (
              <tr key={post.id} className="relative transition-colors hover:bg-paper-sunken/40">
                <td className="px-md py-sm">
                  <span className="flex items-center gap-sm">
                    <LocaleTag locale={post.locale} />
                    <RowLink href={`/admin/cms/blog/${post.id}`}>
                      <span dir={post.locale === 'ur' ? 'rtl' : 'ltr'}>{post.title}</span>
                    </RowLink>
                  </span>
                </td>
                <td dir="auto" className="hidden px-md py-sm text-ink-2 lg:table-cell">
                  {post.authorName}
                </td>
                <td className="hidden px-md py-sm md:table-cell">
                  <span className="flex flex-wrap gap-1">
                    {post.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        dir="auto"
                        className="rounded-sm bg-paper-sunken px-1.5 text-label text-ink-2"
                      >
                        {tag}
                      </span>
                    ))}
                  </span>
                </td>
                <td className="px-md py-sm">
                  <ContentStatusPill status={post.status} />
                </td>
                <td className="hidden px-md py-sm text-ink-3 sm:table-cell">
                  {format.dateTime(new Date(post.updatedAt), {
                    dateStyle: 'medium',
                    timeZone: viewer.me.timezone,
                  })}
                </td>
                <RowChevron />
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
      <Pager
        first={cursor ? { pathname: base, query: keep } : undefined}
        next={
          page.nextCursor
            ? { pathname: base, query: { ...keep, cursor: page.nextCursor } }
            : undefined
        }
        firstLabel={tCommon('first')}
        nextLabel={tCommon('next')}
      />
    </>
  );
}

export default function BlogPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      }
    >
      <Blog searchParams={searchParams} />
    </Suspense>
  );
}
