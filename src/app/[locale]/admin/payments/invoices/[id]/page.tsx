import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { Block, Facts } from '@/components/admin-ops/facts';
import { Money } from '@/components/admin-ops/money';
import { OpsTable } from '@/components/admin-ops/ops-table';
import { isUuid } from '@/components/admin-ops/page-utils';
import { RequestAdjustmentDialog } from '@/components/admin-ops/adjustment-actions';
import { OpenDisputeDialog } from '@/components/admin-ops/dispute-actions';
import { RefundInvoiceDialog } from '@/components/admin-ops/payment-actions';
import {
  BackLink,
  DetailHeader,
  DetailSkeleton,
  NotFoundNotice,
} from '@/components/admin-ops/states';
import { InvoiceStatusPill, PaymentStatusPill } from '@/components/admin-ops/status';
import { ButtonLink } from '@/components/ui/button-link';
import { getAdminInvoice, type InvoiceDetail } from '@/lib/api/admin-finance';
import { isNotFound } from '@/lib/api/errors';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ id: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('adminOps.nav');
  return { title: t('invoices') };
}

async function load(id: string): Promise<InvoiceDetail | null> {
  if (!isUuid(id)) return null;
  try {
    return await getAdminInvoice(id);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

/** Refunds outside a cancellation are possible only on money that was received. */
const REFUNDABLE = new Set(['PAID', 'PARTIALLY_REFUNDED', 'DISPUTED']);

async function Detail({ params }: { params: Params }) {
  const viewer = await requireArea('admin');
  const tNav = await getTranslations('adminOps.nav');
  if (!viewer.can('payments.verify')) return <Forbidden title={tNav('invoices')} />;
  const t = await getTranslations('adminOps.invoices');
  const tFinance = await getTranslations('finance.invoices');
  const tPay = await getTranslations('adminOps.payments');
  const tMethod = await getTranslations('adminOps.method');
  const tCommon = await getTranslations('adminOps.common');
  const format = await getFormatter();
  const { id } = await params;
  const invoice = await load(id);
  if (!invoice) {
    return <NotFoundNotice backHref="/admin/payments/invoices" backLabel={t('backToList')} />;
  }
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: viewer.me.timezone,
    });
  const refundable = invoice.totalMinor - invoice.refundedMinor - invoice.creditReturnedMinor;
  const canRefund =
    viewer.can('refunds.manage') && REFUNDABLE.has(invoice.status) && refundable > 0;
  const canDispute =
    viewer.can('refunds.manage') &&
    (invoice.status === 'PAID' || invoice.status === 'PARTIALLY_REFUNDED');

  return (
    <>
      <BackLink href="/admin/payments/invoices">{t('backToList')}</BackLink>
      <DetailHeader
        eyebrow={tNav('invoices')}
        title={t('detailTitle', { number: invoice.number })}
        meta={
          <>
            <InvoiceStatusPill status={invoice.status} />
            <span dir="auto">{invoice.description}</span>
          </>
        }
        actions={
          <>
            {invoice.bookingId && viewer.can('bookings.manage') && (
              <ButtonLink href={`/admin/bookings/${invoice.bookingId}`} variant="outline">
                {t('openBooking')}
              </ButtonLink>
            )}
            {canDispute && <OpenDisputeDialog invoiceId={invoice.id} />}
            {viewer.can('refunds.manage') && (
              <RequestAdjustmentDialog
                teachers={[]}
                preset={{
                  kind: 'PAYER_CREDIT',
                  payerId: invoice.payerId,
                  payerName: invoice.number,
                }}
              />
            )}
            {canRefund && (
              <RefundInvoiceDialog
                invoiceId={invoice.id}
                maxMinor={refundable}
                currency={invoice.currency}
              />
            )}
          </>
        }
      />

      <div className="grid gap-md lg:grid-cols-[1fr_1.4fr]">
        <Block title={t('summaryTitle')}>
          <dl className="space-y-sm text-body-sm">
            <div className="flex justify-between gap-md">
              <dt className="text-ink-3">{t('subtotal')}</dt>
              <dd>
                <Money minor={invoice.subtotalMinor} currency={invoice.currency} />
              </dd>
            </div>
            {invoice.discountMinor > 0 && (
              <div className="flex justify-between gap-md">
                <dt className="text-ink-3">
                  {invoice.couponCode ? t('coupon', { code: invoice.couponCode }) : t('discount')}
                </dt>
                <dd>
                  −<Money minor={invoice.discountMinor} currency={invoice.currency} />
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-md border-t border-rule pt-sm text-body font-medium">
              <dt>{t('total')}</dt>
              <dd>
                <Money minor={invoice.totalMinor} currency={invoice.currency} />
              </dd>
            </div>
            {invoice.refundedMinor > 0 && (
              <div className="flex justify-between gap-md text-danger">
                <dt>{t('refunded')}</dt>
                <dd>
                  −<Money minor={invoice.refundedMinor} currency={invoice.currency} />
                </dd>
              </div>
            )}
            {invoice.creditAppliedMinor > 0 && (
              <div className="flex justify-between gap-md">
                <dt className="text-ink-3">{tFinance('creditApplied')}</dt>
                <dd>
                  <Money minor={invoice.creditAppliedMinor} currency={invoice.currency} />
                </dd>
              </div>
            )}
            {invoice.creditReturnedMinor > 0 && (
              <div className="flex justify-between gap-md">
                <dt className="text-ink-3">{tFinance('creditReturned')}</dt>
                <dd>
                  <Money minor={invoice.creditReturnedMinor} currency={invoice.currency} />
                </dd>
              </div>
            )}
          </dl>
          <Facts
            className="mt-md border-t border-rule pt-md"
            items={[
              { label: t('dueAt'), value: <span className="tabular">{when(invoice.dueAt)}</span> },
              {
                label: t('paidAt'),
                value: (
                  <span className="tabular">{invoice.paidAt ? when(invoice.paidAt) : ''}</span>
                ),
                hidden: !invoice.paidAt,
              },
              {
                label: t('voidedAt'),
                value: (
                  <span className="tabular">{invoice.voidedAt ? when(invoice.voidedAt) : ''}</span>
                ),
                hidden: !invoice.voidedAt,
              },
              {
                label: tCommon('created'),
                value: <span className="tabular">{when(invoice.createdAt)}</span>,
              },
            ]}
          />
        </Block>

        <section aria-labelledby="invoice-payments" className="space-y-sm">
          <h2 id="invoice-payments" className="text-body font-medium text-ink-1">
            {t('paymentsTitle')}
          </h2>
          {invoice.payments.length === 0 ? (
            <p className="rounded-2xl border border-rule bg-paper-raised p-md text-body-sm text-ink-3">
              {t('noPayments')}
            </p>
          ) : (
            <OpsTable
              caption={t('paymentsTitle')}
              openLabel={tCommon('open')}
              rows={invoice.payments}
              rowKey={(p) => p.id}
              rowHref={(p) => `/admin/payments/${p.id}`}
              columns={[
                {
                  key: 'ref',
                  header: tPay('transactionRef'),
                  cell: (p) => (
                    <span className="block">
                      <span className="font-mono" dir="ltr">
                        {p.transactionRef}
                      </span>
                      <span className="block text-body-sm font-normal text-ink-3">
                        {tMethod(p.method)}
                      </span>
                    </span>
                  ),
                },
                {
                  key: 'amount',
                  header: tCommon('amount'),
                  numeric: true,
                  cell: (p) => <Money minor={p.amountMinor} currency={p.currency} />,
                },
                {
                  key: 'submitted',
                  header: tPay('submitted'),
                  hideBelow: 'md',
                  cell: (p) => <span className="tabular">{when(p.createdAt)}</span>,
                },
                {
                  key: 'status',
                  header: tCommon('status'),
                  cell: (p) => <PaymentStatusPill status={p.status} />,
                },
              ]}
            />
          )}
        </section>
      </div>
    </>
  );
}

export default function InvoiceDetailPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Detail params={params} />
    </Suspense>
  );
}
