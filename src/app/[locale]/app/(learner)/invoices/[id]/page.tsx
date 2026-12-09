import { CircleCheckIcon, ClockIcon, LifeBuoyIcon, ShieldCheckIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { ApplyCreditButton } from '@/components/finance/apply-credit-button';
import { requireLearner } from '@/components/learner/access';
import { CopyButton } from '@/components/learner/copy-button';
import { zonedFormatter } from '@/components/learner/format-server';
import { DetailSkeleton, LoadError, Section } from '@/components/learner/page-states';
import { PaymentForm } from '@/components/learner/payment-form';
import { InvoiceStatusPill, PaymentStatusPill } from '@/components/learner/status-pill';
import { wallTimeInZone } from '@/components/learner/zoned-format';
import { ButtonLink } from '@/components/ui/button-link';
import { Link } from '@/i18n/navigation';
import { isNotFound } from '@/lib/api/errors';
import {
  getInvoice,
  getMyCredits,
  listPaymentAccounts,
  PAYMENT_METHODS,
  type InvoiceDetailView,
  type PaymentAccount,
  type PaymentMethod,
} from '@/lib/api/invoices';

type Params = Promise<{ id: string }>;
const UUID = /^[0-9a-f-]{36}$/i;
/** The API refuses payment dates older than 180 days; keep a day's margin. */
const OLDEST_MS = 179 * 24 * 60 * 60 * 1000;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.invoice');
  return { title: t('metaTitle') };
}

/** One place to send money, with copy buttons for the numbers people mistype. */
async function Account({ account, locale }: { account: PaymentAccount; locale: string }) {
  const instructions =
    locale === 'ur' && account.instructionsUr ? account.instructionsUr : account.instructions;
  const t = await getTranslations('learner.invoice');
  const tMethod = await getTranslations('learner.paymentMethod');
  const rows: { label: string; value: string; copy?: boolean }[] = [
    { label: t('accountName'), value: account.accountName },
    { label: t('accountNumber'), value: account.accountNumber, copy: true },
    ...(account.iban ? [{ label: t('iban'), value: account.iban, copy: true }] : []),
    ...(account.bankName ? [{ label: t('bank'), value: account.bankName }] : []),
  ];
  return (
    <li className="space-y-sm rounded-lg border border-rule bg-paper p-md">
      <div className="flex flex-wrap items-baseline justify-between gap-xs">
        <p className="text-body font-medium text-ink-1" dir="auto">
          {account.title}
        </p>
        <span className="label-caps text-gold-ink">{tMethod(account.method)}</span>
      </div>
      <dl className="space-y-xs text-body-sm">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-sm">
            <div className="min-w-0">
              <dt className="text-ink-3">{row.label}</dt>
              <dd className="tabular break-all text-ink-1" dir="ltr">
                {row.value}
              </dd>
            </div>
            {row.copy && <CopyButton value={row.value} label={row.label} />}
          </div>
        ))}
      </dl>
      {instructions && (
        <p className="border-t border-rule pt-sm text-body-sm text-ink-2" dir="auto">
          {instructions}
        </p>
      )}
    </li>
  );
}

