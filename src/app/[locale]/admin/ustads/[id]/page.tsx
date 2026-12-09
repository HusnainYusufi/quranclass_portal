import type { Metadata } from 'next';
import { ArrowLeftIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound, unstable_rethrow } from 'next/navigation';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { TeacherStatusBadge } from '@/components/admin/status-badge';
import { TeacherActions } from '@/components/admin/teacher-actions';
import { Fact, Metric, Panel } from '@/components/admin/ustads/panel';
import { RerankForm } from '@/components/admin/ustads/rerank-form';
import { SafeguardingSuspend } from '@/components/admin/ustads/safeguarding-suspend';
import { isTeachingLanguage } from '@/components/ustad/language-list';
import { ButtonLink } from '@/components/ui/button-link';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { QualityScoreCard } from '@/components/reports/quality-score-card';
import { getAdminTeacher, getTeacherQuality } from '@/lib/api/admin-ustads';
import { isNotFound } from '@/lib/api/errors';
import type { AdminTeacherDetail, TeacherQuality } from '@/lib/api/ustad-lifecycle-shared';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WINDOWS = [30, 90, 365] as const;
const RANKED = ['PENDING_AGREEMENT', 'ACTIVE', 'SUSPENDED'];

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('lifecycle.detail');
  return { title: t('metaTitle') };
}

async function load(id: string): Promise<AdminTeacherDetail> {
  try {
    return await getAdminTeacher(id);
  } catch (error) {
    unstable_rethrow(error);
    if (isNotFound(error)) notFound();
    throw error;
  }
}

/**
 * One approved Ustad for staff (PRD §6, §17, §20): profile, lifecycle
 * actions, the emergency safeguarding suspension, quality inputs and rank
 * history with re-ranking.
 */
