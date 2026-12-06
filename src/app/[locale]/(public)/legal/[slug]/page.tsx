import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Notice } from '@/components/ui/notice';
import { isLegalSlug, LEGAL_SLUGS } from '@/lib/legal';

type Params = Promise<{ slug: string }>;

export function generateStaticParams() {
  return LEGAL_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  if (!isLegalSlug(slug)) return {};
  const t = await getTranslations('legal');
  return { title: t(slug) };
}

/** Policy pages (PRD §4). Text comes from the CMS before launch. */
export default async function LegalPage({ params }: { params: Params }) {
  const { slug } = await params;
  if (!isLegalSlug(slug)) notFound();
  const t = await getTranslations('legal');
  return (
    <div className="page-container max-w-3xl py-xl">
      <p className="label-caps text-gold-ink">{t('eyebrow')}</p>
      <h1 className="mt-sm mb-lg headline text-h1">{t(slug)}</h1>
      <Notice title={t('pending')} />
    </div>
  );
}
