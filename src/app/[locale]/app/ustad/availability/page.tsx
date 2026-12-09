import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { AvailabilityEditor } from '@/components/teaching/availability-editor';
import { ExceptionsEditor } from '@/components/teaching/exceptions-editor';
import { optional } from '@/components/teaching/load';
import { Notice } from '@/components/ui/notice';
import { ConflictList } from '@/components/scheduling/conflict-list';
import { listOwnConflicts } from '@/lib/api/scheduling';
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
  const tConflicts = await getTranslations('scheduling.conflicts');
  const [availability, exceptions, conflicts] = await Promise.all([
    optional(() => getOwnAvailability()),
    optional(() => listOwnExceptions()),
    optional(() => listOwnConflicts()),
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
      <>
        {conflicts && conflicts.length > 0 && (
          <section
            aria-labelledby="conflicts-title"
            className="mb-lg space-y-xs rounded-2xl border border-gold/50 bg-gold-tint/40 p-md"
          >
            <h2 id="conflicts-title" className="text-body font-medium text-ink-1">
              {tConflicts('pageTitle', { count: conflicts.length })}
            </h2>
            <p className="text-body-sm text-ink-2">{tConflicts('pageBody')}</p>
            <ConflictList
              conflicts={conflicts}
              timeZone={timeZone}
              classesPath="/app/ustad/classes"
              className="bg-paper-raised"
            />
          </section>
        )}
        <div className="grid gap-lg xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] xl:items-start">
          {availability && (
            <AvailabilityEditor initial={availability.windows} timeZone={timeZone} />
          )}
          <ExceptionsEditor items={exceptions ?? []} timeZone={timeZone} />
        </div>
      </>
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
