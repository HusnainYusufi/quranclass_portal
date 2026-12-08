import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PrintPageButton } from '@/components/finance/print-page-button';
import { requireLearner } from '@/components/learner/access';
import { zonedFormatter } from '@/components/learner/format-server';
import { DetailSkeleton, LoadError } from '@/components/learner/page-states';
import { ButtonLink } from '@/components/ui/button-link';
import { isNotFound } from '@/lib/api/errors';
import { getInvoice, type InvoiceDetailView } from '@/lib/api/invoices';

type Params = Promise<{ id: string }>;
const UUID = /^[0-9a-f-]{36}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('finance.receipt');
  return { title: t('title') };
}

/** A print-ready receipt for a paid invoice: what was paid, how, and when. */
async function Receipt({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireLearner();
  const t = await getTranslations('finance.receipt');
  const tMethod = await getTranslations('learner.paymentMethod');
  let invoice: InvoiceDetailView;
  try {
    invoice = await getInvoice(id);
  } catch (error) {
    if (isNotFound(error)) notFound();
    return <LoadError as="h1" />;
  }
  if (invoice.status !== 'PAID' && invoice.status !== 'PARTIALLY_REFUNDED') notFound();
  const z = await zonedFormatter(viewer.me.timezone);
  const money = (minor: number) => z.money(minor, invoice.currency);
  const payments = invoice.payments.filter((payment) => payment.status === 'APPROVED');

  return (
    <article className="mx-auto max-w-2xl space-y-lg">
      <div className="flex flex-wrap justify-end gap-xs print:hidden">
        <ButtonLink href={`/app/invoices/${invoice.id}`} variant="ghost">
          {t('back')}
        </ButtonLink>
        <PrintPageButton />
      </div>
      <header className="space-y-0.5 border-b border-rule pb-md">
        <p className="headline text-h2 text-ink-1">{t('title')}</p>
        <p className="text-body text-ink-1">Quran Class</p>
        <p className="text-body-sm text-ink-2">
          {t('invoice', { number: invoice.number })}
          {invoice.paidAt && <> · {t('paidOn', { date: z.dateTime(invoice.paidAt) })}</>}
        </p>
        <p className="text-body-sm text-ink-2" dir="auto">
          {t('billedTo', { name: viewer.me.fullName })}
        </p>
      </header>
      <section>
        <p className="mb-sm text-body text-ink-1" dir="auto">
          {invoice.description}
        </p>
        <dl className="divide-y divide-rule text-body-sm">
          <div className="flex justify-between gap-sm py-xs">
            <dt className="text-ink-3">{t('subtotal')}</dt>
            <dd className="tabular">{money(invoice.subtotalMinor)}</dd>
          </div>
          {invoice.discountMinor > 0 && (
            <div className="flex justify-between gap-sm py-xs">
              <dt className="text-ink-3">
                {invoice.couponCode
                  ? t('discountCode', { code: invoice.couponCode })
                  : t('discount')}
              </dt>
              <dd className="tabular">−{money(invoice.discountMinor)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-sm py-xs text-body font-medium">
            <dt>{t('total')}</dt>
            <dd className="tabular">{money(invoice.totalMinor)}</dd>
          </div>
          {invoice.creditAppliedMinor > 0 && (
            <div className="flex justify-between gap-sm py-xs">
              <dt className="text-ink-3">{t('paidWithCredit')}</dt>
              <dd className="tabular">{money(invoice.creditAppliedMinor)}</dd>
            </div>
          )}
          {invoice.refundedMinor > 0 && (
            <div className="flex justify-between gap-sm py-xs">
              <dt className="text-ink-3">{t('refunded')}</dt>
              <dd className="tabular">{money(invoice.refundedMinor)}</dd>
            </div>
          )}
          {invoice.creditReturnedMinor > 0 && (
            <div className="flex justify-between gap-sm py-xs">
              <dt className="text-ink-3">{t('creditReturned')}</dt>
              <dd className="tabular">{money(invoice.creditReturnedMinor)}</dd>
            </div>
          )}
        </dl>
      </section>
      {payments.length > 0 && (
        <section>
          <h2 className="mb-xs text-body font-medium text-ink-1">{t('payments')}</h2>
          <ul className="divide-y divide-rule text-body-sm">
            {payments.map((payment) => (
              <li key={payment.id} className="flex flex-wrap justify-between gap-sm py-xs">
                <span>
                  {tMethod(payment.method)} ·{' '}
                  <span className="font-mono" dir="ltr">
                    {payment.transactionRef}
                  </span>
                  <span className="block text-ink-3">
                    {t('verifiedOn', { date: z.dateTime(payment.verifiedAt ?? payment.paidAt) })}
                  </span>
                </span>
                <span className="tabular">{money(payment.amountMinor)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-label text-ink-3">{t('footnote')}</p>
    </article>
  );
}

export default function ReceiptPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Receipt params={params} />
    </Suspense>
  );
}
