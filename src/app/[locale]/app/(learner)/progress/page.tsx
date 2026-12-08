import { BookOpenCheckIcon, NotebookPenIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { learnerOptions, requireLearner } from '@/components/learner/access';
import { zonedFormatter } from '@/components/learner/format-server';
import { DetailSkeleton, LoadError, Section } from '@/components/learner/page-states';
import { juzFill } from '@/components/learner/progress/compute';
import { JuzGrid } from '@/components/learner/progress/juz-grid';
import { LearnerSwitch } from '@/components/learner/progress/learner-switch';
import { ProgressRing } from '@/components/learner/progress/progress-ring';
import { ProgressExtras } from '@/components/lms/progress-extras';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import {
  getProgress,
  listAssignments,
  listJuz,
  listSurahs,
  type AssignmentView,
  type JuzMeta,
  type ProgressView,
  type SurahMeta,
} from '@/lib/api/progress';
import { cn } from '@/lib/utils';

type SearchParams = Promise<{ student?: string | string[] }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.progress');
  return { title: t('metaTitle') };
}

const SCORES = ['fluency', 'pronunciation', 'memorizationAccuracy', 'preparation'] as const;
const COUNTS = ['recitationMistakes', 'tajweedMistakes', 'hesitations', 'teacherPrompts'] as const;

/** A 1–5 rating as five short bars. */
function ScoreBars({ value, label }: { value: number | null; label: string }) {
  const filled = value === null ? 0 : Math.round(value);
  return (
    <span role="img" aria-label={label} className="flex gap-1">
      {[1, 2, 3, 4, 5].map((step) => (
        <span
          key={step}
          aria-hidden="true"
          className={cn('h-2 w-5 rounded-full', step <= filled ? 'bg-green' : 'bg-paper-sunken')}
        />
      ))}
    </span>
  );
}

function ayahRange(
  t: Awaited<ReturnType<typeof getTranslations<'learner.progress'>>>,
  from: number | null,
  to: number | null,
): string | null {
  if (from === null) return null;
  return to !== null && to !== from ? t('ayahRange', { from, to }) : t('ayah', { ayah: from });
}

