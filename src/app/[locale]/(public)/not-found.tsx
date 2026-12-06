import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { NotFoundPanel } from '@/components/site/not-found-panel';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('errors');
  return { title: t('notFoundMetaTitle'), robots: { index: false } };
}

/** 404 for public pages, inside the site header and footer. */
export default function PublicNotFound() {
  return (
    <div className="page-container py-2xl">
      <NotFoundPanel />
    </div>
  );
}