async function Detail({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const t = await getTranslations('lifecycle.detail');
  const canManage = viewer.can('teachers.manage');
  const canApprove = viewer.can('teachers.approve');
  const canSafeguard = viewer.can('support.safeguarding');
  if (!canManage && !canApprove && !canSafeguard) return <Forbidden title={t('metaTitle')} />;
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const query = await searchParams;
  const requested = Number(Array.isArray(query.window) ? query.window[0] : query.window);
  const windowDays = WINDOWS.find((w) => w === requested) ?? 90;
  const canSeeQuality = canManage || canApprove || viewer.can('reports.read');
  const teacher = await load(id);

  const tEnums = await getTranslations('enums');
  const tLanguage = await getTranslations('languages');
  const tRank = await getTranslations('lifecycle.rank');
  const format = await getFormatter();
  const timeZone = viewer.me.timezone;
  const date = (iso: string | null, withTime = false) =>
    iso
      ? format.dateTime(new Date(iso), {
          dateStyle: 'medium',
          ...(withTime ? { timeStyle: 'short' as const } : {}),
          timeZone,
        })
      : '—';
  const money = (minor: number | null) =>
    minor === null
      ? '—'
      : format.number(minor / 100, {
          style: 'currency',
          currency: teacher.currency,
          maximumFractionDigits: 0,
        });
  const list = (values: string[]) => (values.length > 0 ? values.join(', ') : '—');
  const canSuspendNow =
    (canManage || canSafeguard) &&
    (teacher.status === 'ACTIVE' || teacher.status === 'PENDING_AGREEMENT');

  return (
    <>
      {canManage && (
        <Link
          href="/admin/ustads"
          className="mb-sm inline-flex min-h-11 items-center gap-xs text-body-sm text-ink-3 hover:text-ink-1"
        >
          <ArrowLeftIcon aria-hidden="true" className="size-4 rtl:rotate-180" />
          {t('back')}
        </Link>
      )}
      <header className="mb-lg flex flex-wrap items-end justify-between gap-md">
        <div className="space-y-xs">
          <p className="label-caps text-gold-ink">{t('eyebrow')}</p>
          <h1 className="headline text-h2" dir="auto">
            {teacher.displayName}
          </h1>
          <div className="flex flex-wrap items-center gap-sm text-body-sm text-ink-3">
            <TeacherStatusBadge status={teacher.status} />
            <span>{teacher.rank ? tEnums(`rankInternal.${teacher.rank}`) : t('noRank')}</span>
            <span aria-hidden="true">·</span>
            <span>{t('approvedOn', { date: date(teacher.approvedAt) })}</span>
          </div>
          {teacher.statusReason && (
            <p dir="auto" className="max-w-[60ch] text-body-sm text-ink-2">
              {t('statusReason', { reason: teacher.statusReason })}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-xs">
          {viewer.can('ledger.read') && (
            <Link
              href={`/admin/payments/statements/ustads/${teacher.id}`}
              className="inline-flex min-h-11 items-center text-body-sm text-green underline-offset-4 hover:underline"
            >
              {(await getTranslations('reports.statements'))('ustad')}
            </Link>
          )}
          {canSuspendNow && (
            <SafeguardingSuspend teacherId={teacher.id} name={teacher.displayName} />
          )}
          {canManage && (
            <TeacherActions
              teacherId={teacher.id}
              name={teacher.displayName}
              status={teacher.status}
            />
          )}
        </div>
      </header>

      <div className="grid gap-md lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-md">
          <Panel id="profile" title={t('profile')}>
            {teacher.headline && (
              <p dir="auto" className="text-body text-ink-1">
                {teacher.headline}
              </p>
            )}
            <dl className="grid gap-md sm:grid-cols-2">
              <Fact label={t('languages')}>
                {list(
                  teacher.languages.map((code) =>
                    isTeachingLanguage(code) ? tLanguage(code) : code,
                  ),
                )}
              </Fact>
              <Fact label={t('specializations')}>
                {list(teacher.specializations.map((s) => tEnums(`specialization.${s}`)))}
              </Fact>
              <Fact label={t('ageGroups')}>
                {list(teacher.ageGroups.map((a) => tEnums(`ageGroup.${a}`)))}
              </Fact>
              <Fact label={t('credentials')}>
                {list(teacher.credentials.map((c) => tEnums(`qualificationType.${c}`)))}
              </Fact>
              <Fact label={t('experience')}>{t('years', { count: teacher.yearsExperience })}</Fact>
              <Fact label={t('timezone')}>{teacher.timezone}</Fact>
              <Fact label={t('rates')}>
                {t('rateValues', {
                  hourly: money(teacher.hourlyRateMinor),
                  monthly: money(teacher.monthlyRateMinor),
                })}
              </Fact>
              <Fact label={t('agreement')}>{date(teacher.agreementAcceptedAt)}</Fact>
              <Fact label={t('classes')}>
                {t('classValues', {
                  completed: teacher.completedClasses,
                  students: teacher.activeStudents,
                })}
              </Fact>
              <Fact label={t('rating')}>
                {teacher.ratingAverage === null
                  ? t('noRating')
                  : t('ratingValue', {
                      average: format.number(teacher.ratingAverage, {
                        maximumFractionDigits: 2,
                      }),
                      count: teacher.ratingCount,
                    })}
              </Fact>
              {teacher.bio && (
                <Fact label={t('bio')} wide>
                  {teacher.bio}
                </Fact>
              )}
            </dl>
          </Panel>

          {canSeeQuality && (
            <Panel
              id="quality"
              title={t('quality')}
              action={
                <nav aria-label={t('windowLabel')}>
                  <ul className="flex gap-xs">
                    {WINDOWS.map((days) => (
                      <li key={days}>
                        <Link
                          href={{
                            pathname: `/admin/ustads/${teacher.id}`,
                            query: { window: days },
                          }}
                          scroll={false}
                          aria-current={days === windowDays ? 'true' : undefined}
                          className={cn(
                            'inline-flex min-h-9 items-center rounded-full border px-3 tabular text-body-sm transition-colors',
                            days === windowDays
                              ? 'border-green bg-green text-on-green'
                              : 'border-rule text-ink-2 hover:border-ink-3',
                          )}
                        >
                          {t('windowDays', { days })}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              }
            >
              <Suspense fallback={<Skeleton className="h-64 rounded-xl" />}>
                <QualityFigures
                  teacherId={teacher.id}
                  windowDays={windowDays}
                  timeZone={timeZone}
                  canRecompute={canManage}
                />
              </Suspense>
            </Panel>
          )}

          <Panel id="rank-history" title={tRank('history')}>
            {teacher.rankHistory.length === 0 ? (
              <p className="text-body-sm text-ink-3">{tRank('historyEmpty')}</p>
            ) : (
              <ol className="space-y-md">
                {teacher.rankHistory.map((record) => (
                  <li key={record.id} className="flex gap-sm">
                    <span
                      aria-hidden="true"
                      className="mt-2 block size-1.5 shrink-0 rotate-45 bg-gold"
                    />
                    <div className="min-w-0">
                      <p className="text-body-sm font-medium text-ink-1">
                        {tEnums(`rankInternal.${record.rank}`)}
                        {record.scoreHundredths !== null &&
                          ` · ${tRank('scoreValue', {
                            score: format.number(record.scoreHundredths / 100, {
                              maximumFractionDigits: 2,
                            }),
                          })}`}
                      </p>
                      <p className="text-body-sm text-ink-3">
                        {tRank('historyMeta', {
                          source: tRank(`sources.${record.source}`),
                          date: date(record.createdAt, true),
                          name: record.assignedByName ?? tRank('unknownStaff'),
                        })}
                      </p>
                      {record.reason && (
                        <p dir="auto" className="mt-0.5 text-body-sm text-ink-2">
                          {record.reason}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <aside className="space-y-md">
          {canApprove && RANKED.includes(teacher.status) && (
            <Panel id="rerank" title={tRank('title')}>
              <p className="text-body-sm text-ink-3">{tRank('intro')}</p>
              <RerankForm teacherId={teacher.id} current={teacher.rank} />
            </Panel>
          )}
          {canApprove && (
            <Panel id="pending" title={t('pending')}>
              <ul className="space-y-xs text-body-sm">
                <li className="flex items-center justify-between gap-sm">
                  <span className="text-ink-2">
                    {t('pendingProposals', { count: teacher.pendingRateProposals })}
                  </span>
                  <ButtonLink
                    href={{
                      pathname: '/admin/ustads/rate-proposals',
                      query: { teacherId: teacher.id, status: 'ALL' },
                    }}
                    variant="link"
                  >
                    {t('open')}
                  </ButtonLink>
                </li>
                <li className="flex items-center justify-between gap-sm">
                  <span className="text-ink-2">
                    {t('pendingChanges', { count: teacher.pendingChangeRequests })}
                  </span>
                  <ButtonLink
                    href={{
                      pathname: '/admin/ustads/changes',
                      query: { teacherId: teacher.id, status: 'ALL' },
                    }}
                    variant="link"
                  >
                    {t('open')}
                  </ButtonLink>
                </li>
              </ul>
            </Panel>
          )}
          {canSuspendNow && (
            <p className="rounded-xl border border-danger/30 bg-danger/5 p-md text-body-sm text-ink-2">
              {t('safeguardingHint')}
            </p>
          )}
        </aside>
      </div>
    </>
  );
}

/** Figures a quality review weighs; the source of truth is the reporting module. */
async function QualityFigures({
  teacherId,
  windowDays,
  timeZone,
  canRecompute,
}: {
  teacherId: string;
  windowDays: number;
  timeZone: string;
  canRecompute: boolean;
}) {
  const t = await getTranslations('lifecycle.quality');
  const tEnums = await getTranslations('enums');
  const format = await getFormatter();
  let quality: TeacherQuality;
  try {
    quality = await getTeacherQuality(teacherId, windowDays);
  } catch (error) {
    unstable_rethrow(error);
    return <p className="text-body-sm text-ink-3">{t('unavailable')}</p>;
  }
  const percent = (bp: number | null) =>
    bp === null ? '—' : format.number(bp / 10_000, { style: 'percent', maximumFractionDigits: 1 });
  const average = (value: number | null) =>
    value === null ? '—' : format.number(value, { maximumFractionDigits: 2 });
  const recent = quality.classes.recent;
  const lifetime = quality.classes.lifetime;
  const attendance = recent.attendanceRateBp;

  return (
    <div className="space-y-md">
      <QualityScoreCard teacherId={teacherId} score={quality.score} canRecompute={canRecompute} />
      <dl className="grid grid-cols-2 gap-sm md:grid-cols-4">
        <Metric
          label={t('attendance')}
          value={percent(attendance)}
          hint={t('lifetimeValue', { value: percent(lifetime.attendanceRateBp) })}
          tone={attendance === null ? 'plain' : attendance >= 9_000 ? 'good' : 'warn'}
        />
        <Metric
          label={t('completed')}
          value={format.number(recent.completed)}
          hint={t('lifetimeValue', { value: format.number(lifetime.completed) })}
        />
        <Metric
          label={t('ustadNoShows')}
          value={format.number(recent.ustadNoShows)}
          hint={t('lifetimeValue', { value: format.number(lifetime.ustadNoShows) })}
          tone={recent.ustadNoShows > 0 ? 'warn' : 'plain'}
        />
        <Metric
          label={t('reviews')}
          value={average(quality.reviews.recentAverage)}
          hint={t('reviewsHint', {
            count: quality.reviews.recentCount,
            average: average(quality.reviews.average),
          })}
        />
      </dl>
      <dl className="grid gap-x-md gap-y-sm text-body-sm sm:grid-cols-2">
        <Row label={t('interrupted')} value={format.number(recent.interrupted)} />
        <Row label={t('underReview')} value={format.number(recent.underReview)} />
        <Row label={t('studentNoShows')} value={format.number(recent.studentNoShows)} />
        <Row label={t('bothAbsent')} value={format.number(recent.bothAbsent)} />
        <Row
          label={t('lateJoins')}
          value={
            quality.punctuality.averageLateSeconds === null
              ? format.number(quality.punctuality.lateJoins)
              : t('lateValue', {
                  count: quality.punctuality.lateJoins,
                  minutes: Math.round(quality.punctuality.averageLateSeconds / 60),
                })
          }
        />
        <Row
          label={t('assessments')}
          value={t('assessmentsValue', {
            submitted: quality.assessments.submitted,
            overdue: quality.assessments.overdue,
          })}
          warn={quality.assessments.overdue > 0}
        />
        <Row
          label={t('connection')}
          value={
            quality.connection.samples === 0
              ? t('noSamples')
              : t('connectionValue', { share: percent(quality.connection.poorShareBp) })
          }
        />
        <Row label={t('hiddenReviews')} value={format.number(quality.reviews.hidden)} />
        <Row
          label={t('complaints')}
          value={t('complaintsValue', {
            total: quality.complaints.teacherComplaints,
            open: quality.complaints.open,
          })}
          warn={quality.complaints.open > 0}
        />
        <Row
          label={t('childSafety')}
          value={format.number(quality.complaints.childSafety)}
          warn={quality.complaints.childSafety > 0}
        />
        <Row
          label={t('interview')}
          value={
            quality.interview
              ? t('interviewValue', {
                  score: format.number(quality.interview.scoreHundredths / 100, {
                    maximumFractionDigits: 2,
                  }),
                  rank: tEnums(`rankInternal.${quality.interview.rank}`),
                })
              : '—'
          }
        />
      </dl>
      <p className="text-body-sm text-ink-3">
        {t('footnote', {
          days: quality.windowDays,
          date: format.dateTime(new Date(quality.generatedAt), {
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone,
          }),
        })}
      </p>
    </div>
  );
}

function Row({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-sm border-b border-rule/60 py-1">
      <dt className="text-ink-3">{label}</dt>
      <dd className={cn('tabular', warn ? 'font-medium text-danger' : 'text-ink-1')}>{value}</dd>
    </div>
  );
}

export default function UstadDetailPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-96 w-full rounded-2xl" />
        </div>
      }
    >
      <Detail params={params} searchParams={searchParams} />
    </Suspense>
  );
}
