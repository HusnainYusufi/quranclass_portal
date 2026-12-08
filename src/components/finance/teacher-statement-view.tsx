import { getFormatter, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { PageHeader } from '@/components/app/page-header';
import type { TeacherStatement } from '@/lib/api/earnings';
import { StatementRange } from './statement-range';

/**
 * An Ustad's earnings statement (PRD §29), shared by the Ustad's own page and
 * the staff view.
 */
export async function TeacherStatementView({
  statement,
  csv,
  actions,
}: {
  statement: TeacherStatement;
  /** CSV download link for the same range. */
  csv: string;
  actions?: ReactNode;
}) {
  const t = await getTranslations('finance.earningsStatement');
  const tEarning = await getTranslations('teaching.earningStatus');
  const tPayout = await getTranslations('teaching.payoutStatus');
  const format = await getFormatter();
  const zone = statement.timeZone;
  const money = (minor: number) =>
    format.number(minor / 100, {
      style: 'currency',
      currency: statement.currency,
      maximumFractionDigits: 2,
    });
  const day = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: 'medium', timeZone: zone });
  const calendar = (value: string) =>
    format.dateTime(new Date(`${value}T12:00:00Z`), { dateStyle: 'medium', timeZone: 'UTC' });
  const totals = [
    { key: 'gross', value: statement.totals.grossMinor },
    { key: 'commission', value: statement.totals.commissionMinor },
    { key: 'adjustments', value: statement.totals.adjustmentsMinor },
    { key: 'net', value: statement.totals.netMinor },
    { key: 'paidOut', value: statement.totals.paidOutMinor },
  ] as const;

  return (
    <article className="mx-auto max-w-4xl">
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} actions={actions} />
      <StatementRange from={statement.from} to={statement.to} csvHref={csv} />
      <header className="mb-md space-y-0.5 border-b border-rule pb-md">
        <p className="headline text-h3 text-ink-1">Quran Class</p>
        <p className="text-body text-ink-1" dir="auto">
          {statement.teacher.displayName}
        </p>
        <p className="text-body-sm text-ink-2">
          {t('period', { from: calendar(statement.from), to: calendar(statement.to), zone })}
        </p>
        <p className="text-label text-ink-3">
          {t('generated', {
            date: format.dateTime(new Date(statement.generatedAt), {
              dateStyle: 'medium',
              timeStyle: 'short',
              timeZone: zone,
            }),
          })}
        </p>
      </header>
      <dl className="mb-lg grid grid-cols-2 gap-sm sm:grid-cols-5">
        {totals.map((total) => (
          <div key={total.key} className="rounded-xl border border-rule p-sm">
            <dt className="text-label text-ink-3">{t(`totals.${total.key}`)}</dt>
            <dd className="tabular text-body font-medium text-ink-1">{money(total.value)}</dd>
          </div>
        ))}
      </dl>
      <h2 className="mb-xs text-body font-medium text-ink-1">{t('earnings')}</h2>
      {statement.earnings.length === 0 ? (
        <p className="mb-lg text-body-sm text-ink-3">{t('noEarnings')}</p>
      ) : (
        <table className="mb-lg w-full text-body-sm">
          <caption className="sr-only">{t('earnings')}</caption>
          <thead className="border-b border-rule text-ink-3">
            <tr>
              <th scope="col" className="py-xs text-start font-medium">
                {t('cols.date')}
              </th>
              <th scope="col" className="py-xs text-start font-medium">
                {t('cols.item')}
              </th>
              <th scope="col" className="py-xs text-end font-medium">
                {t('cols.gross')}
              </th>
              <th scope="col" className="py-xs text-end font-medium">
                {t('cols.commission')}
              </th>
              <th scope="col" className="py-xs text-end font-medium">
                {t('cols.net')}
              </th>
              <th scope="col" className="py-xs text-start font-medium">
                {t('cols.status')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {statement.earnings.map((earning) => (
              <tr key={earning.id} className="break-inside-avoid">
                <td className="py-xs pe-sm tabular whitespace-nowrap">{day(earning.at)}</td>
                <td className="py-xs pe-sm">
                  {earning.kind === 'ADJUSTMENT'
                    ? t('adjustment')
                    : t('class', { date: earning.classAt ? day(earning.classAt) : '—' })}
                </td>
                <td className="py-xs text-end tabular">{money(earning.grossMinor)}</td>
                <td className="py-xs text-end tabular">{money(earning.commissionMinor)}</td>
                <td className="py-xs text-end tabular font-medium">{money(earning.netMinor)}</td>
                <td className="py-xs ps-sm">{tEarning(earning.status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <h2 className="mb-xs text-body font-medium text-ink-1">{t('payouts')}</h2>
      {statement.payouts.length === 0 ? (
        <p className="text-body-sm text-ink-3">{t('noPayouts')}</p>
      ) : (
        <table className="w-full text-body-sm">
          <caption className="sr-only">{t('payouts')}</caption>
          <thead className="border-b border-rule text-ink-3">
            <tr>
              <th scope="col" className="py-xs text-start font-medium">
                {t('cols.date')}
              </th>
              <th scope="col" className="py-xs text-start font-medium">
                {t('cols.reference')}
              </th>
              <th scope="col" className="py-xs text-end font-medium">
                {t('cols.amount')}
              </th>
              <th scope="col" className="py-xs text-start font-medium">
                {t('cols.status')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {statement.payouts.map((payout) => (
              <tr key={payout.id} className="break-inside-avoid">
                <td className="py-xs pe-sm tabular whitespace-nowrap">{day(payout.at)}</td>
                <td className="font-mono py-xs pe-sm" dir="ltr">
                  {payout.reference ?? '—'}
                </td>
                <td className="py-xs text-end tabular">{money(payout.amountMinor)}</td>
                <td className="py-xs ps-sm">{tPayout(payout.status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </article>
  );
}
