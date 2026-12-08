import { ChevronRightIcon, ReceiptTextIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { requireLearner } from '@/components/learner/access';
import { zonedFormatter } from '@/components/learner/format-server';
import { ListSkeleton, LoadError } from '@/components/learner/page-states';
import { InvoiceStatusPill } from '@/components/learner/status-pill';
import type { Zoned } from '@/components/learner/zoned-format';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Link } from '@/i18n/navigation';
import { listInvoices, type InvoiceView } from '@/lib/api/invoices';
import { cn } from '@/lib/utils';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('learner.invoices');
  return { title: t('metaTitle') };
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-sm">
      <h2 className="text-body font-medium text-ink-1">{title}</h2>
      <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-paper-raised">
        {children}
      </ul>
    </section>
  );
}

function InvoiceRow({
  invoice,
  z,
  dueLabel,
}: {
  invoice: InvoiceView;
  z: Zoned;
  dueLabel: string;
}) {
  const owing = invoice.status === 'UNPAID' || invoice.status === 'OVERDUE';
  return (
    <li>
      <Link
        href={`/app/invoices/${invoice.id}`}
        className="group grid grid-cols-[auto_1fr_auto_auto] items-center gap-sm px-sm py-sm transition-colors duration-[250ms] hover:bg-green-tint sm:gap-md sm:px-md"
      >
        <span
          className={cn(
            'grid size-11 place-items-center rounded-lg',
            owing ? 'bg-gold-tint text-gold-ink' : 'bg-paper-sunken text-ink-3',
          )}
        >
          <ReceiptTextIcon aria-hidden="true" className="size-5" />
        </span>
        <span className="min-w-0 space-y-0.5">
          <span className="flex flex-wrap items-center gap-x-sm gap-y-1">
            <span className="truncate text-body font-medium text-ink-1" dir="auto">
              {invoice.description}
            </span>
            <InvoiceStatusPill status={invoice.status} />
          </span>
          <span className="block truncate text-body-sm text-ink-3">
            <span dir="ltr" className="tabular">
              {invoice.number}
            </span>{' '}
            · {dueLabel}
          </span>
        </span>
        <span className="tabular text-body font-medium text-ink-1">
          {z.money(invoice.totalMinor, invoice.currency)}
        </span>
        <ChevronRightIcon
          aria-hidden="true"
          className="size-4 text-ink-4 transition-transform duration-[250ms] group-hover:translate-x-0.5 motion-reduce:transition-none rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5"
        />
      </Link>
    </li>
  );
}

async function Invoices() {
  const viewer = await requireLearner();
  const t = await getTranslations('learner.invoices');
  const z = await zonedFormatter(viewer.me.timezone);
  const tFinance = await getTranslations('finance.invoice');
  const header = (
    <PageHeader
      eyebrow={t('eyebrow')}
      title={t('title')}
      actions={
        <>
          <ButtonLink href="/app/invoices/credits" variant="outline" size="sm">
            {tFinance('creditsLink')}
          </ButtonLink>
          <ButtonLink href="/app/invoices/statement" variant="outline" size="sm">
            {tFinance('statementLink')}
          </ButtonLink>
        </>
      }
    />
  );

  let invoices: InvoiceView[];
  try {
    invoices = (await listInvoices({ limit: 50 })).items;
  } catch {
    return (
      <>
        {header}
        <LoadError />
      </>
    );
  }
  if (invoices.length === 0) {
    return (
      <>
        {header}
        <Notice
          title={t('emptyTitle')}
          actions={
            <ButtonLink href="/app/bookings" variant="outline">
              {t('seeBookings')}
            </ButtonLink>
          }
        >
          <p>{t('emptyBody')}</p>
        </Notice>
      </>
    );
  }

  const owing = invoices.filter((i) => i.status === 'UNPAID' || i.status === 'OVERDUE');
  const checking = invoices.filter((i) => i.status === 'PENDING_VERIFICATION');
  const rest = invoices.filter((i) => !owing.includes(i) && !checking.includes(i));
  const due = (invoice: InvoiceView) =>
    invoice.paidAt
      ? t('paidOn', { date: z.date(invoice.paidAt) })
      : invoice.status === 'VOID'
        ? t('voided')
        : t('dueOn', { date: z.date(invoice.dueAt) });

  return (
    <>
      {header}
      <div className="space-y-xl">
        {owing.length > 0 && (
          <Group title={t('toPay')}>
            {owing.map((invoice) => (
              <InvoiceRow key={invoice.id} invoice={invoice} z={z} dueLabel={due(invoice)} />
            ))}
          </Group>
        )}
        {checking.length > 0 && (
          <Group title={t('checking')}>
            {checking.map((invoice) => (
              <InvoiceRow key={invoice.id} invoice={invoice} z={z} dueLabel={due(invoice)} />
            ))}
          </Group>
        )}
        {rest.length > 0 && (
          <Group title={t('history')}>
            {rest.map((invoice) => (
              <InvoiceRow key={invoice.id} invoice={invoice} z={z} dueLabel={due(invoice)} />
            ))}
          </Group>
        )}
      </div>
    </>
  );
}

export default function InvoicesPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Invoices />
    </Suspense>
  );
}