async function Progress({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireLearner();
  const t = await getTranslations('learner.progress');
  const tCommon = await getTranslations('learner.common');
  const format = await getFormatter();
  const z = await zonedFormatter(viewer.me.timezone);
  const header = <PageHeader eyebrow={t('eyebrow')} title={t('title')} />;
  const options = await learnerOptions(viewer);
  const { student } = await searchParams;
  const wanted = Array.isArray(student) ? student[0] : student;
  const selected = options.find((o) => o.id === wanted) ?? options[0];

  if (!selected) {
    const parent = viewer.roles.includes('parent') && !viewer.roles.includes('student');
    return (
      <>
        {header}
        <Notice
          title={parent ? t('noChildTitle') : t('noneTitle')}
          actions={
            <ButtonLink href={parent ? '/app/parent' : '/ustads'}>
              {parent ? t('addChild') : t('findUstad')}
            </ButtonLink>
          }
        >
          <p>{parent ? t('noChildBody') : t('noneBody')}</p>
        </Notice>
      </>
    );
  }

  let progress: ProgressView;
  let surahs: SurahMeta[];
  let juz: JuzMeta[];
  let assignments: AssignmentView[];
  try {
    [progress, surahs, juz, assignments] = await Promise.all([
      getProgress(selected.id),
      listSurahs(),
      listJuz(),
      listAssignments(selected.id, { status: 'ASSIGNED', limit: 10 })
        .then((page) => page.items)
        .catch((): AssignmentView[] => []),
    ]);
  } catch {
    return (
      <>
        {header}
        <LearnerSwitch options={options} selected={selected.id} path="/app/progress" />
        <LoadError />
      </>
    );
  }

  const fills = juzFill(surahs, juz, progress.surahs);
  const started = progress.surahs.filter((s) => s.memorized + s.revised + s.read > 0);
  const name = selected.self ? tCommon('you') : selected.name;
  const nothingYet = started.length === 0 && progress.assessmentsSubmitted === 0;
  const pct = (value: number) =>
    format.number(value / 100, { style: 'percent', maximumFractionDigits: 1 });

  return (
    <>
      {header}
      <LearnerSwitch options={options} selected={selected.id} path="/app/progress" />

      {nothingYet ? (
        <Notice title={t('emptyTitle')}>
          <p>{t('emptyBody', { name })}</p>
        </Notice>
      ) : (
        <div className="space-y-md">
          <section
            aria-label={t('totals')}
            className="grid gap-md rounded-xl border border-rule bg-paper-raised p-md md:grid-cols-3"
          >
            {(
              [
                ['memorization', progress.memorization],
                ['revision', progress.revision],
                ['nazra', progress.nazra],
              ] as const
            ).map(([kind, totals]) => (
              <div key={kind} className="flex items-center gap-md">
                <ProgressRing
                  percent={totals.percent}
                  label={t('ringLabel', { kind: t(`kinds.${kind}`), percent: pct(totals.percent) })}
                  size={84}
                />
                <div className="min-w-0 space-y-0.5">
                  <p className="label-caps text-gold-ink">{t(`kinds.${kind}`)}</p>
                  <p className="tabular text-h3 font-medium text-ink-1">{pct(totals.percent)}</p>
                  <p className="text-body-sm text-ink-3">
                    {t('totalsLine', {
                      ayahs: totals.ayahs,
                      juz: format.number(totals.juzEquivalent, { maximumFractionDigits: 1 }),
                    })}
                  </p>
                </div>
              </div>
            ))}
          </section>

          <ProgressExtras
            studentId={selected.id}
            insights={progress}
            surahNames={Object.fromEntries(surahs.map((s) => [s.number, s.transliteration]))}
            timeZone={viewer.me.timezone}
          />

          <div className="grid gap-md lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="min-w-0 space-y-md">
              <Section title={t('juzTitle')}>
                <p className="mb-sm text-body-sm text-ink-3">
                  {t('juzHint', {
                    complete: progress.memorization.juzComplete,
                    surahs: progress.memorization.surahsComplete,
                  })}
                </p>
                {fills.length > 0 ? <JuzGrid fills={fills} /> : <LoadError as="h3" />}
              </Section>

              <Section title={t('surahsTitle')}>
                {started.length === 0 ? (
                  <p className="text-body-sm text-ink-3">{t('surahsEmpty')}</p>
                ) : (
                  <>
                    <ul className="space-y-sm">
                      {started.map((surah) => {
                        const share = (n: number) =>
                          `${Math.min(100, (n / surah.ayahCount) * 100)}%`;
                        return (
                          <li key={surah.surah} className="space-y-1">
                            <div className="flex items-baseline justify-between gap-sm text-body-sm">
                              <span className="min-w-0 truncate text-ink-1">
                                <span className="tabular text-ink-3">{surah.surah}.</span>{' '}
                                {surah.transliteration}{' '}
                                <span lang="ar" dir="rtl" className="text-ink-2">
                                  {surah.nameArabic}
                                </span>
                              </span>
                              <span className="shrink-0 tabular text-ink-3">
                                {t('surahCount', {
                                  memorized: surah.memorized,
                                  total: surah.ayahCount,
                                })}
                              </span>
                            </div>
                            <div
                              role="img"
                              aria-label={t('surahBar', {
                                name: surah.transliteration,
                                memorized: surah.memorized,
                                revised: surah.revised,
                                read: surah.read,
                                total: surah.ayahCount,
                              })}
                              className="relative h-2 overflow-hidden rounded-full bg-paper-sunken"
                            >
                              <span
                                className="absolute inset-y-0 start-0 bg-gold-tint"
                                style={{ width: share(surah.read) }}
                              />
                              <span
                                className="absolute inset-y-0 start-0 bg-green/45"
                                style={{ width: share(surah.revised) }}
                              />
                              <span
                                className="absolute inset-y-0 start-0 rounded-full bg-green"
                                style={{ width: share(surah.memorized) }}
                              />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                    <p className="mt-sm flex flex-wrap gap-x-md gap-y-1 text-body-sm text-ink-3">
                      <span className="inline-flex items-center gap-1.5">
                        <span aria-hidden="true" className="size-2.5 rounded-full bg-green" />
                        {t('kinds.memorization')}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span aria-hidden="true" className="size-2.5 rounded-full bg-green/45" />
                        {t('kinds.revision')}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span aria-hidden="true" className="size-2.5 rounded-full bg-gold-tint" />
                        {t('kinds.nazra')}
                      </span>
                    </p>
                  </>
                )}
              </Section>

              <Section title={t('recentTitle')}>
                {progress.recentAssessments.length === 0 ? (
                  <p className="text-body-sm text-ink-3">{t('recentEmpty')}</p>
                ) : (
                  <ol className="divide-y divide-rule">
                    {progress.recentAssessments.map((a) => {
                      const surah = surahs.find((s) => s.number === a.completedSurah);
                      const range = ayahRange(t, a.completedFromAyah, a.completedToAyah);
                      return (
                        <li key={a.id} className="space-y-1 py-sm first:pt-0 last:pb-0">
                          <div className="flex flex-wrap items-center justify-between gap-sm">
                            <span className="text-body-sm font-medium text-ink-1">
                              {a.lessonType ? t(`lessonType.${a.lessonType}`) : t('lesson')}
                              {surah && ` · ${surah.transliteration}`}
                              {range && ` · ${range}`}
                            </span>
                            {a.result && (
                              <span
                                className={cn(
                                  'rounded-full px-2 py-0.5 text-label',
                                  a.result === 'PASSED'
                                    ? 'bg-green-tint text-green'
                                    : 'bg-gold-tint text-gold-ink',
                                )}
                              >
                                {t(`result.${a.result}`)}
                              </span>
                            )}
                          </div>
                          <p className="text-body-sm text-ink-3">
                            {a.submittedAt && z.date(a.submittedAt)}
                            {a.submittedAt && ' · '}
                            {t('mistakes', {
                              recitation: a.recitationMistakes,
                              tajweed: a.tajweedMistakes,
                            })}
                          </p>
                          {a.homework && (
                            <p className="text-body-sm text-ink-2" dir="auto">
                              <span className="text-ink-3">{t('homework')}: </span>
                              {a.homework}
                            </p>
                          )}
                          {a.nextLesson && (
                            <p className="text-body-sm text-ink-2" dir="auto">
                              <span className="text-ink-3">{t('nextLesson')}: </span>
                              {a.nextLesson}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </Section>
            </div>

            <aside className="space-y-md">
              <Section title={t('averagesTitle')}>
                <p className="mb-sm text-body-sm text-ink-3">
                  {t('averagesHint', { count: progress.assessmentsSubmitted })}
                </p>
                <dl className="space-y-sm text-body-sm">
                  {SCORES.map((key) => {
                    const value = progress.averages[key];
                    const shown =
                      value === null ? '–' : format.number(value, { maximumFractionDigits: 1 });
                    return (
                      <div key={key} className="flex items-center justify-between gap-sm">
                        <dt className="text-ink-2">{t(`score.${key}`)}</dt>
                        <dd className="flex items-center gap-sm">
                          <ScoreBars value={value} label={t('scoreLabel', { score: shown })} />
                          <span className="w-6 text-end tabular text-ink-1">{shown}</span>
                        </dd>
                      </div>
                    );
                  })}
                </dl>
                <dl className="mt-md grid grid-cols-2 gap-sm border-t border-rule pt-sm text-body-sm">
                  {COUNTS.map((key) => {
                    const value = progress.averages[key];
                    return (
                      <div key={key}>
                        <dt className="text-ink-3">{t(`count.${key}`)}</dt>
                        <dd className="tabular text-body font-medium text-ink-1">
                          {value === null
                            ? '–'
                            : format.number(value, { maximumFractionDigits: 1 })}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </Section>

              <Section title={t('assignmentsTitle')}>
                {assignments.length === 0 ? (
                  <p className="flex gap-xs text-body-sm text-ink-3">
                    <BookOpenCheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    {t('assignmentsEmpty')}
                  </p>
                ) : (
                  <ul className="space-y-sm">
                    {assignments.map((item) => {
                      const range = ayahRange(t, item.fromAyah, item.toAyah);
                      const where = [
                        item.lessonTitle,
                        item.surahName,
                        range,
                        item.juz !== null ? t('juzN', { juz: item.juz }) : null,
                        item.page !== null ? t('pageN', { page: item.page }) : null,
                      ].filter(Boolean);
                      return (
                        <li key={item.id} className="flex gap-sm">
                          <NotebookPenIcon
                            aria-hidden="true"
                            className="mt-0.5 size-4 shrink-0 text-green"
                          />
                          <div className="min-w-0 space-y-0.5 text-body-sm">
                            <p className="font-medium text-ink-1">
                              {t(`lessonType.${item.lessonType}`)}
                              <span className="font-normal text-ink-3">
                                {' '}
                                ·{' '}
                                {t('forDate', { date: z.calendar(item.assignedFor.slice(0, 10)) })}
                              </span>
                            </p>
                            {where.length > 0 && (
                              <p className="text-ink-2" dir="auto">
                                {where.join(' · ')}
                              </p>
                            )}
                            {item.instructions && (
                              <p className="text-ink-3" dir="auto">
                                {item.instructions}
                              </p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Section>
            </aside>
          </div>
        </div>
      )}
    </>
  );
}

export default function ProgressPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Progress searchParams={searchParams} />
    </Suspense>
  );
}
