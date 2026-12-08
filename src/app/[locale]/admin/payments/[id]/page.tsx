import type { Metadata } from 'next';
import { AlarmClockIcon, CopyIcon, TriangleAlertIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { Block, Facts } from '@/components/admin-ops/facts';
import { Money } from '@/components/admin-ops/money';
import { isUuid } from '@/components/admin-ops/page-utils';
import { RejectPaymentDialog, VerifyPaymentDialog } from '@/components/admin-ops/payment-actions';
import { ProofViewer } from '@/components/admin-ops/proof-viewer';
import {
  BackLink,
  DetailHeader,
  DetailSkeleton,
  NotFoundNotice,
} from '@/components/admin-ops/states';
import { InvoiceStatusPill, PaymentStatusPill } from '@/components/admin-ops/status';
import { Link } from '@/i18n/navigation';
import { listAdminPaymentAccounts } from '@/lib/api/admin-catalog';
import { getAdminPayment, type AdminPaymentDetail } from '@/lib/api/admin-finance';
import { isNotFound } from '@/lib/api/errors';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ id: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('payments') };
}

async function load(id: string): Promise<AdminPaymentDetail | null> {
  if (!isUuid(id)) return null;
  try {
    return await getAdminPayment(id);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

/**
 * One payment proof next to what the payer claimed and what the invoice asks
 * for. Finance verifies only after checking the statement (PRD §9, §27).
 */
async function Detail({ params }: { params: Params }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('payments.verify')) return <Forbidden title={tAdmin('payments')} />;
  const t = await getTranslations('adminOps.payments');
  const tFinance = await getTranslations('finance.payments');
  const tMethod = await getTranslations('adminOps.method');
  const format = await getFormatter();
  const { id } = await params;
  const payment = await load(id);
  if (!payment) return <NotFoundNotice backHref="/admin/payments" backLabel={t('backToQueue')} />;

  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: viewer.me.timezone,
    });
  const due = payment.invoice.amountDueMinor;
  const mismatch = payment.amountMinor !== due;
  const pending = payment.status === 'PENDING_VERIFICATION';
  const accounts = pending
    ? (await listAdminPaymentAccounts().catch(() => []))
        .filter((account) => account.active || account.id === payment.paymentAccountId)
        .map((account) => ({ id: account.id, title: account.title }))
    : [];
  const warning = payment.bookingWarning;

  return (
    <>
      <BackLink href="/admin/payments">{t('backToQueue')}</BackLink>
      <DetailHeader
        eyebrow={tAdmin('payments')}
        title={t('detailTitle', { ref: payment.transactionRef })}
        meta={
          <>
            <PaymentStatusPill status={payment.status} />
            <span>{tMethod(payment.method)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular">{when(payment.createdAt)}</span>
          </>
        }
        actions={
          pending ? (
            <>
              <RejectPaymentDialog paymentId={payment.id} />
              <VerifyPaymentDialog
                paymentId={payment.id}
                expectedMinor={due}
                accounts={accounts}
                defaultAccountId={payment.paymentAccountId}
              />
            </>
          ) : undefined
        }
      />

      {pending && warning && (
        <div
          role="alert"
          className="mb-md flex gap-sm rounded-2xl border border-danger/40 bg-danger/5 p-md"
        >
          <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-danger" />
          <div className="space-y-xs">
            <p className="font-medium text-ink-1">{tFinance(`warning.${warning.code}.title`)}</p>
            <p className="text-body-sm text-ink-2">
              {warning.code === 'first-class-passed' && warning.firstClassAt
                ? tFinance('warning.first-class-passed.body', { date: when(warning.firstClassAt) })
                : tFinance('warning.booking-released.body')}
            </p>
            <Link
              href={`/admin/bookings/${warning.bookingId}`}
              className="inline-flex min-h-11 items-center text-body-sm font-medium text-green underline-offset-4 hover:underline"
            >
              {tFinance('warning.openBooking')}
            </Link>
          </div>
        </div>
      )}
      {pending && payment.escalatedAt && (
        <p className="mb-md flex items-center gap-xs text-body-sm text-ink-2">
          <AlarmClockIcon aria-hidden="true" className="size-4 shrink-0 text-warn" />
          {tFinance('escalated', { date: when(payment.escalatedAt) })}
        </p>
      )}

      {payment.duplicateProofOf.length > 0 && (
        <div
          role="alert"
          className="mb-md flex gap-sm rounded-2xl border border-danger/40 bg-danger/5 p-md"
        >
          <CopyIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-danger" />
          <div className="space-y-xs">
            <p className="font-medium text-ink-1">{t('duplicateTitle')}</p>
            <p className="text-body-sm text-ink-2">
              {t('duplicateBody', { count: payment.duplicateProofOf.length })}
            </p>
            <ul className="flex flex-wrap gap-sm">
              {payment.duplicateProofOf.map((other, index) => (
                <li key={other}>
                  <Link
                    href={`/admin/payments/${other}`}
                    className="inline-flex min-h-11 items-center text-body-sm font-medium text-green underline-offset-4 hover:underline"
                  >
                    {t('duplicateLink', { n: index + 1 })}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="grid gap-md lg:grid-cols-[1.35fr_1fr]">
        <Block title={t('proofTitle')}>
          {payment.proofUrl ? (
            <ProofViewer url={payment.proofUrl} />
          ) : (
            <p className="rounded-xl bg-paper-sunken p-lg text-body-sm text-ink-3">
              {t('proofScanning')}
            </p>
          )}
        </Block>

        <div className="space-y-md">
          <Block title={t('claimTitle')} tone={mismatch ? 'warn' : 'plain'}>
            <div className="grid grid-cols-2 gap-md">
              <div>
                <p className="text-body-sm text-ink-3">{t('claimed')}</p>
                <p className="mt-1 headline text-h3">
                  <Money minor={payment.amountMinor} currency={payment.currency} />
                </p>
              </div>
              <div>
                <p className="text-body-sm text-ink-3">{t('invoiceTotal')}</p>
                <p className="mt-1 headline text-h3">
                  <Money minor={due} currency={payment.invoice.currency} />
                </p>
                {due !== payment.invoice.totalMinor && (
                  <p className="text-label text-ink-3">
                    {tFinance('creditUsed', {
                      amount: format.number((payment.invoice.totalMinor - due) / 100, {
                        style: 'currency',
                        currency: payment.invoice.currency,
                      }),
                    })}
                  </p>
                )}
              </div>
            </div>
            {mismatch && (
              <p className="mt-md flex items-start gap-xs text-body-sm text-ink-1">
                <TriangleAlertIcon
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-warn"
                />
                {t('mismatchNote')}
              </p>
            )}
            <Facts
              className="mt-md border-t border-rule pt-md"
              items={[
                {
                  label: t('transactionRef'),
                  value: (
                    <span className="font-mono" dir="ltr">
                      {payment.transactionRef}
                    </span>
                  ),
                },
                { label: t('method'), value: tMethod(payment.method) },
                {
                  label: tFinance('sentTo'),
                  value: <span dir="auto">{payment.paymentAccount?.title}</span>,
                  hidden: !payment.paymentAccount,
                },
                {
                  label: t('paidAt'),
                  value: <span className="tabular">{when(payment.paidAt)}</span>,
                },
                {
                  label: t('payerNote'),
                  value: <span dir="auto">{payment.payerNote}</span>,
                  hidden: !payment.payerNote,
                },
              ]}
            />
          </Block>

          {payment.status === 'APPROVED' && (
            <Block title={t('verifiedTitle')}>
              <p className="text-body-sm text-ink-2">
                {t('verifiedBody', {
                  amount: format.number((payment.receivedAmountMinor ?? 0) / 100, {
                    style: 'currency',
                    currency: payment.currency,
                  }),
                  ref: payment.statementRef ?? '—',
                })}
              </p>
              {payment.verifiedAt && (
                <p className="mt-xs tabular text-body-sm text-ink-3">{when(payment.verifiedAt)}</p>
              )}
            </Block>
          )}
          {payment.status === 'REJECTED' && (
            <Block title={t('rejectedTitle')} tone="bad">
              <p className="text-body-sm text-ink-1" dir="auto">
                {payment.rejectionReason}
              </p>
            </Block>
          )}

          <Block title={t('contactTitle')}>
            <Facts
              items={[
                { label: t('payer'), value: <span dir="auto">{payment.payer.fullName}</span> },
                {
                  label: t('email'),
                  value: <span dir="ltr">{payment.payer.email}</span>,
                  hidden: !payment.payer.email,
                },
                {
                  label: t('phone'),
                  value: <span dir="ltr">{payment.payer.phone}</span>,
                  hidden: !payment.payer.phone,
                },
                {
                  label: t('email'),
                  value: <span className="text-ink-3">{t('noContact')}</span>,
                  hidden: Boolean(payment.payer.email || payment.payer.phone),
                },
                {
                  label: t('invoice'),
                  value: (
                    <Link
                      href={`/admin/payments/invoices/${payment.invoice.id}`}
                      className="font-medium text-green underline-offset-4 hover:underline"
                      dir="ltr"
                    >
                      {payment.invoice.number}
                    </Link>
                  ),
                },
                {
                  label: t('invoiceStatus'),
                  value: <InvoiceStatusPill status={payment.invoice.status} />,
                },
              ]}
            />
          </Block>
        </div>
      </div>
    </>
  );
}

export default function PaymentDetailPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Detail params={params} />
    </Suspense>
  );
}
