import type { Metadata } from 'next';
import { ArrowLeftIcon } from 'lucide-react';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { notFound, unstable_rethrow } from 'next/navigation';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { TeacherStatusBadge } from '@/components/admin/status-badge';
import { ChangeFileLink } from '@/components/admin/ustads/change-file-link';
import { DecisionButtons } from '@/components/admin/ustads/decision-buttons';
import { Fact, Panel } from '@/components/admin/ustads/panel';
import { ProposalStatusBadge } from '@/components/admin/ustads/proposal-status';
import { isTeachingLanguage } from '@/components/ustad/language-list';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { getChangeRequest } from '@/lib/api/admin-ustads';
import { isNotFound } from '@/lib/api/errors';
import type { AdminChangeRequest } from '@/lib/api/ustad-lifecycle-shared';
import { formatBytes } from '@/lib/format';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';

type Params = Promise<{ id: string }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('lifecycle.changes');
  return { title: t('detailTitle') };
}

async function load(id: string): Promise<AdminChangeRequest> {
  try {
    return await getChangeRequest(id);
  } catch (error) {
    unstable_rethrow(error);
    if (isNotFound(error)) notFound();
    throw error;
  }
}

/** One change request: what changes, the files behind it, and the decision. */
async function Detail({ params }: { params: Params }) {
  const viewer = await requireArea('admin');
  const t = await getTranslations('lifecycle.changes');
  if (!viewer.can('teachers.approve')) return <Forbidden title={t('detailTitle')} />;
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const request = await load(id);
  const tKind = await getTranslations('lifecycle.changeKind');
  const tDoc = await getTranslations('lifecycle.identityDocument');
  const tEnums = await getTranslations('enums');
  const tLanguage = await getTranslations('languages');
  const tScan = await getTranslations('lifecycle.fileStatus');
  const format = await getFormatter();
  const locale = await getLocale();
  const timeZone = viewer.me.timezone;
  const date = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeStyle: 'short', timeZone });
  const list = (values: string[] | undefined) =>
    values && values.length > 0 ? values.join(', ') : '—';
  const languages = (codes: string[] | undefined) =>
    list(codes?.map((code) => (isTeachingLanguage(code) ? tLanguage(code) : code)));
  const { teacher, payload } = request;
  const details = payload.details;
  const pending = request.status === 'PENDING';
  const unscanned = request.files.some((file) => file.status !== 'CLEAN');

  /** Rows of "now" against "requested" for profile details. */
  const detailRows: { label: string; now: string; next: string }[] = details
    ? [
        details.displayName !== undefined && {
          label: t('field.displayName'),
          now: teacher.displayName,
          next: details.displayName,
        },
        details.languages !== undefined && {
          label: t('field.languages'),
          now: languages(teacher.languages),
          next: languages(details.languages),
        },
        details.specializations !== undefined && {
          label: t('field.specializations'),
          now: list(teacher.specializations.map((s) => tEnums(`specialization.${s}`))),
          next: list(details.specializations.map((s) => tEnums(`specialization.${s}`))),
        },
        details.ageGroups !== undefined && {
          label: t('field.ageGroups'),
          now: list(teacher.ageGroups.map((a) => tEnums(`ageGroup.${a}`))),
          next: list(details.ageGroups.map((a) => tEnums(`ageGroup.${a}`))),
        },
        details.yearsExperience !== undefined && {
          label: t('field.yearsExperience'),
          now: String(teacher.yearsExperience),
          next: String(details.yearsExperience),
        },
      ].filter((row): row is { label: string; now: string; next: string } => Boolean(row))
    : [];

  const documentType = (fileId: string) =>
    payload.documents?.find((document) => document.fileId === fileId)?.type;

  return (
    <>
      <Link
        href="/admin/ustads/changes"
        className="mb-sm inline-flex min-h-11 items-center gap-xs text-body-sm text-ink-3 hover:text-ink-1"
      >
        <ArrowLeftIcon aria-hidden="true" className="size-4 rtl:rotate-180" />
        {t('back')}
      </Link>
      <header className="mb-lg flex flex-wrap items-end justify-between gap-md">
        <div className="space-y-xs">
          <p className="label-caps text-gold-ink">{tKind(request.kind)}</p>
          <h1 className="headline text-h2" dir="auto">
            {teacher.displayName}
          </h1>
          <div className="flex flex-wrap items-center gap-sm text-body-sm text-ink-3">
            <ProposalStatusBadge status={request.status} />
            <TeacherStatusBadge status={teacher.status} />
            <span>{t('submittedOn', { date: date(request.createdAt) })}</span>
            <Link
              href={`/admin/ustads/${request.teacherId}`}
              className="text-green underline-offset-4 hover:underline"
            >
              {t('openUstad')}
            </Link>
          </div>
        </div>
        {pending && <DecisionButtons kind="change" id={request.id} name={teacher.displayName} />}
      </header>

      <div className="grid gap-md lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-md">
          <Panel id="requested" title={t('requested')}>
            {detailRows.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[32rem] text-body-sm">
                  <caption className="sr-only">{t('requested')}</caption>
                  <thead className="text-ink-3">
                    <tr className="border-b border-rule">
                      <th scope="col" className="py-xs text-start font-medium">
                        {t('field.label')}
                      </th>
                      <th scope="col" className="py-xs text-start font-medium">
                        {t('currentValue')}
                      </th>
                      <th scope="col" className="py-xs text-start font-medium">
                        {t('requestedValue')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {detailRows.map((row) => (
                      <tr key={row.label} className="align-top">
                        <th scope="row" className="py-xs pe-sm text-start font-normal text-ink-3">
                          {row.label}
                        </th>
                        <td dir="auto" className="py-xs pe-sm text-ink-2">
                          {row.now}
                        </td>
                        <td dir="auto" className="py-xs font-medium text-green-strong">
                          {row.next}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {payload.qualification && (
              <dl className="grid gap-md sm:grid-cols-2">
                <Fact label={t('qualification.type')}>
                  {tEnums(`qualificationType.${payload.qualification.type}`)}
                </Fact>
                <Fact label={t('qualification.title')}>{payload.qualification.title}</Fact>
                <Fact label={t('qualification.institution')}>
                  {payload.qualification.institution ?? '—'}
                </Fact>
                <Fact label={t('qualification.year')}>{payload.qualification.year ?? '—'}</Fact>
              </dl>
            )}
            {(request.kind === 'PHOTO' || request.kind === 'INTRO_VIDEO') && (
              <p className="text-body-sm text-ink-2">
                {request.kind === 'PHOTO'
                  ? teacher.hasPhoto
                    ? t('replacesPhoto')
                    : t('firstPhoto')
                  : teacher.hasIntroVideo
                    ? t('replacesVideo')
                    : t('firstVideo')}
              </p>
            )}
            {request.kind === 'IDENTITY_DOCUMENTS' && (
              <p className="text-body-sm text-ink-2">{t('identityHint')}</p>
            )}
            {request.note && (
              <p dir="auto" className="rounded-xl bg-paper-sunken/60 p-sm text-body-sm text-ink-2">
                <span className="text-ink-3">{t('ustadNote')} </span>
                {request.note}
              </p>
            )}
          </Panel>

          {request.files.length > 0 && (
            <Panel id="files" title={t('files')}>
              <ul className="space-y-xs">
                {request.files.map((file) => {
                  const docType = documentType(file.id);
                  return (
                    <li
                      key={file.id}
                      className="flex flex-wrap items-center justify-between gap-sm rounded-xl border border-rule bg-paper px-sm py-xs"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-body-sm text-ink-1" dir="auto">
                          {docType ? tDoc(docType) : (file.originalName ?? t('file'))}
                        </span>
                        <span className="block text-body-sm text-ink-3">
                          {formatBytes(file.sizeBytes, locale)}
                          {' · '}
                          <span className={cn(file.status === 'INFECTED' && 'text-danger')}>
                            {tScan(file.status)}
                          </span>
                        </span>
                      </span>
                      {file.status === 'CLEAN' && (
                        <ChangeFileLink requestId={request.id} fileId={file.id} label={t('view')} />
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="text-body-sm text-ink-3">{t('filesAudited')}</p>
            </Panel>
          )}
        </div>

        <aside className="space-y-md">
          <Panel id="decision" title={t('decision')}>
            {pending ? (
              <p className="text-body-sm text-ink-2">
                {unscanned ? t('waitingForScan') : t('pendingHint')}
              </p>
            ) : (
              <dl className="space-y-sm">
                <Fact label={t('decidedAt')}>
                  {request.decidedAt ? date(request.decidedAt) : '—'}
                </Fact>
                {request.decisionNote && (
                  <Fact label={t('decisionNote')}>{request.decisionNote}</Fact>
                )}
              </dl>
            )}
          </Panel>
        </aside>
      </div>
    </>
  );
}

export default function ChangeRequestPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <Detail params={params} />
    </Suspense>
  );
}
