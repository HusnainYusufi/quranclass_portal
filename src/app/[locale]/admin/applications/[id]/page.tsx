import type { Metadata } from 'next';
import { ArrowLeftIcon, BadgeCheckIcon, TriangleAlertIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound, unstable_rethrow } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { ApproveForm } from '@/components/admin/approve-form';
import { CnicReveal } from '@/components/admin/cnic-reveal';
import { DocumentReview } from '@/components/admin/document-review';
import { Forbidden } from '@/components/admin/forbidden';
import { InterviewCard, ScheduleInterview } from '@/components/admin/interviews';
import { ReviewActions } from '@/components/admin/review-actions';
import { approvalBlockers, latestAssessment } from '@/components/admin/scoring';
import { ApplicationStatusBadge } from '@/components/admin/status-badge';
import { VerificationChecks } from '@/components/admin/verification-checks';
import { isTeachingLanguage } from '@/components/ustad/language-list';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { getAdminApplication, getInterviewScoring } from '@/lib/api/admin';
import { listInterviewers } from '@/lib/api/admin-ustads';
import { isNotFound } from '@/lib/api/errors';
import type { AdminApplication, ApplicationStatus } from '@/lib/api/types';
import type { StaffOption } from '@/lib/api/ustad-lifecycle-shared';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ id: string }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REVIEWABLE: readonly ApplicationStatus[] = [
  'UNDER_REVIEW',
  'DOCUMENTS_REQUIRED',
  'INTERVIEW_SCHEDULED',
  'INTERVIEW_COMPLETED',
];
const SCHEDULABLE: readonly ApplicationStatus[] = ['UNDER_REVIEW', 'INTERVIEW_COMPLETED'];

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('review');
  return { title: t('detailTitle') };
}

/** Staff who may interview; an empty list if the directory is unavailable. */
async function interviewersFor(canManage: boolean): Promise<StaffOption[]> {
  if (!canManage) return [];
  try {
    return await listInterviewers();
  } catch (error) {
    unstable_rethrow(error);
    return [];
  }
}

async function load(id: string): Promise<AdminApplication> {
  try {
    return await getAdminApplication(id);
  } catch (error) {
    unstable_rethrow(error);
    if (isNotFound(error)) notFound();
    throw error;
  }
}

