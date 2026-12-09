import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { learnerOptions, requireLearner } from '@/components/learner/access';
import { ListSkeleton, LoadError } from '@/components/learner/page-states';
import { dateInZone } from '@/components/learner/zoned-format';
import { TimeOffManager } from '@/components/scheduling/time-off-manager';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Link } from '@/i18n/navigation';
import { listLearnerTimeOff, type LearnerTimeOff } from '@/lib/api/scheduling';
import { cn } from '@/lib/utils';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('scheduling.timeOff');
  return { title: t('title') };
}

/** Days off for the learner, or for each child of a parent (PRD §8). */
async function TimeOff({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireLearner();
  const t = await getTranslations('scheduling.timeOff');
  const zone = viewer.me.timezone || 'Asia/Karachi';
  const header = <PageHeader eyebrow={t('eyebrow')} title={t('title')} />;
  const learners = await learnerOptions(viewer);
  if (learners.length === 0) {
    return (
      <>
        {header}
        <Notice
          title={t('noLearnerTitle')}
          actions={<ButtonLink href="/app/parent">{t('addChild')}</ButtonLink>}
        >
          <p>{t('noLearnerBody')}</p>
        </Notice>
      </>
    );
  }
  const params = await searchParams;
  const wanted = typeof params.learner === 'string' ? params.learner : null;
  const learner = learners.find((option) => option.id === wanted) ?? learners[0]!;

  let items: LearnerTimeOff[];
  try {
    items = await listLearnerTimeOff(learner.id);
  } catch {
    return (
      <>
        {header}
        <LoadError />
      </>
    );
  }

  return (
    <>
      {header}
      <p className="-mt-md mb-lg max-w-[62ch] text-body text-ink-2">{t('intro')}</p>
      {learners.length > 1 && (
        <nav aria-label={t('learnerNav')} className="mb-lg flex flex-wrap gap-xs">
          {learners.map((option) => (
            <Link
              key={option.id}
              href={`/app/time-off?learner=${option.id}`}
              aria-current={option.id === learner.id ? 'page' : undefined}
              className={cn(
                'flex min-h-11 items-center rounded-lg border px-md text-body-sm transition-colors duration-[250ms]',
                option.id === learner.id
                  ? 'border-green bg-green-tint text-ink-1'
                  : 'border-rule-strong text-ink-2 hover:border-ink-3',
              )}
            >
              <span dir="auto" className="font-medium">
                {option.self ? t('you') : option.name}
              </span>
            </Link>
          ))}
        </nav>
      )}
      <TimeOffManager
        key={learner.id}
        studentId={learner.id}
        learnerName={learners.length > 1 ? (learner.self ? null : learner.name) : null}
        items={items}
        viewerTimezone={zone}
        today={dateInZone(new Date(), zone)}
      />
    </>
  );
}

export default function TimeOffPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <TimeOff searchParams={searchParams} />
    </Suspense>
  );
}
