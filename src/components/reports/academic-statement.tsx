import 'server-only';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { PrintPageButton } from '@/components/finance/print-page-button';
import { getCurriculumProgress, getStudentOverview } from '@/lib/api/lms';
import { getProgress, listStudentCertificates } from '@/lib/api/progress';

/**
 * A learner's academic statement (PRD §31): Quran progress, attendance,
 * programs, recent assessments and issued certificates, laid out to print or
 * save as PDF from the browser (which shapes Urdu correctly). Read-only over
 * the learning API.
 */
export async function AcademicStatement({
  studentId,
  name,
  timeZone,
}: {
  studentId: string;
  name: string;
  timeZone: string;
}) {
  const t = await getTranslations('reports.academic');
  const tResult = await getTranslations('reports.academic.result');
  const tCourse = await getTranslations('enums.specialization');
  const format = await getFormatter();
  const locale = await getLocale();
  const [progress, overview, programs, certificates] = await Promise.all([
    getProgress(studentId),
    getStudentOverview(studentId, timeZone).catch(() => null),
    getCurriculumProgress(studentId)
      .then((r) => r.items)
      .catch(() => []),
    listStudentCertificates(studentId, { limit: 50 })
      .then((page) => page.items.filter((c) => c.status === 'ISSUED'))
      .catch(() => []),
  ]);
  const date = (iso: string) => format.dateTime(new Date(iso), { dateStyle: 'medium', timeZone });
  const n = (value: number, digits = 1) => format.number(value, { maximumFractionDigits: digits });
  const attendance = overview?.attendance ?? null;
  const totals = [
    { key: 'memorization', value: progress.memorization },
    { key: 'revision', value: progress.revision },
    { key: 'nazra', value: progress.nazra },
  ] as const;

  return (
    <article className="mx-auto max-w-4xl">
      <div className="mb-md flex justify-end print:hidden">
        <PrintPageButton />
      </div>
      <header className="mb-md space-y-0.5 border-b border-rule pb-md">
        <p className="headline text-h3 text-ink-1">Quran Class</p>
        <h1 className="text-h4 font-medium text-ink-1">{t('title')}</h1>
        <p className="text-body text-ink-1" dir="auto">
          {overview?.student?.name ?? name}
        </p>
        {overview?.student && (
          <p className="text-body-sm text-ink-2">{tCourse(overview.student.learningObjective)}</p>
        )}
        <p className="text-label text-ink-3">
          {t('generated', { date: date(new Date().toISOString()) })}
        </p>
      </header>

      <section aria-labelledby="as-quran" className="mb-lg">
        <h2 id="as-quran" className="mb-xs text-body font-medium text-ink-1">
          {t('quran')}
        </h2>
        <dl className="grid grid-cols-1 gap-sm sm:grid-cols-3">
          {totals.map((total) => (
            <div key={total.key} className="break-inside-avoid rounded-xl border border-rule p-sm">
              <dt className="text-label text-ink-3">{t(`totals.${total.key}`)}</dt>
              <dd className="tabular text-body font-medium text-ink-1">
                {t('ayahs', { count: total.value.ayahs })}
              </dd>
              <dd className="text-body-sm text-ink-3">
                {t('surahsJuz', {
                  surahs: total.value.surahsComplete,
                  juz: n(total.value.juzEquivalent),
                })}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {attendance && (
        <section aria-labelledby="as-attendance" className="mb-lg">
          <h2 id="as-attendance" className="mb-xs text-body font-medium text-ink-1">
            {t('attendance')}
          </h2>
          <p className="text-body-sm text-ink-2">
            {t('attendanceLine', {
              completed: attendance.completed,
              missed: attendance.studentNoShows,
              rate:
                attendance.attendanceRateBp === null
                  ? '—'
                  : format.number(attendance.attendanceRateBp / 10_000, {
                      style: 'percent',
                      maximumFractionDigits: 0,
                    }),
              streak: attendance.longestStreak,
            })}
          </p>
        </section>
      )}

      {programs.length > 0 && (
        <section aria-labelledby="as-programs" className="mb-lg">
          <h2 id="as-programs" className="mb-xs text-body font-medium text-ink-1">
            {t('programs')}
          </h2>
          <table className="w-full text-body-sm">
            <thead className="border-b border-rule text-ink-3">
              <tr>
                <th scope="col" className="py-xs text-start font-medium">
                  {t('program')}
                </th>
                <th scope="col" className="py-xs text-end font-medium">
                  {t('lessonsPassed')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {programs.map((p) => (
                <tr key={p.curriculumId} className="break-inside-avoid">
                  <td className="py-xs pe-sm" dir="auto">
                    {locale === 'ur' && p.titleUr ? p.titleUr : p.title}
                  </td>
                  <td className="py-xs text-end tabular">
                    {t('ofLessons', { passed: p.passedLessons, total: p.lessonCount })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section aria-labelledby="as-assessments" className="mb-lg">
        <h2 id="as-assessments" className="mb-xs text-body font-medium text-ink-1">
          {t('assessments', { count: progress.assessmentsSubmitted })}
        </h2>
        {progress.recentAssessments.length === 0 ? (
          <p className="text-body-sm text-ink-3">{t('noAssessments')}</p>
        ) : (
          <table className="w-full text-body-sm">
            <thead className="border-b border-rule text-ink-3">
              <tr>
                <th scope="col" className="py-xs text-start font-medium">
                  {t('date')}
                </th>
                <th scope="col" className="py-xs text-start font-medium">
                  {t('resultCol')}
                </th>
                <th scope="col" className="py-xs text-end font-medium">
                  {t('mistakes')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {progress.recentAssessments.map((a) => (
                <tr key={a.id} className="break-inside-avoid">
                  <td className="py-xs pe-sm tabular whitespace-nowrap">
                    {a.submittedAt ? date(a.submittedAt) : '—'}
                  </td>
                  <td className="py-xs pe-sm">{a.result ? tResult(a.result) : '—'}</td>
                  <td className="py-xs text-end tabular">
                    {a.recitationMistakes + a.tajweedMistakes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section aria-labelledby="as-certificates">
        <h2 id="as-certificates" className="mb-xs text-body font-medium text-ink-1">
          {t('certificates')}
        </h2>
        {certificates.length === 0 ? (
          <p className="text-body-sm text-ink-3">{t('noCertificates')}</p>
        ) : (
          <ul className="space-y-1 text-body-sm">
            {certificates.map((c) => (
              <li key={c.id} className="flex break-inside-avoid flex-wrap justify-between gap-sm">
                <span dir="auto">{c.title}</span>
                <span className="text-ink-3">
                  {c.issuedAt ? date(c.issuedAt) : ''} ·{' '}
                  <span className="font-mono" dir="ltr">
                    {c.number}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="mt-lg text-label text-ink-3">{t('footnote')}</p>
    </article>
  );
}
