import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/app/page-header';
import { Notice } from '@/components/ui/notice';

/** Shown when the viewer can open the admin area but lacks this module's permission. */
export async function Forbidden({ title }: { title: string }) {
  const t = await getTranslations('review');
  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={title} />
      <Notice title={t('forbiddenTitle')}>
        <p>{t('forbiddenBody')}</p>
      </Notice>
    </>
  );
}
