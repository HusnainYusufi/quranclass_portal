import { BadgeCheckIcon, CircleAlertIcon, CircleXIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { CertificateCard } from '@/components/learner/certificate-card';
import { Skeleton } from '@/components/ui/skeleton';
import { isNotFound } from '@/lib/api/errors';
import { verifyCertificate, type CertificateVerification } from '@/lib/api/progress';
import { VerifyForm } from '../verify-form';

type Params = Promise<{ code: string }>;
/** Ten base32 characters (backend certificate codes), stored in capitals. */
const CODE = /^[A-Z2-7]{10}$/;

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.verification');
  return { title: t('metaTitle'), robots: { index: false } };
}

async function Result({ params }: { params: Params }) {
  const { code: raw } = await params;
  const code = safeDecode(raw).trim().toUpperCase();
  const t = await getTranslations('learner.verification');
  const format = await getFormatter();

  let result: CertificateVerification | null = null;
  let failed = false;
  if (CODE.test(code)) {
    try {
      result = await verifyCertificate(code);
    } catch (error) {
      failed = !isNotFound(error);
    }
  }

  if (failed) {
    return (
      <div className="flex gap-sm rounded-xl border border-rule bg-paper-raised p-md">
        <CircleAlertIcon aria-hidden="true" className="mt-1 size-5 shrink-0 text-gold-ink" />
        <div>
          <h2 className="text-body font-medium text-ink-1">{t('errorTitle')}</h2>
          <p className="text-body-sm text-ink-2">{t('errorBody')}</p>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="space-y-lg">
        <div className="flex gap-sm rounded-xl border border-danger/40 bg-danger/8 p-md">
          <CircleXIcon aria-hidden="true" className="mt-1 size-5 shrink-0 text-danger" />
          <div>
            <h2 className="text-body font-medium text-ink-1">{t('notFoundTitle')}</h2>
            <p className="text-body-sm text-ink-2">
              {t('notFoundBody')}{' '}
              <span dir="ltr" className="tabular font-medium">
                {code.slice(0, 32)}
              </span>
            </p>
          </div>
        </div>
        <VerifyForm defaultCode={code.slice(0, 32)} />
      </div>
    );
  }

  const revoked = result.status === 'REVOKED';
  return (
    <div className="space-y-lg">
      <div
        className={
          revoked
            ? 'flex gap-sm rounded-xl border border-danger/40 bg-danger/8 p-md'
            : 'flex gap-sm rounded-xl border border-green/40 bg-green-tint p-md'
        }
      >
        {revoked ? (
          <CircleXIcon aria-hidden="true" className="mt-1 size-5 shrink-0 text-danger" />
        ) : (
          <BadgeCheckIcon aria-hidden="true" className="mt-1 size-5 shrink-0 text-green" />
        )}
        <div>
          <h2 className="text-body font-medium text-ink-1">
            {revoked ? t('revokedTitle') : t('validTitle')}
          </h2>
          <p className="text-body-sm text-ink-2">
            {revoked
              ? t('revokedBody', {
                  date: result.revokedAt
                    ? format.dateTime(new Date(result.revokedAt), { dateStyle: 'long' })
                    : '–',
                })
              : t('validBody')}
          </p>
        </div>
      </div>
      <CertificateCard
        title={result.title}
        kind={result.kind}
        studentName={result.studentName}
        teacherName={result.teacherName}
        number={result.number}
        issuedAt={result.issuedAt}
        revoked={revoked}
        approvedByName={result.approvedByName ?? null}
      />
      <p className="text-body-sm text-ink-3">{t('privacy')}</p>
    </div>
  );
}

export default async function VerifyCodePage({ params }: { params: Params }) {
  const t = await getTranslations('learner.verification');
  return (
    <div className="page-container max-w-4xl py-2xl">
      <p className="label-caps text-gold-ink">{t('eyebrow')}</p>
      <h1 className="mt-xs headline text-h2">{t('resultTitle')}</h1>
      <div className="mt-lg">
        <Suspense fallback={<Skeleton className="block h-96 rounded-xl" />}>
          <Result params={params} />
        </Suspense>
      </div>
    </div>
  );
}
