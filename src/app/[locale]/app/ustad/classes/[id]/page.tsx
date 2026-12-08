import type { Metadata } from 'next';
import { ArrowLeftIcon, VideoIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound, unstable_rethrow } from 'next/navigation';
import { Suspense } from 'react';
import { ButtonLink } from '@/components/ui/button-link';
import { OutcomeSection } from '@/components/classroom/outcome-section';
import { AssessmentForm } from '@/components/teaching/assessment-form';
import { StatusPill } from '@/components/teaching/class-list';
import { LessonPanel } from '@/components/teaching/lesson-panel';
import { optional } from '@/components/teaching/load';
import { ReschedulePanel } from '@/components/teaching/reschedule-panel';
import {
  getAssessment,
  getClass,
  getClassLesson,
  listReschedules,
  listSurahs,
  LIVE_STATUSES,
  type ClassSession,
  type SessionStatus,
} from '@/lib/api/classes';
import { isNotFound } from '@/lib/api/errors';
import { listAssessmentRevisions } from '@/lib/api/lms';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';
import { AreaSkeleton } from '../../../area-skeleton';

type Params = Promise<{ id: string }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The API accepts assessment drafts in these statuses, and submission in the last two of them. */
const DRAFTABLE: SessionStatus[] = [
  'SCHEDULED',
  'WAITING_FOR_USTAD',
  'WAITING_FOR_STUDENT',
  'IN_PROGRESS',
  'UNDER_REVIEW',
  'COMPLETED',
  'INTERRUPTED',
];
const SUBMITTABLE: SessionStatus[] = ['COMPLETED', 'INTERRUPTED'];
/** A move before the class, or a replacement after a missed one; the API has the final say. */
const RESCHEDULABLE: SessionStatus[] = [
  'TENTATIVE',
  'SCHEDULED',
  'STUDENT_NO_SHOW',
  'USTAD_NO_SHOW',
  'BOTH_ABSENT',
  'INTERRUPTED',
];

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('teaching.classPage');
  return { title: t('metaTitle'), robots: { index: false } };
}

async function loadClass(id: string): Promise<ClassSession> {
  try {
    return await getClass(id);
  } catch (error) {
    unstable_rethrow(error);
    if (isNotFound(error)) notFound();
    throw error;
  }
}

/** One class: prepare the lesson, join, then record the assessment (PRD §9, §10). */
async function ClassPage({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireArea('ustad');
  const session = await loadClass(id);
  if (session.role !== 'USTAD') notFound();
  const t = await getTranslations('teaching.classPage');
  const tStatus = await getTranslations('classEnums.status');
  const tKind = await getTranslations('classEnums.kind');
  const format = await getFormatter();
  const timeZone = viewer.me.timezone;
  // Server Component: rendered once per request, so one reading of the clock.
  const now = new Date().getTime();

  const [lesson, assessment, surahs, reschedules, revisions] = await Promise.all([
    optional(() => getClassLesson(id)),
    optional(() => getAssessment(id)),
    optional(() => listSurahs()),
    optional(() => listReschedules(id)),
    optional(() => listAssessmentRevisions(id)),
  ]);
  // The Ustad corrects within the window the API reports; supervisors at any time.
  const canCorrect =
    assessment?.status === 'SUBMITTED' &&
    (viewer.can('assessments.review') ||
      (assessment.correctableUntil
        ? new Date(assessment.correctableUntil).getTime() > now
        : false));
  const surahOptions = (surahs ?? []).map(
    ({ number, transliteration, nameEnglish, ayahCount }) => ({
      number,
      transliteration,
      nameEnglish,
      ayahCount,
    }),
  );
  const live = LIVE_STATUSES.includes(session.status);
  const joinable = live && now < new Date(session.joinClosesAt).getTime();
  const showAssessment = DRAFTABLE.includes(session.status) || assessment !== null;

  return (
    <>
      <ButtonLink href="/app/ustad/schedule" variant="ghost" size="sm" className="-ms-3 mb-sm">
        <ArrowLeftIcon aria-hidden="true" className="rtl:rotate-180" />
        {t('back')}
      </ButtonLink>
      <header className="mb-xl flex flex-wrap items-end justify-between gap-md">
        <div className="space-y-xs">
          <p className="label-caps text-gold-ink">
            {session.kind === 'REGULAR' ? t('eyebrow') : tKind(session.kind)}
          </p>
          <h1 className="headline text-h2" dir="auto">
            {session.student.fullName}
          </h1>
          <p className="flex flex-wrap items-center gap-sm text-body text-ink-2">
            <span className="tabular">
              {format.dateTimeRange(new Date(session.startsAt), new Date(session.endsAt), {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                hour: 'numeric',
                minute: '2-digit',
                timeZone,
              })}
            </span>
            <StatusPill status={session.status} label={tStatus(session.status)} />
          </p>
          {session.cancelReason && (
            <p className="text-body-sm text-ink-3" dir="auto">
              {session.cancelReason}
            </p>
          )}
        </div>
        {joinable && (
          <ButtonLink href={`/classroom/${session.id}`} size="lg">
            <VideoIcon aria-hidden="true" />
            {t('join')}
          </ButtonLink>
        )}
      </header>

      <div className="grid gap-lg xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] xl:items-start">
        <div className="space-y-lg">
          {showAssessment ? (
            <AssessmentForm
              sessionId={session.id}
              assessment={assessment}
              lesson={lesson?.assignment ?? null}
              surahs={surahOptions}
              canSubmit={SUBMITTABLE.includes(session.status)}
              timeZone={timeZone}
              revisions={revisions?.items ?? []}
              canCorrect={canCorrect}
            />
          ) : (
            <p className="rounded-2xl border border-dashed border-rule-strong p-lg text-body-sm text-ink-3">
              {t('noAssessment')}
            </p>
          )}
        </div>
        {/* Before the class the lesson comes first; after it, the assessment. */}
        <div className={cn('space-y-lg', live && 'order-first xl:order-none')}>
          {lesson && live && (
            <LessonPanel sessionId={session.id} initial={lesson.assignment} surahs={surahOptions} />
          )}
          <OutcomeSection
            sessionId={session.id}
            earlyEnd={session.earlyEnd}
            dispute={session.dispute}
            disputeUntil={session.disputeUntil}
            timeZone={timeZone}
          />
          <ReschedulePanel
            sessionId={session.id}
            items={reschedules ?? (session.pendingReschedule ? [session.pendingReschedule] : [])}
            canPropose={RESCHEDULABLE.includes(session.status)}
            timeZone={timeZone}
          />
        </div>
      </div>
    </>
  );
}

export default function UstadClassPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<AreaSkeleton />}>
      <ClassPage params={params} />
    </Suspense>
  );
}
