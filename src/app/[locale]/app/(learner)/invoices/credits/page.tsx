import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { requireLearner } from '@/components/learner/access';
import { zonedFormatter } from '@/components/learner/format-server';
import { ListSkeleton, LoadError } from '@/components/learner/page-states';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Link } from '@/i18n/navigation';
import { getMyCredits, type CreditAccount } from '@/lib/api/invoices';
import { cn } from '@/lib/utils';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('finance.credits');
  return { title: t('title') };
}

/** Class credit (PRD §20): what came back from cancellations and missed classes, and its use. */
async function Credits({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireLearner();
  const t = await getTranslations('finance.credits');
  const tKind = await getTranslations('finance.creditKind');
  const z = await zonedFormatter(viewer.me.timezone);
  const params = await searchParams;
  const cursor = typeof params.cursor === 'string' ? params.cursor : undefined;
  let account: CreditAccount;
  try {
    account = await getMyCredits({ ...(cursor ? { cursor } : {}) });
  } catch {
    return <LoadError as="h1" />;
  }
  const money = (minor: number) => z.money(minor, account.currency);

  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        actions={
          <ButtonLink href="/app/invoices" variant="ghost">
            {t('backToInvoices')}
          </ButtonLink>
        }
      />
      <div className="mb-lg rounded-2xl border border-green bg-green-tint p-md">
        <p className="text-label text-ink-3">{t('balance')}</p>
        <p className="mt-1 tabular text-h1 font-semibold text-green">
          {money(account.balanceMinor)}
        </p>
        <p className="mt-xs max-w-[60ch] text-body-sm text-ink-2">{t('balanceHint')}</p>
      </div>
      {account.items.length === 0 ? (
        <Notice title={t('emptyTitle')}>
          <p>{t('emptyBody')}</p>
        </Notice>
      ) : (
        <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-paper-raised">
          {account.items.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-start justify-between gap-sm p-md">
              <div className="min-w-0 space-y-0.5">
                <p className="text-body font-medium text-ink-1">{tKind(entry.kind)}</p>
                <p className="text-body-sm text-ink-3">
                  {z.date(entry.createdAt)}
                  {entry.invoiceId && entry.invoiceNumber && (
                    <>
                      {' · '}
                      <Link
                        href={`/app/invoices/${entry.invoiceId}`}
                        className="underline-offset-4 hover:underline"
                        dir="ltr"
                      >
                        {entry.invoiceNumber}
                      </Link>
                    </>
                  )}
                </p>
              </div>
              <p
                className={cn(
                  'tabular text-body font-medium',
                  entry.amountMinor < 0 ? 'text-ink-1' : 'text-green',
                )}
                dir="ltr"
              >
                {entry.amountMinor < 0 ? '−' : '+'}
                {money(Math.abs(entry.amountMinor))}
              </p>
            </li>
          ))}
        </ul>
      )}
      {account.nextCursor && (
        <div className="mt-md">
          <ButtonLink
            href={`/app/invoices/credits?cursor=${account.nextCursor}`}
            variant="outline"
            size="sm"
          >
            {t('more')}
          </ButtonLink>
        </div>
      )}
    </>
  );
}

export default function CreditsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Credits searchParams={searchParams} />
    </Suspense>
  );
}
