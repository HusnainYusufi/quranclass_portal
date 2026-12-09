import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { SearchBox } from '@/components/admin/search-box';
import { NotificationsNav } from '@/components/admin-platform/notifications-nav';
import {
  DataTable,
  RowChevron,
  RowLink,
  THead,
  Th,
  type SearchParams,
} from '@/components/admin-trust/listing';
import { PageHeader } from '@/components/app/page-header';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { listTemplates } from '@/lib/api/admin-platform';
import { searchTerm } from '@/lib/api/admin-platform-shared';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('notifications') };
}

/** Every message template, with the languages staff changed (PRD §18). */
async function Templates({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('settings.manage') && !viewer.can('audit.read') && !viewer.can('support.handle'))
    return <Forbidden title={tAdmin('notifications')} />;
  const t = await getTranslations('adminPlatform.notifications.templates');
  const tChannel = await getTranslations('adminPlatform.channel');
  const tLanguage = await getTranslations('adminPlatform.language');
  const format = await getFormatter();
  const { raw, q } = searchTerm((await searchParams).q);
  const all = await listTemplates();
  const needle = q?.toLowerCase();
  const items = needle ? all.filter((item) => item.key.includes(needle)) : all;
  const base = '/admin/notifications/templates';

  return (
    <>
      <PageHeader eyebrow={tAdmin('eyebrow')} title={tAdmin('notifications')} />
      <NotificationsNav current="templates" />
      <p className="mb-md max-w-prose text-body-sm text-ink-3">{t('hint')}</p>
      <SearchBox
        id="templates-q"
        value={raw}
        placeholder={t('filterPlaceholder')}
        pathname={base}
      />
      {items.length === 0 ? (
        <Notice title={t('emptyTitle')} />
      ) : (
        <DataTable caption={t('caption')}>
          <THead>
            <Th>{t('key')}</Th>
            <Th className="hidden md:table-cell">{t('channels')}</Th>
            <Th>{t('changed')}</Th>
            <Th className="hidden sm:table-cell">{t('updated')}</Th>
            <Th className="w-10">
              <span className="sr-only">{t('key')}</span>
            </Th>
          </THead>
          <tbody className="divide-y divide-rule">
            {items.map((item) => (
              <tr key={item.key} className="relative transition-colors hover:bg-paper-sunken/40">
                <td className="px-md py-sm">
                  <RowLink href={`${base}/${encodeURIComponent(item.key)}`}>
                    <span dir="ltr" className="font-mono text-[0.8125rem]">
                      {item.key}
                    </span>
                  </RowLink>
                </td>
                <td className="hidden px-md py-sm text-ink-2 md:table-cell">
                  {item.channels.map((channel) => tChannel(channel)).join(', ')}
                </td>
                <td className="px-md py-sm text-ink-2">
                  {item.overridden.length === 0 ? (
                    <span className="text-ink-3">{t('builtIn')}</span>
                  ) : (
                    item.overridden.map((locale) => tLanguage(locale)).join(', ')
                  )}
                </td>
                <td className="hidden px-md py-sm text-ink-3 sm:table-cell">
                  {item.updatedAt
                    ? format.dateTime(new Date(item.updatedAt), {
                        dateStyle: 'medium',
                        timeZone: viewer.me.timezone,
                      })
                    : '—'}
                </td>
                <RowChevron />
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </>
  );
}

export default function TemplatesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <Templates searchParams={searchParams} />
    </Suspense>
  );
}
