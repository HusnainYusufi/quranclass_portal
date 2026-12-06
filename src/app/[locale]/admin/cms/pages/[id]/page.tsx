import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { EditorPage } from '@/components/admin-trust/cms/editor-page';
import { Skeleton } from '@/components/ui/skeleton';

type Params = Promise<{ id: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminTrust.cms');
  return { title: t('editPage') };
}

async function Editor({ params }: { params: Params }) {
  const { id } = await params;
  return <EditorPage kind="page" id={id} />;
}

export default function EditPagePage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<Skeleton className="h-[32rem] w-full rounded-xl" />}>
      <Editor params={params} />
    </Suspense>
  );
}
