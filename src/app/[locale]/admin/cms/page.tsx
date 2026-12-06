import type { Metadata } from 'next';
import { PlusIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { CmsNav, LocaleTag } from '@/components/admin-trust/cms/cms-nav';
import {
  DataTable,
  RowChevron,
  RowLink,
  THead,
  Th,
  pick,
  type SearchParams,
} from '@/components/admin-trust/listing';
import { ContentStatusPill } from '@/components/admin-trust/status';
import { PageHeader } from '@/components/app/page-header';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { CMS_LOCALES, listCmsPages } from '@/lib/api/admin-cms';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('cms') };
}

/** Website pages (about, policies, landing copy), one row per language (PRD §4). */
async function Pages({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('cms.manage')) return <Forbidden title={tAdmin('cms')} />;
  const t = await getTranslations('adminTrust.cms');
  const tCommon = await getTranslations('adminTrust.common');
  const format = await getFormatter();
  const locale = pick((await searchParams).locale, CMS_LOCALES);
  const pages = await listCmsPages(locale);

  return (
    <>
      <PageHeader
        eyebrow={tAdmin('cms')}
        title={t('pagesTitle')}
        actions={
          <ButtonLink href="/admin/cms/pages/new">
            <PlusIcon aria-hidden="true" />
            {t('newPage')}
          </ButtonLink>
        }
      />
      <CmsNav tab="pages" locale={locale} />
      {pages.length === 0 ? (
        <Notice title={t('noPagesTitle')}>
          <p>{t('noPagesBody')}</p>
        </Notice>
      ) : (
        <DataTable caption={t('pagesTitle')}>
          <THead>
            <Th>{t('fieldTitle')}</Th>
            <Th className="hidden md:table-cell">{t('fieldSlug')}</Th>
            <Th>{t('status')}</Th>
            <Th className="hidden sm:table-cell">{t('updated')}</Th>
            <Th className="w-10">
              <span className="sr-only">{tCommon('open')}</span>
            </Th>
          </THead>
          <tbody className="divide-y divide-rule">
            {pages.map((page) => (
              <tr key={page.id} className="relative transition-colors hover:bg-paper-sunken/40">
                <td className="px-md py-sm">
                  <span className="flex items-center gap-sm">
                    <LocaleTag locale={page.locale} />
                    <RowLink href={`/admin/cms/pages/${page.id}`}>
                      <span dir={page.locale === 'ur' ? 'rtl' : 'ltr'}>{page.title}</span>
                    </RowLink>
                  </span>
                </td>
                <td
                  dir="ltr"
                  className="font-mono hidden px-md py-sm text-[0.8125rem] text-ink-3 md:table-cell"
                >
                  /{page.slug}
                </td>
                <td className="px-md py-sm">
                  <ContentStatusPill status={page.status} />
                </td>
                <td className="hidden px-md py-sm text-ink-3 sm:table-cell">
                  {format.dateTime(new Date(page.updatedAt), {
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
    </>
  );
}

export default function CmsPagesPage({ searchParams }: { searchParams: SearchParams }) {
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
      <Pages searchParams={searchParams} />
    </Suspense>
  );
}
