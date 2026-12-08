import { ShieldCheckIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { requireLearner } from '@/components/learner/access';
import { CertificateCard } from '@/components/learner/certificate-card';
import { qrDataUri } from '@/components/lms/qr';
import { CopyButton } from '@/components/learner/copy-button';
import { zonedFormatter } from '@/components/learner/format-server';
import { DetailSkeleton, LoadError } from '@/components/learner/page-states';
import { PrintButton } from '@/components/learner/print-button';
import { ButtonLink } from '@/components/ui/button-link';
import { isNotFound } from '@/lib/api/errors';
import { getCertificate, type CertificateView } from '@/lib/api/progress';

type Params = Promise<{ id: string }>;
const UUID = /^[0-9a-f-]{36}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.certificates');
  return { title: t('metaTitleOne') };
}

async function CertificateDetail({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireLearner();
  const t = await getTranslations('learner.certificates');
  const z = await zonedFormatter(viewer.me.timezone);

  let certificate: CertificateView;
  try {
    certificate = await getCertificate(id);
  } catch (error) {
    if (isNotFound(error)) notFound();
    return <LoadError as="h1" />;
  }
  const visible = certificate.status === 'ISSUED' || certificate.status === 'REVOKED';
  if (!visible) notFound();
  const revoked = certificate.status === 'REVOKED';
  const qrSrc = revoked ? null : await qrDataUri(certificate.verifyUrl);
  const tLms = await getTranslations('lms.certificate');

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          eyebrow={t('eyebrow')}
          title={certificate.title}
          actions={
            <div className="flex flex-wrap gap-xs">
              {!revoked && <PrintButton />}
              <ButtonLink href="/app/certificates" variant="ghost">
                {t('back')}
              </ButtonLink>
            </div>
          }
        />
      </div>
      <div className="space-y-md">
        {revoked && (
          <div className="rounded-xl border border-danger/40 bg-danger/8 p-md print:hidden">
            <p className="text-body font-medium text-ink-1">{t('revokedTitle')}</p>
            <p className="text-body-sm text-ink-2" dir="auto">
              {certificate.revokedAt && t('revokedOn', { date: z.date(certificate.revokedAt) })}{' '}
              {certificate.revokeReason}
            </p>
          </div>
        )}
        <CertificateCard
          title={certificate.title}
          kind={certificate.kind}
          studentName={certificate.studentName}
          teacherName={certificate.teacherName}
          number={certificate.number}
          issuedAt={certificate.issuedAt}
          revoked={revoked}
          verifyLabel={t('verifyAt', { url: certificate.verifyUrl })}
          approvedByName={certificate.approvedByName ?? null}
          qrSrc={qrSrc}
          qrLabel={tLms('qrLabel')}
        />
        <section className="flex flex-wrap items-center justify-between gap-sm rounded-xl border border-rule bg-paper-raised p-md print:hidden">
          <p className="flex min-w-0 gap-xs text-body-sm text-ink-2">
            <ShieldCheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-green" />
            <span>
              {t('verifyBody')}{' '}
              <span dir="ltr" className="tabular font-medium text-ink-1">
                {certificate.verificationCode}
              </span>
            </span>
          </p>
          <div className="flex items-center gap-xs">
            <CopyButton value={certificate.verifyUrl} label={t('verifyLink')} />
            <ButtonLink href={`/verify/${certificate.verificationCode}`} variant="link" size="sm">
              {t('openVerify')}
            </ButtonLink>
          </div>
        </section>
      </div>
    </>
  );
}

export default function CertificatePage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <CertificateDetail params={params} />
    </Suspense>
  );
}
