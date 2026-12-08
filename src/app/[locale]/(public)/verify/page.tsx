import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { redirect } from '@/i18n/navigation';
import { VerifyForm } from './verify-form';
import { alternatesFor } from '@/lib/site';

type SearchParams = Promise<{ code?: string | string[] }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.verification');
  return {
    title: t('metaTitle'),
    description: t('intro'),
    alternates: alternatesFor(await getLocale(), '/verify'),
  };
}

async function Lookup({ searchParams }: { searchParams: SearchParams }) {
  const { code } = await searchParams;
  const value = (Array.isArray(code) ? code[0] : code)?.trim();
  if (value) {
    redirect({ href: `/verify/${encodeURIComponent(value)}`, locale: await getLocale() });
  }
  return <VerifyForm />;
}

export default async function VerifyPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations('learner.verification');
  return (
    <div className="page-container max-w-3xl py-2xl">
      <p className="label-caps text-gold-ink">{t('eyebrow')}</p>
      <h1 className="mt-xs headline text-h1">{t('title')}</h1>
      <p className="mt-sm max-w-[56ch] text-body-lg text-ink-2">{t('intro')}</p>
      <div className="mt-xl">
        <Suspense fallback={null}>
          <Lookup searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
