import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { getRevision } from '@/lib/api/lms';
import type { ProgressInsights } from '@/lib/api/lms-shared';
import type { SurahNames } from './insights';
import { LearnerReport } from './learner-report';

async function Extras({
  studentId,
  insights,
  surahNames,
  timeZone,
}: {
  studentId: string;
  insights: Partial<ProgressInsights>;
  surahNames: SurahNames;
  timeZone: string;
}) {
  const revision = await getRevision(studentId, timeZone).catch(() => null);
  return (
    <LearnerReport
      insights={insights}
      surahNames={surahNames}
      timeZone={timeZone}
      revision={revision?.tracks ?? []}
    />
  );
}

/** Attendance, streak, mistake trend, repeated mistakes, skills, milestones and revision. */
export function ProgressExtras(props: {
  studentId: string;
  insights: Partial<ProgressInsights>;
  surahNames: SurahNames;
  timeZone: string;
}) {
  return (
    <Suspense
      fallback={
        <div aria-hidden="true" className="grid gap-md lg:grid-cols-2">
          <Skeleton className="block h-40 rounded-2xl" />
          <Skeleton className="block h-40 rounded-2xl" />
        </div>
      }
    >
      <Extras {...props} />
    </Suspense>
  );
}
