import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { AvailabilityEditor } from '@/components/teaching/availability-editor';
import { ExceptionsEditor } from '@/components/teaching/exceptions-editor';
import { optional } from '@/components/teaching/load';
import { Notice } from '@/components/ui/notice';
import { getOwnAvailability, listOwnExceptions } from '@/lib/api/teaching';
import { requireArea } from '@/lib/auth/viewer';
import { AreaSkeleton } from '../../area-skeleton';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('teaching.availability');
  return { title: t('title') };
}

/** Weekly bookable hours and time off (PRD §8). */
async function AvailabilityView() {
  const viewer = await requireArea('ustad');
  const t = await getTranslations('teaching.availability');
  const [availability, exceptions] = await Promise.all([
    optional(() => getOwnAvailability()),
    optional(() => listOwnExceptions()),
  ]);
  const timeZone = availability?.timezone ?? viewer.me.timezone;

  return (
    <>
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} />
      {!availability && (
        <div className="mb-lg">
          <Notice title={t('unavailableTitle')} tone="problem">
            <p>{t('unavailableBody')}</p>
          </Notice>
        </div>
      )}
      <div className="grid gap-lg xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] xl:items-start">
        {availability && <AvailabilityEditor initial={availability.windows} timeZone={timeZone} />}
        <ExceptionsEditor items={exceptions ?? []} timeZone={timeZone} />
      </div>
    </>
  );
}

export default function AvailabilityPage() {
  return (
    <Suspense fallback={<AreaSkeleton />}>
      <AvailabilityView />
    </Suspense>
  );
}
