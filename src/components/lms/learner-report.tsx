import { GraduationCapIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type {
  CurriculumProgressItem,
  HifzExam,
  ProgressInsights,
  RevisionTrack,
} from '@/lib/api/lms-shared';
import { cn } from '@/lib/utils';
import {
  AttendanceSummary,
  MilestoneList,
  MistakeHotspots,
  MistakeTrend,
  RevisionList,
  SkillList,
  type SurahNames,
} from './insights';

function Card({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn('rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg', className)}
    >
      <h2 className="mb-sm text-body font-medium text-ink-1">{title}</h2>
      {children}
    </section>
  );
}

/**
 * The progress report sections (PRD §15, §18): attendance and streak, mistake
 * trend, repeated-mistake ayahs, skills, milestones and, when given, the
 * revision schedule. Shared by the Ustad, parent and admin views.
 */
export function LearnerReport({
  insights,
  surahNames,
  timeZone,
  revision,
}: {
  insights: Partial<ProgressInsights>;
  surahNames: SurahNames;
  timeZone: string;
  revision?: RevisionTrack[];
}) {
  const t = useTranslations('lms.insights');
  return (
    <div className="grid gap-md lg:grid-cols-2">
      {insights.attendance && (
        <Card title={t('attendanceTitle')}>
          <AttendanceSummary attendance={insights.attendance} />
        </Card>
      )}
      {insights.mistakeTrend && (
        <Card title={t('trendTitle')}>
          <MistakeTrend points={insights.mistakeTrend} />
        </Card>
      )}
      {insights.mistakeHotspots && (
        <Card title={t('hotspotsTitle')}>
          <MistakeHotspots hotspots={insights.mistakeHotspots} surahNames={surahNames} />
        </Card>
      )}
      {insights.skills && (
        <Card title={t('skillsTitle')}>
          <SkillList skills={insights.skills} />
        </Card>
      )}
      {insights.milestones && (
        <Card title={t('milestonesTitle')}>
          <MilestoneList
            milestones={insights.milestones}
            surahNames={surahNames}
            timeZone={timeZone}
          />
        </Card>
      )}
      {revision && (
        <Card title={t('revisionTitle')}>
          <RevisionList tracks={revision} />
        </Card>
      )}
    </div>
  );
}

/** Each program the learner has worked in: lessons passed and the next lesson. */
export function CurriculumProgressList({ items }: { items: CurriculumProgressItem[] }) {
  const t = useTranslations('lms.curriculumProgress');
  const tSpec = useTranslations('enums.specialization');
  const tLevel = useTranslations('enums.level');
  if (items.length === 0) {
    return <p className="text-body-sm text-ink-3">{t('empty')}</p>;
  }
  return (
    <ul className="space-y-md">
      {items.map((item) => {
        const percent = item.lessonCount === 0 ? 0 : (item.passedLessons / item.lessonCount) * 100;
        return (
          <li key={item.curriculumId} className="space-y-1">
            <div className="flex flex-wrap items-baseline justify-between gap-sm text-body-sm">
              <span className="flex min-w-0 items-center gap-xs text-ink-1">
                <GraduationCapIcon aria-hidden="true" className="size-4 shrink-0 text-green" />
                <span className="truncate" dir="auto">
                  {item.title}
                </span>
              </span>
              <span className="tabular text-ink-3">
                {t('passed', { passed: item.passedLessons, total: item.lessonCount })}
              </span>
            </div>
            <div
              role="img"
              aria-label={t('bar', { passed: item.passedLessons, total: item.lessonCount })}
              className="h-1.5 overflow-hidden rounded-full bg-paper-sunken"
            >
              <span
                className="block h-full rounded-full bg-green"
                style={{ width: `${percent}%` }}
              />
            </div>
            <p className="text-body-sm text-ink-3">
              {tSpec(item.specialization)} · {tLevel(item.level)}
              {' · '}
              {item.nextLesson
                ? t('next', { n: item.nextLesson.sequence, title: item.nextLesson.title })
                : t('complete')}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export function HifzExamStatusChip({ status }: { status: HifzExam['status'] }) {
  const t = useTranslations('lms.hifz.status');
  return (
    <span
      className={cn(
        'inline-flex shrink-0 rounded-full px-2 py-0.5 text-label',
        status === 'PASSED' && 'bg-green-tint text-green',
        status === 'FAILED' && 'bg-danger/10 text-danger',
        status === 'SCHEDULED' && 'bg-gold-tint text-gold-ink',
        status === 'CANCELLED' && 'bg-paper-sunken text-ink-3',
      )}
    >
      {t(status)}
    </span>
  );
}

/** A learner's Hifz completion exams, newest first. */
export function HifzExamList({
  exams,
  timeZone,
  linkFor,
}: {
  exams: HifzExam[];
  timeZone: string;
  linkFor?: (exam: HifzExam) => ReactNode;
}) {
  const t = useTranslations('lms.hifz');
  const format = useFormatter();
  if (exams.length === 0) {
    return <p className="text-body-sm text-ink-3">{t('empty')}</p>;
  }
  return (
    <ul className="divide-y divide-rule">
      {exams.map((exam) => (
        <li
          key={exam.id}
          className="flex flex-wrap items-center justify-between gap-sm py-xs text-body-sm"
        >
          <span className="min-w-0">
            <span className="block text-ink-1">
              {exam.kind === 'COMPLETE'
                ? t('complete')
                : t('juzList', { juz: exam.juz.join(', ') })}
            </span>
            <span className="block text-ink-3">
              {format.dateTime(new Date(exam.scheduledFor), {
                dateStyle: 'medium',
                timeStyle: 'short',
                timeZone,
              })}
              {exam.examinerName && ` · ${t('examiner', { name: exam.examinerName })}`}
            </span>
          </span>
          <span className="flex items-center gap-sm">
            <HifzExamStatusChip status={exam.status} />
            {linkFor?.(exam)}
          </span>
        </li>
      ))}
    </ul>
  );
}
