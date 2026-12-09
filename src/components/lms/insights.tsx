import { AwardIcon, FlameIcon, RepeatIcon, TriangleAlertIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import type {
  AttendanceStats,
  Milestone,
  MistakeHotspot,
  RevisionTrack,
  SkillView,
  TrendPoint,
} from '@/lib/api/lms-shared';
import { cn } from '@/lib/utils';

/**
 * Learner insights shared by the learner, parent, Ustad and admin views
 * (PRD §15): attendance and streak, weekly mistake trend, repeated-mistake
 * ayahs, milestones, Qaida and Tajweed skills, and the revision schedule.
 * Presentational only: usable from Server and Client Components.
 */

export type SurahNames = Readonly<Record<number, string>>;

export function AttendanceSummary({ attendance }: { attendance: AttendanceStats }) {
  const t = useTranslations('lms.insights');
  const format = useFormatter();
  const rate =
    attendance.attendanceRateBp === null
      ? '–'
      : format.number(attendance.attendanceRateBp / 10_000, {
          style: 'percent',
          maximumFractionDigits: 0,
        });
  const absences = attendance.studentNoShows + attendance.bothAbsent;
  return (
    <div className="space-y-sm">
      <dl className="grid grid-cols-3 gap-sm">
        <div>
          <dt className="text-label text-ink-3">{t('attendanceRate')}</dt>
          <dd className="tabular text-h3 font-medium text-ink-1">{rate}</dd>
        </div>
        <div>
          <dt className="text-label text-ink-3">{t('streak')}</dt>
          <dd className="flex items-center gap-1 tabular text-h3 font-medium text-ink-1">
            <FlameIcon
              aria-hidden="true"
              className={cn(
                'size-4',
                attendance.currentStreak > 0 ? 'text-gold-ink' : 'text-ink-4',
              )}
            />
            {attendance.currentStreak}
          </dd>
        </div>
        <div>
          <dt className="text-label text-ink-3">{t('longestStreak')}</dt>
          <dd className="tabular text-h3 font-medium text-ink-1">{attendance.longestStreak}</dd>
        </div>
      </dl>
      <p className="text-body-sm text-ink-3">
        {t('attendanceLine', { attended: attendance.attended, absences })}
        {attendance.ustadNoShows > 0 && (
          <> · {t('ustadAbsences', { count: attendance.ustadNoShows })}</>
        )}
      </p>
    </div>
  );
}

/** Weekly average of recitation and Tajweed mistakes, oldest week first. */
export function MistakeTrend({ points }: { points: TrendPoint[] }) {
  const t = useTranslations('lms.insights');
  const format = useFormatter();
  const values = points.map((p) => (p.recitationMistakes ?? 0) + (p.tajweedMistakes ?? 0));
  const max = Math.max(1, ...values);
  const assessed = points.filter((p) => p.assessments > 0);
  if (assessed.length === 0) {
    return <p className="text-body-sm text-ink-3">{t('trendEmpty')}</p>;
  }
  const first = assessed[0];
  const last = assessed.at(-1);
  const total = (p: TrendPoint | undefined) =>
    p ? (p.recitationMistakes ?? 0) + (p.tajweedMistakes ?? 0) : 0;
  const n = (value: number) => format.number(value, { maximumFractionDigits: 1 });
  const week = (iso: string) =>
    format.dateTime(new Date(`${iso}T12:00:00Z`), {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    });
  return (
    <figure className="space-y-xs">
      <div
        aria-hidden="true"
        className="flex h-24 items-end gap-1 border-b border-rule pb-px"
        dir="ltr"
      >
        {points.map((point, index) => (
          <span
            key={point.weekStart}
            title={`${week(point.weekStart)}: ${n(values[index] ?? 0)}`}
            className={cn(
              'flex-1 rounded-t-sm',
              point.assessments === 0 ? 'bg-paper-sunken' : 'bg-green/70',
            )}
            style={{
              height:
                point.assessments === 0
                  ? '4%'
                  : `${Math.max(6, ((values[index] ?? 0) / max) * 100)}%`,
            }}
          />
        ))}
      </div>
      <figcaption className="text-body-sm text-ink-3">
        {t('trendCaption', {
          from: n(total(first)),
          to: n(total(last)),
          weeks: points.length,
        })}
      </figcaption>
      <table className="sr-only">
        <caption>{t('trendTitle')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('week')}</th>
            <th scope="col">{t('recitation')}</th>
            <th scope="col">{t('tajweed')}</th>
            <th scope="col">{t('assessments')}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.weekStart}>
              <th scope="row">{week(point.weekStart)}</th>
              <td>{point.recitationMistakes === null ? '–' : n(point.recitationMistakes)}</td>
              <td>{point.tajweedMistakes === null ? '–' : n(point.tajweedMistakes)}</td>
              <td>{point.assessments}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export function MistakeHotspots({
  hotspots,
  surahNames,
}: {
  hotspots: MistakeHotspot[];
  surahNames: SurahNames;
}) {
  const t = useTranslations('lms.insights');
  const tKind = useTranslations('lms.mistakeKind');
  if (hotspots.length === 0) {
    return <p className="text-body-sm text-ink-3">{t('hotspotsEmpty')}</p>;
  }
  return (
    <ol className="divide-y divide-rule">
      {hotspots.map((spot) => (
        <li
          key={`${spot.surahNumber}:${spot.ayahNumber}`}
          className="flex items-baseline justify-between gap-sm py-xs text-body-sm"
        >
          <span className="min-w-0">
            <span className="text-ink-1">
              {t('ayahRef', {
                surah: surahNames[spot.surahNumber] ?? String(spot.surahNumber),
                ayah: spot.ayahNumber,
              })}
            </span>
            <span className="block text-ink-3">
              {spot.kinds.map((kind) => tKind(kind)).join(' · ')}
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 tabular text-ink-2">
            <TriangleAlertIcon aria-hidden="true" className="size-3.5 text-gold-ink" />
            {t('times', { count: spot.count })}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function MilestoneList({
  milestones,
  surahNames,
  timeZone,
  limit = 6,
}: {
  milestones: Milestone[];
  surahNames: SurahNames;
  timeZone: string;
  limit?: number;
}) {
  const t = useTranslations('lms.milestones');
  const tTopic = useTranslations('lms.topics');
  const tCert = useTranslations('lms.certificateKind');
  const format = useFormatter();
  if (milestones.length === 0) {
    return <p className="text-body-sm text-ink-3">{t('empty')}</p>;
  }
  return (
    <ol className="space-y-sm">
      {milestones.slice(0, limit).map((m, index) => (
        <li key={`${m.kind}-${m.value}-${m.label}-${index}`} className="flex gap-sm">
          <AwardIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold-ink" />
          <div className="min-w-0 text-body-sm">
            <p className="text-ink-1">
              <MilestoneText
                milestone={m}
                surahNames={surahNames}
                t={t}
                tTopic={tTopic}
                tCert={tCert}
              />
            </p>
            <p className="text-ink-3">
              {format.dateTime(new Date(m.at), { dateStyle: 'medium', timeZone })}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function MilestoneText({
  milestone: m,
  surahNames,
  t,
  tTopic,
  tCert,
}: {
  milestone: Milestone;
  surahNames: SurahNames;
  t: ReturnType<typeof useTranslations<'lms.milestones'>>;
  tTopic: ReturnType<typeof useTranslations<'lms.topics'>>;
  tCert: ReturnType<typeof useTranslations<'lms.certificateKind'>>;
}) {
  switch (m.kind) {
    case 'CLASSES_ATTENDED':
      return <>{t('classes', { count: m.value ?? 0 })}</>;
    case 'SURAH_MEMORIZED':
      return <>{t('surah', { surah: surahNames[m.value ?? 0] ?? String(m.value) })}</>;
    case 'JUZ_MEMORIZED':
      return <>{t('juz', { juz: m.value ?? 0 })}</>;
    case 'QAIDA_LESSON_MASTERED':
      return <>{t('qaida', { lesson: m.value ?? 0 })}</>;
    case 'TAJWEED_TOPIC_MASTERED':
      return (
        <>
          {t('tajweed', {
            topic:
              m.label && tTopic.has(m.label as never) ? tTopic(m.label as never) : (m.label ?? ''),
          })}
        </>
      );
    case 'CERTIFICATE_ISSUED':
      return (
        <>
          {t('certificate', {
            kind:
              m.label && tCert.has(m.label as never) ? tCert(m.label as never) : (m.label ?? ''),
          })}
        </>
      );
  }
}

export function SkillList({ skills }: { skills: SkillView[] }) {
  const t = useTranslations('lms.insights');
  const tTopic = useTranslations('lms.topics');
  if (skills.length === 0) {
    return <p className="text-body-sm text-ink-3">{t('skillsEmpty')}</p>;
  }
  const groups = (['QAIDA', 'TAJWEED'] as const)
    .map((track) => ({ track, items: skills.filter((s) => s.track === track) }))
    .filter((group) => group.items.length > 0);
  return (
    <div className="space-y-sm">
      {groups.map((group) => (
        <div key={group.track} className="space-y-xs">
          <h3 className="label-caps text-gold-ink">{t(`track.${group.track}`)}</h3>
          <ul className="flex flex-wrap gap-1.5">
            {group.items.map((skill) => {
              const name =
                skill.track === 'QAIDA'
                  ? t('qaidaLesson', { lesson: skill.unit })
                  : tTopic.has(skill.unit as never)
                    ? tTopic(skill.unit as never)
                    : skill.unit;
              const mastered = skill.status === 'MASTERED';
              return (
                <li
                  key={skill.unit}
                  className={cn(
                    'rounded-full px-2.5 py-1 text-label',
                    mastered ? 'bg-green-tint text-green' : 'bg-paper-sunken text-ink-2',
                  )}
                >
                  {name}
                  <span className="sr-only">
                    {' '}
                    ({mastered ? t('mastered') : t('practising', { count: skill.attempts })})
                  </span>
                  {!mastered && (
                    <span aria-hidden="true" className="ms-1 tabular text-ink-3">
                      ×{skill.attempts}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <p className="text-body-sm text-ink-3">{t('skillsLegend')}</p>
    </div>
  );
}

export function DueChip({ track }: { track: Pick<RevisionTrack, 'dueState' | 'daysOverdue'> }) {
  const t = useTranslations('lms.revision');
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-label',
        track.dueState === 'OVERDUE' && 'bg-danger/10 text-danger',
        track.dueState === 'DUE_TODAY' && 'bg-gold-tint text-gold-ink',
        track.dueState === 'UPCOMING' && 'bg-paper-sunken text-ink-2',
      )}
    >
      {track.dueState === 'OVERDUE'
        ? t('overdueBy', { count: track.daysOverdue })
        : t(`due.${track.dueState}`)}
    </span>
  );
}

/** Read-only revision schedule: each Juz or Surah, its cycle and when it is due. */
export function RevisionList({ tracks }: { tracks: RevisionTrack[] }) {
  const t = useTranslations('lms.revision');
  const format = useFormatter();
  const active = tracks.filter((track) => track.active);
  if (active.length === 0) {
    return <p className="text-body-sm text-ink-3">{t('empty')}</p>;
  }
  return (
    <ul className="divide-y divide-rule">
      {active.map((track) => (
        <li key={track.id} className="flex items-center justify-between gap-sm py-xs text-body-sm">
          <span className="flex min-w-0 items-center gap-xs">
            <RepeatIcon aria-hidden="true" className="size-4 shrink-0 text-green" />
            <span className="min-w-0">
              <span className="block truncate text-ink-1">{track.label}</span>
              <span className="block text-ink-3">
                {t(`cycle.${track.cycle}`)} ·{' '}
                {t('dueOn', {
                  date: format.dateTime(new Date(`${track.nextDueOn}T12:00:00Z`), {
                    dateStyle: 'medium',
                    timeZone: 'UTC',
                  }),
                })}
              </span>
            </span>
          </span>
          <DueChip track={track} />
        </li>
      ))}
    </ul>
  );
}
