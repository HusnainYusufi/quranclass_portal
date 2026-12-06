import type { Metadata } from 'next';
import { AwardIcon, ExternalLinkIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { CertificateActions } from '@/components/admin-trust/certificate-actions';
import { TrustIntl } from '@/components/admin-trust/intl';
import {
  FilterChips,
  Pager,
  compact,
  one,
  uuidParam,
  type Chip,
  type SearchParams,
} from '@/components/admin-trust/listing';
import { CertificateStatusPill } from '@/components/admin-trust/status';
import { PageHeader } from '@/components/app/page-header';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import {
  CERTIFICATE_STATUSES,
  listAdminCertificates,
  type CertificateStatus,
} from '@/lib/api/admin-learning';
import { requireArea } from '@/lib/auth/viewer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('certificates') };
}

type View = CertificateStatus | 'all';
const VIEWS: View[] = [...CERTIFICATE_STATUSES, 'all'];

/** Certificate approvals (PRD §15): an Ustad requests, a second person approves and the record is issued. */
async function Certificates({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('certificates.approve')) return <Forbidden title={tAdmin('certificates')} />;
  const t = await getTranslations('adminTrust.certificates');
  const tCommon = await getTranslations('adminTrust.common');
  const tStatus = await getTranslations('adminTrust.enums.certificateStatus');
  const tKind = await getTranslations('adminTrust.enums.certificateKind');
  const format = await getFormatter();

  const params = await searchParams;
  const view = VIEWS.find((value) => value === one(params.view)) ?? 'PENDING_APPROVAL';
  const studentId = uuidParam(params.studentId);
  const cursor = uuidParam(params.cursor);
  const page = await listAdminCertificates({
    status: view === 'all' ? undefined : view,
    studentId,
    cursor,
    limit: 25,
  });
  const base = '/admin/certificates';
  const keep = compact({ view, studentId });
  const when = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeZone: viewer.me.timezone });

  const chips: Chip[] = VIEWS.map((value) => ({
    key: value,
    label: value === 'all' ? tCommon('any') : tStatus(value),
    href: { pathname: base, query: compact({ studentId, view: value }) },
    current: value === view,
  }));

  return (
    <TrustIntl sections={['certificates']}>
      <PageHeader eyebrow={tAdmin('eyebrow')} title={tAdmin('certificates')} />
      <FilterChips label={t('views')} chips={chips} />
      {studentId && (
        <p className="mb-md text-body-sm text-ink-2">
          {t('scoped')}{' '}
          <Link
            href={{ pathname: base, query: { view } }}
            className="text-green underline-offset-4 hover:underline"
          >
            {t('clearScope')}
          </Link>
        </p>
      )}
      {page.items.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t(view === 'PENDING_APPROVAL' ? 'emptyPending' : 'emptyBody')}</p>
        </Notice>
      ) : (
        <ul className="grid gap-md xl:grid-cols-2">
          {page.items.map((certificate) => {
            const { rejectionReason, ...rest } = certificate.details ?? {};
            const details = Object.entries(rest).filter(
              ([, value]) => typeof value === 'string' || typeof value === 'number',
            );
            const reason =
              certificate.revokeReason ??
              (typeof rejectionReason === 'string' ? rejectionReason : null);
            return (
              <li
                key={certificate.id}
                className="flex flex-col gap-sm rounded-2xl border border-rule bg-paper-raised p-md"
              >
                <div className="flex items-start justify-between gap-sm">
                  <div className="flex min-w-0 gap-sm">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gold/15 text-gold-ink">
                      <AwardIcon aria-hidden="true" className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <h2 dir="auto" className="font-medium text-ink-1">
                        {certificate.title}
                      </h2>
                      <p className="text-body-sm text-ink-3">
                        {tKind(certificate.kind)} ·{' '}
                        <span dir="ltr" className="font-mono text-[0.8125rem]">
                          {certificate.number}
                        </span>
                      </p>
                    </div>
                  </div>
                  <CertificateStatusPill status={certificate.status} />
                </div>
                <dl className="grid grid-cols-2 gap-x-md gap-y-1 text-body-sm">
                  <div>
                    <dt className="text-ink-3">{t('learner')}</dt>
                    <dd dir="auto" className="text-ink-1">
                      <Link
                        href={{
                          pathname: base,
                          query: { view: 'all', studentId: certificate.studentId },
                        }}
                        className="underline-offset-4 hover:underline"
                      >
                        {certificate.studentName}
                      </Link>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-3">{t('ustad')}</dt>
                    <dd dir="auto" className="text-ink-1">
                      {certificate.teacherName ?? '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-3">{t('requested')}</dt>
                    <dd className="text-ink-2">{when(certificate.createdAt)}</dd>
                  </div>
                  {certificate.issuedAt && (
                    <div>
                      <dt className="text-ink-3">{t('issued')}</dt>
                      <dd className="text-ink-2">{when(certificate.issuedAt)}</dd>
                    </div>
                  )}
                  {certificate.revokedAt && (
                    <div>
                      <dt className="text-ink-3">{t('revokedOn')}</dt>
                      <dd className="text-ink-2">{when(certificate.revokedAt)}</dd>
                    </div>
                  )}
                  {details.map(([key, value]) => (
                    <div key={key}>
                      <dt dir="auto" className="text-ink-3">
                        {key}
                      </dt>
                      <dd dir="auto" className="text-ink-2">
                        {String(value)}
                      </dd>
                    </div>
                  ))}
                </dl>
                {reason && (
                  <p className="rounded-lg border border-dashed border-danger/40 px-sm py-xs text-body-sm text-ink-2">
                    <span className="me-1 label-caps text-danger">{t('reasonLabel')}</span>
                    <span dir="auto">{reason}</span>
                  </p>
                )}
                <div className="mt-auto flex flex-wrap items-center justify-between gap-sm border-t border-rule pt-sm">
                  {certificate.status === 'ISSUED' ? (
                    <a
                      href={certificate.verifyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-1.5 text-body-sm text-green underline-offset-4 hover:underline"
                    >
                      <span>{t('verify')}</span>
                      <span dir="ltr" className="font-mono text-[0.8125rem]">
                        {certificate.verificationCode}
                      </span>
                      <ExternalLinkIcon aria-hidden="true" className="size-3.5 rtl:-scale-x-100" />
                      <span className="sr-only">{t('opensNewTab')}</span>
                    </a>
                  ) : (
                    <span />
                  )}
                  <CertificateActions
                    id={certificate.id}
                    status={certificate.status}
                    kind={certificate.kind}
                    label={certificate.title}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pager
        first={cursor ? { pathname: base, query: keep } : undefined}
        next={
          page.nextCursor
            ? { pathname: base, query: { ...keep, cursor: page.nextCursor } }
            : undefined
        }
        firstLabel={tCommon('first')}
        nextLabel={tCommon('next')}
      />
    </TrustIntl>
  );
}

export default function CertificatesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-md">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      }
    >
      <Certificates searchParams={searchParams} />
    </Suspense>
  );
}
