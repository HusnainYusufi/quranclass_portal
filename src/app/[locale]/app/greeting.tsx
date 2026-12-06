import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/app/page-header';
import type { Viewer } from '@/lib/auth/viewer';

/** "Assalamu alaikum, {first name}" header for the app homes. */
export async function Greeting({ viewer, eyebrow }: { viewer: Viewer; eyebrow: string }) {
  const t = await getTranslations('app');
  const firstName = viewer.me.fullName.trim().split(/\s+/)[0];
  return (
    <PageHeader
      eyebrow={eyebrow}
      title={firstName ? t('greeting', { name: firstName }) : t('greetingAnon')}
    />
  );
}
