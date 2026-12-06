import { AwardIcon, ChevronRightIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { learnerOptions, requireLearner } from '@/components/learner/access';
import { zonedFormatter } from '@/components/learner/format-server';
import { ListSkeleton, LoadError } from '@/components/learner/page-states';
import { CertificateStatusPill } from '@/components/learner/status-pill';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Link } from '@/i18n/navigation';
import { listStudentCertificates, type CertificateView } from '@/lib/api/progress';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.certificates');
  return { title: t('metaTitle') };
}

async function Certificates() {
  const viewer = await requireLearner();
  const t = await getTranslations('learner.certificates');
  const z = await zonedFormatter(viewer.me.timezone);
  const header = <PageHeader eyebrow={t('eyebrow')} title={t('title')} />;
  const options = await learnerOptions(viewer);

  let certificates: CertificateView[];
  try {
    const pages = await Promise.all(
      options.map((option) => listStudentCertificates(option.id, { limit: 50 })),
    );
    certificates = pages
      .flatMap((page) => page.items)
      .filter((c) => c.status === 'ISSUED' || c.status === 'REVOKED')
      .sort((a, b) => (b.issuedAt ?? b.createdAt).localeCompare(a.issuedAt ?? a.createdAt));
  } catch {
    return (
      <>
        {header}
        <LoadError />
      </>
    );
  }

  if (certificates.length === 0) {
    return (
      <>
        {header}
        <Notice
          title={t('emptyTitle')}
          actions={
            <ButtonLink href="/app/progress" variant="outline">
              {t('seeProgress')}
            </ButtonLink>
          }
        >
          <p>{t('emptyBody')}</p>
        </Notice>
      </>
    );
  }

  return (
    <>
      {header}
      <ul className="grid gap-md sm:grid-cols-2 xl:grid-cols-3">
        {certificates.map((certificate) => (
          <li key={certificate.id}>
            <Link
              href={`/app/certificates/${certificate.id}`}
              className="group flex h-full flex-col gap-sm rounded-xl border border-rule bg-paper-raised p-md transition-colors duration-[250ms] hover:border-gold/60 motion-reduce:transition-none"
            >
              <span className="flex items-start justify-between gap-sm">
                <span className="grid size-11 place-items-center rounded-lg bg-gold-tint text-gold-ink">
                  <AwardIcon aria-hidden="true" className="size-5" />
                </span>
                <CertificateStatusPill status={certificate.status} />
              </span>
              <span className="text-body font-medium text-ink-1" dir="auto">
                {certificate.title}
              </span>
              <span className="text-body-sm text-ink-3">{t(`kind.${certificate.kind}`)}</span>
              <span className="mt-auto flex items-center justify-between gap-sm text-body-sm text-ink-2">
                <span dir="auto">
                  {certificate.studentName}
                  {certificate.issuedAt && ` · ${z.date(certificate.issuedAt)}`}
                </span>
                <ChevronRightIcon
                  aria-hidden="true"
                  className="size-4 text-ink-4 transition-transform duration-[250ms] group-hover:translate-x-0.5 motion-reduce:transition-none rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
                />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function CertificatesPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Certificates />
    </Suspense>
  );
}
