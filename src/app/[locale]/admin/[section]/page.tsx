import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { ADMIN_SECTIONS, canOpenSection, isAdminSectionSlug } from '@/lib/auth/permissions';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ section: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { section } = await params;
  const t = await getTranslations('admin');
  return { title: isAdminSectionSlug(section) ? t(section) : t('metaTitle') };
}

/** Placeholder for admin modules that ship in later releases. */
async function Section({ params }: { params: Params }) {
  const { section: slug } = await params;
  const section = ADMIN_SECTIONS.find((s) => s.slug === slug);
  if (!section) notFound();
  const viewer = await requireArea('admin');
  if (!canOpenSection({ roles: viewer.roles, permissions: viewer.me.permissions }, section)) {
    notFound();
  }
  const t = await getTranslations('admin');
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t(section.slug)} />
      <Notice title={t('placeholder')}>
        <p>{t(`hint.${section.slug}`)}</p>
      </Notice>
    </>
  );
}

export default function AdminSectionPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<Skeleton className="block h-64 rounded-xl" />}>
      <Section params={params} />
    </Suspense>
  );
}
