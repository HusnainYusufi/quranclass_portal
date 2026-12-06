import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { EditorPage } from '@/components/admin-trust/cms/editor-page';
import { Skeleton } from '@/components/ui/skeleton';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminTrust.cms');
  return { title: t('newPage') };
}

export default function NewPagePage() {
  return (
    <Suspense fallback={<Skeleton className="h-[32rem] w-full rounded-xl" />}>
      <EditorPage kind="page" />
    </Suspense>
  );
}