function Card({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      aria-labelledby={id}
      className="space-y-md rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
    >
      <h2 id={id} className="text-body font-medium text-ink-1">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Fact({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'sm:col-span-2' : undefined}>
      <dt className="text-body-sm text-ink-3">{label}</dt>
      <dd dir="auto" className="mt-0.5 text-body-sm whitespace-pre-line text-ink-1">
        {children}
      </dd>
    </div>
  );
}

/** One application, everything a reviewer needs on one page (PRD §6). */
async function Detail({ params }: { params: Params }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('teacher_applications.review'))
    return <Forbidden title={tAdmin('applications')} />;
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [app, scoring, interviewers] = await Promise.all([
    load(id),
    getInterviewScoring(viewer.can('settings.manage')),
    interviewersFor(viewer.can('interviews.manage')),
  ]);
  const interviewerNames = new Map(interviewers.map((person) => [person.id, person.fullName]));
  const t = await getTranslations('review');
  const tEnums = await getTranslations('enums');
  const tLanguage = await getTranslations('languages');
  const tMethod = await getTranslations('enums.payoutMethod');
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
          currency: app.currency,
          maximumFractionDigits: 0,
        });
  const reviewable = REVIEWABLE.includes(app.status);
  const canManageInterviews = viewer.can('interviews.manage');
  const canApprove = viewer.can('teachers.approve');
  const interviews = [...app.interviews].sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));
  const assessment = latestAssessment(app);
  const languageName = (code: string) => (isTeachingLanguage(code) ? tLanguage(code) : code);

  return (
    <>
      <Link
        href="/admin/applications"
        className="mb-sm inline-flex min-h-11 items-center gap-xs text-body-sm text-ink-3 hover:text-ink-1"
      >
        <ArrowLeftIcon aria-hidden="true" className="size-4 rtl:rotate-180" />
        {t('backToQueue')}
      </Link>
      <header className="mb-lg flex flex-wrap items-end justify-between gap-md">
        <div className="space-y-xs">
          <p className="label-caps text-gold-ink">{t('detailTitle')}</p>
          <h1 className="headline text-h2">{app.displayName}</h1>
          <div className="flex flex-wrap items-center gap-sm text-body-sm text-ink-3">
            <ApplicationStatusBadge status={app.status} />
            <span>{t('submittedOn', { date: date(app.submittedAt, true) })}</span>
          </div>
        </div>
        <ReviewActions id={app.id} status={app.status} />
      </header>

      {app.duplicateCnic && (
        <p
          role="alert"
          className="mb-lg flex gap-sm rounded-xl border border-danger/40 bg-danger/5 p-md text-body-sm text-ink-1"
        >
          <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-danger" />
          {t('duplicateCnic')}
        </p>
      )}
      {app.documentsRequestNote && app.status === 'DOCUMENTS_REQUIRED' && (
        <p className="mb-lg rounded-xl border border-gold/50 bg-gold-tint p-md text-body-sm text-ink-1">
          {t('documentsRequested', { note: app.documentsRequestNote })}
        </p>
      )}

      <div className="grid gap-lg xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-lg">
          <Card id="applicant" title={t('section.applicant')}>
            <dl className="grid gap-md sm:grid-cols-2">
              <Fact label={t('field.fullName')}>{app.contact.fullName}</Fact>
              <Fact label={t('field.email')}>
                <span dir="ltr">{app.contact.email ?? '—'}</span>
              </Fact>
              <Fact label={t('field.phone')}>
                <span dir="ltr" className="tabular">
                  {app.contact.phone ?? app.phone ?? '—'}
                </span>
              </Fact>
              <Fact label={t('field.cnic')}>
                <CnicReveal
                  id={app.id}
                  last4={app.cnicLast4}
                  canReveal={viewer.can('teacher_documents.read')}
                />
              </Fact>
              <Fact label={t('field.gender')}>{tEnums(`gender.${app.gender}`)}</Fact>
              <Fact label={t('field.dateOfBirth')}>
                {app.dateOfBirth
                  ? format.dateTime(new Date(`${app.dateOfBirth}T00:00:00Z`), {
                      dateStyle: 'medium',
                      timeZone: 'UTC',
                    })
                  : '—'}
              </Fact>
              <Fact label={t('field.location')}>
                {[app.city, app.country].filter(Boolean).join(', ') || '—'}
              </Fact>
              <Fact label={t('field.timezone')}>{app.timezone}</Fact>
            </dl>
          </Card>

          <Card id="teaching" title={t('section.teaching')}>
            <dl className="grid gap-md sm:grid-cols-2">
              <Fact label={t('field.specializations')}>
                {app.specializations.map((s) => tEnums(`specialization.${s}`)).join(', ') || '—'}
              </Fact>
              <Fact label={t('field.languages')}>
                {app.languages.map(languageName).join(', ') || '—'}
              </Fact>
              <Fact label={t('field.ageGroups')}>
                {app.ageGroups.map((a) => tEnums(`ageGroup.${a}`)).join(', ') || '—'}
              </Fact>
              <Fact label={t('field.experience')}>
                {t('years', { years: app.yearsExperience })}
                {app.institute ? ` · ${app.institute}` : ''}
              </Fact>
              <Fact label={t('field.expectedHourly')}>{money(app.expectedHourlyFeeMinor)}</Fact>
              <Fact label={t('field.expectedMonthly')}>{money(app.expectedMonthlyFeeMinor)}</Fact>
              <Fact label={t('field.headline')} wide>
                {app.headline ?? '—'}
              </Fact>
              <Fact label={t('field.bio')} wide>
                {app.bio ?? '—'}
              </Fact>
              {app.experienceSummary && (
                <Fact label={t('field.experienceSummary')} wide>
                  {app.experienceSummary}
                </Fact>
              )}
              {app.availabilityNote && (
                <Fact label={t('field.availability')} wide>
                  {app.availabilityNote}
                </Fact>
              )}
            </dl>
          </Card>

          <Card id="documents" title={t('section.documents')}>
            <DocumentReview
              applicationId={app.id}
              documents={app.documents}
              canRead={viewer.can('teacher_documents.read')}
              canReview={reviewable}
            />
          </Card>

          <Card id="qualifications" title={t('section.qualifications')}>
            {app.qualifications.length === 0 ? (
              <p className="text-body-sm text-ink-3">{t('noQualifications')}</p>
            ) : (
              <ul className="divide-y divide-rule">
                {app.qualifications.map((q) => {
                  const certificate = app.documents.find((d) => d.id === q.documentId);
                  return (
                    <li key={q.id} className="flex flex-wrap items-start gap-sm py-sm text-body-sm">
                      <span className="rounded-full bg-gold-tint px-2 py-0.5 text-gold-ink">
                        {tEnums(`qualificationType.${q.type}`)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-ink-1">{q.title}</p>
                        <p className="text-ink-3">
                          {[q.institution, q.year].filter(Boolean).join(' · ') || '—'}
                          {certificate && ` · ${t('certificateAttached')}`}
                        </p>
                      </div>
                      {q.verified && (
                        <span className="inline-flex items-center gap-1 text-ok">
                          <BadgeCheckIcon aria-hidden="true" className="size-4" />
                          {t('verified')}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card id="references" title={t('section.references')}>
            {app.references.length === 0 ? (
              <p className="text-body-sm text-ink-3">{t('noReferences')}</p>
            ) : (
              <ul className="grid gap-sm sm:grid-cols-2">
                {app.references.map((reference) => (
                  <li
                    key={`${reference.name}-${reference.phone}`}
                    className="rounded-xl border border-rule p-sm text-body-sm"
                  >
                    <p className="font-medium text-ink-1">{reference.name}</p>
                    <p className="text-ink-3">{reference.relation}</p>
                    <p dir="ltr" className="tabular text-ink-2 rtl:text-end">
                      {reference.phone}
                    </p>
                    {reference.email && (
                      <p dir="ltr" className="text-ink-2 rtl:text-end">
                        {reference.email}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card id="interviews" title={t('section.interviews')}>
            {interviews.length === 0 && !SCHEDULABLE.includes(app.status) && (
              <p className="text-body-sm text-ink-3">{t('noInterviews')}</p>
            )}
            {interviews.map((interview) => (
              <InterviewCard
                key={interview.id}
                interview={interview}
                interviewerName={interviewerNames.get(interview.interviewerId) ?? null}
                viewerId={viewer.me.id}
                canManage={canManageInterviews}
                canApprove={canApprove}
                scoring={scoring}
                timeZone={timeZone}
              />
            ))}
            {SCHEDULABLE.includes(app.status) &&
              (canManageInterviews ? (
                <ScheduleInterview
                  applicationId={app.id}
                  viewerId={viewer.me.id}
                  viewerName={viewer.me.fullName}
                  reviewerId={app.reviewerId}
                  interviewers={interviewers}
                  timeZone={timeZone}
                />
              ) : (
                <p className="text-body-sm text-ink-3">{t('needsInterviewPermission')}</p>
              ))}
          </Card>

          {app.status === 'INTERVIEW_COMPLETED' && canApprove && (
            <ApproveForm
              teacherId={app.teacherId}
              scoredRank={assessment?.rank ?? null}
              expectedHourlyMinor={app.expectedHourlyFeeMinor}
              expectedMonthlyMinor={app.expectedMonthlyFeeMinor}
              pendingBlockers={approvalBlockers(app)}
            />
          )}
        </div>

        <aside className="space-y-lg xl:sticky xl:top-lg xl:self-start">
          <Card id="checks" title={t('section.checks')}>
            <VerificationChecks
              applicationId={app.id}
              checks={app.verificationChecks}
              editable={reviewable}
              timeZone={timeZone}
            />
          </Card>
          <Card id="history" title={t('section.history')}>
            <dl className="space-y-sm">
              <Fact label={t('field.created')}>{date(app.createdAt, true)}</Fact>
              <Fact label={t('field.submitted')}>{date(app.submittedAt, true)}</Fact>
              <Fact label={t('field.reviewStarted')}>{date(app.reviewStartedAt, true)}</Fact>
              <Fact label={t('field.reviewer')}>
                {app.reviewerId ? (
                  app.reviewerId === viewer.me.id ? (
                    t('you')
                  ) : (
                    <span className="font-mono text-xs">{app.reviewerId.slice(0, 8)}</span>
                  )
                ) : (
                  '—'
                )}
              </Fact>
              <Fact label={t('field.decided')}>{date(app.decidedAt, true)}</Fact>
              {app.decisionReason && (
                <Fact label={t('field.decisionReason')}>{app.decisionReason}</Fact>
              )}
            </dl>
          </Card>
          <Card id="payout" title={t('section.payout')}>
            {app.payoutAccount ? (
              <dl className="space-y-sm">
                <Fact label={t('field.payoutMethod')}>{tMethod(app.payoutAccount.method)}</Fact>
                <Fact label={t('field.accountTitle')}>{app.payoutAccount.accountTitle}</Fact>
                <Fact label={t('field.accountNumber')}>
                  <span dir="ltr" className="tabular">
                    •••• {app.payoutAccount.accountLast4}
                  </span>
                </Fact>
                {app.payoutAccount.bankName && (
                  <Fact label={t('field.bankName')}>{app.payoutAccount.bankName}</Fact>
                )}
              </dl>
            ) : (
              <p className="text-body-sm text-ink-3">{t('noPayout')}</p>
            )}
          </Card>
        </aside>
      </div>
    </>
  );
}

export default function ApplicationDetailPage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-16 w-80" />
          <div className="grid gap-lg xl:grid-cols-[minmax(0,1fr)_22rem]">
            <Skeleton className="h-[40rem] rounded-2xl" />
            <Skeleton className="h-96 rounded-2xl" />
          </div>
        </div>
      }
    >
      <Detail params={params} />
    </Suspense>
  );
}
