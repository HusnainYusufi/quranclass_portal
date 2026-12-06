import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { NotFoundPanel } from '@/components/site/not-found-panel';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('errors');
  return { title: t('notFoundMetaTitle'), robots: { index: false } };
}

/** 404 inside a locale: shown by notFound() and by unmatched localized paths. */
export default function NotFound() {
  return (
    <main id="main" className="page-container grid min-h-svh content-center py-2xl">
      <NotFoundPanel />
    </main>
  );
}
