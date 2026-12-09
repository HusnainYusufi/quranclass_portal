import { useFormatter, useTranslations } from 'next-intl';
import { Girih } from '@/components/ornament/girih';
import type { CertificateKind } from '@/lib/api/progress';
import { cn } from '@/lib/utils';

interface CertificateCardProps {
  title: string;
  kind: CertificateKind;
  studentName: string;
  teacherName: string | null;
  number: string;
  issuedAt: string | null;
  revoked: boolean;
  verifyLabel?: string;
  /** The academic authority who approved it (PRD §15). */
  approvedByName?: string | null;
  /** SVG data URI of the verification QR code. */
  qrSrc?: string | null;
  qrLabel?: string;
}

/**
 * The certificate itself: a framed, printable sheet. Names and titles are
 * shown as recorded; nothing here quotes the Quran.
 */
export function CertificateCard({
  title,
  kind,
  studentName,
  teacherName,
  number,
  issuedAt,
  revoked,
  verifyLabel,
  approvedByName,
  qrSrc,
  qrLabel,
}: CertificateCardProps) {
  const t = useTranslations('learner.certificates');
  const tLms = useTranslations('lms.certificate');
  const format = useFormatter();
  return (
    <article
      className={cn(
        'relative overflow-hidden rounded-xl border-2 border-gold/60 bg-paper-raised p-2 print:border-gold print:shadow-none',
        revoked && 'opacity-70',
      )}
    >
      <div className="relative rounded-lg border border-gold/40 px-md py-xl text-center sm:px-xl">
        <Girih className="pointer-events-none absolute inset-0 size-full [mask-image:radial-gradient(circle_at_center,transparent_35%,black_90%)] text-gold opacity-[0.07]" />
        <p className="label-caps text-gold-ink">{t('sheetEyebrow')}</p>
        <h2 className="mx-auto mt-sm max-w-xl headline text-h2 text-ink-1" dir="auto">
          {title}
        </h2>
        <p className="mt-md text-body text-ink-3">{t('awardedTo')}</p>
        <p className="mt-xs text-h3 font-medium text-ink-1" dir="auto">
          {studentName}
        </p>
        <p className="mt-sm text-body-sm text-ink-2">{t(`kind.${kind}`)}</p>
        <dl className="mx-auto mt-xl grid max-w-lg gap-md text-body-sm sm:grid-cols-3">
          <div>
            <dt className="text-ink-3">{t('ustad')}</dt>
            <dd className="text-ink-1" dir="auto">
              {teacherName ?? '–'}
            </dd>
          </div>
          <div>
            <dt className="text-ink-3">{t('issued')}</dt>
            <dd className="text-ink-1">
              {issuedAt ? format.dateTime(new Date(issuedAt), { dateStyle: 'long' }) : '–'}
            </dd>
          </div>
          <div>
            <dt className="text-ink-3">{t('number')}</dt>
            <dd className="tabular text-ink-1" dir="ltr">
              {number}
            </dd>
          </div>
        </dl>
        {approvedByName && (
          <p className="mt-lg text-body-sm text-ink-2">
            {tLms('approvedBy')}{' '}
            <span className="font-medium text-ink-1" dir="auto">
              {approvedByName}
            </span>
          </p>
        )}
        {qrSrc && (
          // A generated data URI: next/image adds nothing here.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrSrc}
            alt={qrLabel ?? ''}
            width={112}
            height={112}
            className="mx-auto mt-lg size-28 rounded-sm bg-[#fff] p-1"
          />
        )}
        {verifyLabel && (
          <p className="mt-sm text-body-sm break-all text-ink-3" dir="ltr">
            {verifyLabel}
          </p>
        )}
        {revoked && (
          <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 -rotate-6 text-h1 font-medium text-danger/60 uppercase">
            {t('revokedStamp')}
          </p>
        )}
      </div>
    </article>
  );
}