async function InvoiceDetail({ params }: { params: Params }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await requireLearner();
  const t = await getTranslations('learner.invoice');
  const tFinance = await getTranslations('finance.invoice');
  const tMethod = await getTranslations('learner.paymentMethod');
  const locale = await getLocale();
  const zone = viewer.me.timezone;
  const z = await zonedFormatter(zone);

  let invoice: InvoiceDetailView;
  try {
    invoice = await getInvoice(id);
  } catch (error) {
    if (isNotFound(error)) notFound();
    return <LoadError as="h1" />;
  }
  const payable = invoice.status === 'UNPAID' || invoice.status === 'OVERDUE';
  const [accounts, credit] = payable
    ? await Promise.all([
        listPaymentAccounts().catch((): PaymentAccount[] => []),
        getMyCredits({ limit: 1 }).catch(() => null),
      ])
    : [[] as PaymentAccount[], null];
  const due = invoice.amountDueMinor;
  const creditUsable = credit ? Math.min(credit.balanceMinor, due) : 0;
  const receipt = invoice.status === 'PAID' || invoice.status === 'PARTIALLY_REFUNDED';
  const methods: PaymentMethod[] =
    accounts.length > 0
      ? PAYMENT_METHODS.filter((m) => accounts.some((a) => a.method === m))
      : [...PAYMENT_METHODS];
  const now = new Date();
  const payments = [...invoice.payments].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const rejected = payable ? payments.find((p) => p.status === 'REJECTED') : undefined;
  const money = (minor: number) => z.money(minor, invoice.currency);

  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow', { number: invoice.number })}
        title={money(invoice.totalMinor)}
        actions={<InvoiceStatusPill status={invoice.status} />}
      />
      <div className="grid gap-md lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-md">
          {invoice.status === 'PENDING_VERIFICATION' && (
            <div className="flex gap-sm rounded-xl border border-gold/50 bg-gold-tint p-md">
              <ClockIcon aria-hidden="true" className="mt-1 size-5 shrink-0 text-gold-ink" />
              <div className="space-y-0.5">
                <p className="text-body font-medium text-ink-1">{t('checkingTitle')}</p>
                <p className="text-body-sm text-ink-2">{t('checkingBody')}</p>
              </div>
            </div>
          )}
          {invoice.status === 'PAID' && (
            <div className="flex gap-sm rounded-xl border border-green/40 bg-green-tint p-md">
              <CircleCheckIcon aria-hidden="true" className="mt-1 size-5 shrink-0 text-green" />
              <div className="space-y-0.5">
                <p className="text-body font-medium text-ink-1">{t('paidTitle')}</p>
                {invoice.paidAt && (
                  <p className="text-body-sm text-ink-2">
                    {t('paidBody', { date: z.dateTime(invoice.paidAt) })}
                  </p>
                )}
              </div>
            </div>
          )}
          {rejected && (
            <div
              role="status"
              className="space-y-0.5 rounded-xl border border-danger/40 bg-danger/8 p-md"
            >
              <p className="text-body font-medium text-ink-1">{t('rejectedTitle')}</p>
              <p className="text-body-sm text-ink-2" dir="auto">
                {rejected.rejectionReason ?? t('rejectedNoReason')}
              </p>
            </div>
          )}

          <Section title={t('summary')}>
            <p className="mb-sm text-body text-ink-1" dir="auto">
              {invoice.description}
            </p>
            <dl className="divide-y divide-rule text-body-sm">
              <div className="flex justify-between gap-sm py-xs">
                <dt className="text-ink-3">{t('subtotal')}</dt>
                <dd className="tabular text-ink-1">{money(invoice.subtotalMinor)}</dd>
              </div>
              {invoice.discountMinor > 0 && (
                <div className="flex justify-between gap-sm py-xs">
                  <dt className="text-ink-3">
                    {invoice.couponCode
                      ? t('discountCode', { code: invoice.couponCode })
                      : t('discount')}
                  </dt>
                  <dd className="tabular text-green">−{money(invoice.discountMinor)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-sm py-xs text-body font-medium">
                <dt className="text-ink-1">{t('total')}</dt>
                <dd className="tabular text-ink-1">{money(invoice.totalMinor)}</dd>
              </div>
              {invoice.refundedMinor > 0 && (
                <div className="flex justify-between gap-sm py-xs">
                  <dt className="text-ink-3">{t('refunded')}</dt>
                  <dd className="tabular text-ink-1">{money(invoice.refundedMinor)}</dd>
                </div>
              )}
              {invoice.creditAppliedMinor > 0 && (
                <div className="flex justify-between gap-sm py-xs">
                  <dt className="text-ink-3">{tFinance('creditUsed')}</dt>
                  <dd className="tabular text-green">−{money(invoice.creditAppliedMinor)}</dd>
                </div>
              )}
              {invoice.creditReturnedMinor > 0 && (
                <div className="flex justify-between gap-sm py-xs">
                  <dt className="text-ink-3">{tFinance('creditReturned')}</dt>
                  <dd className="tabular text-ink-1">{money(invoice.creditReturnedMinor)}</dd>
                </div>
              )}
              {payable && due !== invoice.totalMinor && (
                <div className="flex justify-between gap-sm py-xs text-body font-medium">
                  <dt className="text-ink-1">{tFinance('due')}</dt>
                  <dd className="tabular text-ink-1">{money(due)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-sm py-xs">
                <dt className="text-ink-3">{t('issued')}</dt>
                <dd className="text-ink-1">{z.date(invoice.createdAt)}</dd>
              </div>
              {invoice.status !== 'PAID' && invoice.status !== 'VOID' && (
                <div className="flex justify-between gap-sm py-xs">
                  <dt className="text-ink-3">{t('due')}</dt>
                  <dd className={invoice.status === 'OVERDUE' ? 'text-danger' : 'text-ink-1'}>
                    {z.dateTime(invoice.dueAt)}
                  </dd>
                </div>
              )}
            </dl>
          </Section>

          {payable && creditUsable > 0 && (
            <Section title={tFinance('creditTitle')}>
              <p className="mb-sm text-body-sm text-ink-2">
                {tFinance('creditBody', { balance: money(credit?.balanceMinor ?? 0) })}
              </p>
              <ApplyCreditButton
                invoiceId={invoice.id}
                label={tFinance('useCredit', { amount: money(creditUsable) })}
              />
            </Section>
          )}

          {payable && (
            <>
              <Section title={t('step1')}>
                <p className="mb-sm text-body-sm text-ink-2">{t('step1Body')}</p>
                {accounts.length > 0 ? (
                  <ul className="grid gap-sm md:grid-cols-2">
                    {accounts.map((account) => (
                      <Account key={account.id} account={account} locale={locale} />
                    ))}
                  </ul>
                ) : (
                  <p className="text-body-sm text-ink-3">{t('noAccounts')}</p>
                )}
              </Section>
              <Section title={t('step2')}>
                <PaymentForm
                  invoiceId={invoice.id}
                  totalMinor={due}
                  accounts={accounts.map((a) => ({ id: a.id, title: a.title, method: a.method }))}
                  currency={invoice.currency}
                  methods={methods}
                  viewerTimezone={zone}
                  nowLocal={wallTimeInZone(now, zone)}
                  oldestLocal={wallTimeInZone(new Date(now.getTime() - OLDEST_MS), zone)}
                />
              </Section>
            </>
          )}

          {payments.length > 0 && (
            <Section title={t('payments')}>
              <ol className="divide-y divide-rule">
                {payments.map((payment) => (
                  <li key={payment.id} className="space-y-1 py-sm first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-sm">
                      <span className="text-body-sm text-ink-1">
                        {tMethod(payment.method)} ·{' '}
                        <span className="tabular">{money(payment.amountMinor)}</span>
                      </span>
                      <PaymentStatusPill status={payment.status} />
                    </div>
                    <p className="text-body-sm text-ink-3">
                      {t('paymentMeta', {
                        ref: payment.transactionRef,
                        date: z.dateTime(payment.paidAt),
                      })}
                    </p>
                    {payment.status === 'REJECTED' && payment.rejectionReason && (
                      <p className="text-body-sm text-danger" dir="auto">
                        {payment.rejectionReason}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </Section>
          )}
        </div>

        <aside className="space-y-md">
          {receipt && (
            <Section title={tFinance('receiptTitle')}>
              <p className="mb-sm text-body-sm text-ink-2">{tFinance('receiptBody')}</p>
              <ButtonLink href={`/app/invoices/${invoice.id}/receipt`} variant="outline" size="sm">
                {tFinance('openReceipt')}
              </ButtonLink>
            </Section>
          )}
          {invoice.bookingId && (
            <Section title={t('booking')}>
              <p className="mb-sm text-body-sm text-ink-2">{t('bookingBody')}</p>
              <ButtonLink href={`/app/bookings/${invoice.bookingId}`} variant="outline" size="sm">
                {t('openBooking')}
              </ButtonLink>
            </Section>
          )}
          <Section title={t('safeTitle')}>
            <p className="flex gap-xs text-body-sm text-ink-2">
              <ShieldCheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-green" />
              {t('safeBody')}
            </p>
          </Section>
          <Section title={t('help')}>
            <p className="mb-sm text-body-sm text-ink-2">{t('helpBody')}</p>
            <Link
              href={
                invoice.bookingId
                  ? `/app/support/new?category=PAYMENT&booking=${invoice.bookingId}`
                  : '/app/support/new?category=PAYMENT'
              }
              className="inline-flex items-center gap-xs text-body-sm font-medium text-green underline-offset-4 hover:underline"
            >
              <LifeBuoyIcon aria-hidden="true" className="size-4" />
              {t('contact')}
            </Link>
          </Section>
        </aside>
      </div>
    </>
  );
}

export default function InvoicePage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <InvoiceDetail params={params} />
    </Suspense>
  );
}
