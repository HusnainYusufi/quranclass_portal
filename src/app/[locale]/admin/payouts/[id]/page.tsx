import type { Metadata } from 'next';
import { CheckIcon } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { Block, Facts } from '@/components/admin-ops/facts';
import { Money } from '@/components/admin-ops/money';
import { isUuid } from '@/components/admin-ops/page-utils';
import {
  ApprovePayoutDialog,
  MarkPayoutPaidDialog,
  RejectPayoutDialog,
} from '@/components/admin-ops/payout-actions';
import {
  BackLink,
  DetailHeader,
  DetailSkeleton,
  NotFoundNotice,
} from '@/components/admin-ops/states';
import { PayoutStatusPill } from '@/components/admin-ops/status';
import { OpenFileButton } from '@/components/finance/open-file-button';
import { listAdminPaymentAccounts } from '@/lib/api/admin-catalog';
import { getAdminPayout, type AdminPayout } from '@/lib/api/admin-finance';
import { payoutProofUrlAction } from '../finance-actions';
import { isNotFound } from '@/lib/api/errors';
import { requireArea } from '@/lib/auth/viewer';
import { cn } from '@/lib/utils';

type Params = Promise<{ id: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin');
  return { title: t('payouts') };
}

async function load(id: string): Promise<AdminPayout | null> {
  if (!isUuid(id)) return null;
  try {
    return await getAdminPayout(id);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

const STEPS = ['REQUESTED', 'APPROVED', 'PAID'] as const;

async function Detail({ params }: { params: Params }) {
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('payouts.manage')) return <Forbidden title={tAdmin('payouts')} />;
  const t = await getTranslations('adminOps.payouts');
  const tFinance = await getTranslations('finance.payouts');
  const tCommon = await getTranslations('adminOps.common');
  const tMethod = await getTranslations('enums.payoutMethod');
  const format = await getFormatter();
  const { id } = await params;
  const payout = await load(id);
  if (!payout) return <NotFoundNotice backHref="/admin/payouts" backLabel={t('backToList')} />;
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: viewer.me.timezone,
    });
  const name = payout.teacher?.displayName ?? t('unknownTeacher');
  const reached = STEPS.indexOf(payout.status as (typeof STEPS)[number]);
  const stopped = payout.status === 'REJECTED' || payout.status === 'CANCELLED';
  const accounts = await listAdminPaymentAccounts().catch(() => []);
  const fromAccounts = accounts
    .filter((account) => account.active)
    .map((account) => ({ id: account.id, title: account.title }));
  const paidFrom = payout.paidFromAccountId
    ? (accounts.find((account) => account.id === payout.paidFromAccountId)?.title ?? null)
    : null;
  const methodLabel = (method: string) =>
    tMethod.has(method as 'BANK_TRANSFER') ? tMethod(method as 'BANK_TRANSFER') : method;

  return (
    <>
      <BackLink href="/admin/payouts">{t('backToList')}</BackLink>
      <DetailHeader
        eyebrow={tAdmin('payouts')}
        title={t('detailTitle', { name })}
        meta={
          <>
            <PayoutStatusPill status={payout.status} />
            <span className="tabular">{when(payout.createdAt)}</span>
          </>
        }
        actions={
          payout.status === 'REQUESTED' ? (
            <>
              <RejectPayoutDialog payoutId={payout.id} />
              <ApprovePayoutDialog
                payoutId={payout.id}
                amountMinor={payout.amountMinor}
                currency={payout.currency}
              />
            </>
          ) : payout.status === 'APPROVED' ? (
            <>
              <RejectPayoutDialog payoutId={payout.id} />
              {payout.payoutAccount && (
                <MarkPayoutPaidDialog
                  payoutId={payout.id}
                  amountMinor={payout.amountMinor}
                  currency={payout.currency}
                  accounts={fromAccounts}
                />
              )}
            </>
          ) : undefined
        }
      />

      {!stopped && (
        <ol aria-label={t('steps.label')} className="mb-lg grid grid-cols-3 gap-xs">
          {STEPS.map((step, index) => {
            const done = index <= reached;
            return (
              <li
                key={step}
                aria-current={index === reached ? 'step' : undefined}
                className={cn(
                  'flex items-center gap-sm border-t-2 pt-sm text-body-sm',
                  done ? 'border-green text-ink-1' : 'border-rule text-ink-3',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'grid size-6 shrink-0 place-items-center rounded-full text-[0.7rem]',
                    done ? 'bg-green text-on-green' : 'border border-rule-strong',
                  )}
                >
                  {done ? <CheckIcon className="size-3.5" /> : index + 1}
                </span>
                {t(`steps.${step}`)}
              </li>
            );
          })}
        </ol>
      )}

      <div className="grid gap-md lg:grid-cols-2">
        <Block title={tCommon('amount')}>
          <p className="headline text-h1">
            <Money minor={payout.amountMinor} currency={payout.currency} />
          </p>
          <p className="mt-xs text-body-sm text-ink-3">
            {tCommon('classes', { count: payout.earningsCount })}
          </p>
          {payout.cycleKey && (
            <p className="mt-xs text-body-sm text-ink-3">
              {tFinance('cycleLine', { cycle: payout.cycleKey })}
            </p>
          )}
        </Block>

        <Block title={t('account')} tone={payout.payoutAccount ? 'plain' : 'warn'}>
          {payout.payoutAccount ? (
            <div className="space-y-xs">
              <p className="text-body text-ink-1">
                {t('accountLine', {
                  method: methodLabel(payout.payoutAccount.method),
                  title: payout.payoutAccount.accountTitle,
                  last4: payout.payoutAccount.accountLast4,
                })}
              </p>
              {payout.payoutAccount.bankName && (
                <p className="text-body-sm text-ink-3">{payout.payoutAccount.bankName}</p>
              )}
            </div>
          ) : (
            <p className="text-body-sm text-ink-1">{t('noAccount')}</p>
          )}
        </Block>

        {(payout.hasProof || paidFrom) && (
          <Block title={tFinance('proof')} className="lg:col-span-2">
            <div className="flex flex-wrap items-center gap-sm">
              {paidFrom && (
                <p className="text-body-sm text-ink-2">
                  {tFinance('paidFromLine', { account: paidFrom })}
                </p>
              )}
              {payout.hasProof && <OpenFileButton id={payout.id} action={payoutProofUrlAction} />}
            </div>
          </Block>
        )}

        {(payout.decidedAt || payout.paidAt || payout.rejectionReason) && (
          <Block
            title={tCommon('status')}
            tone={stopped ? 'bad' : 'plain'}
            className="lg:col-span-2"
          >
            <Facts
              items={[
                {
                  label: t('decidedAt'),
                  value: (
                    <span className="tabular">
                      {payout.decidedAt ? when(payout.decidedAt) : ''}
                    </span>
                  ),
                  hidden: !payout.decidedAt,
                },
                {
                  label: t('paidAt'),
                  value: (
                    <span className="tabular">{payout.paidAt ? when(payout.paidAt) : ''}</span>
                  ),
                  hidden: !payout.paidAt,
                },
                {
                  label: t('transferReference'),
                  value: (
                    <span className="font-mono" dir="ltr">
                      {payout.reference}
                    </span>
                  ),
                  hidden: !payout.reference,
                },
                {
                  label: t('rejectionReason'),
                  value: <span dir="auto">{payout.rejectionReason}</span>,
                  hidden: !payout.rejectionReason,
                },
              ]}
            />
          </Block>
        )}
      </div>
    </>
  );
}

export default function PayoutDetailPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Detail params={params} />
    </Suspense>
  );
}
