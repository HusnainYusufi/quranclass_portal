import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { PageHeader } from '@/components/app/page-header';
import { zonedFormatter } from '@/components/learner/format-server';
import type { PayerStatement } from '@/lib/api/invoices';
import { StatementRange } from './statement-range';

/**
 * A payer's statement (PRD §29), shared by the payer's own page and the staff
 * view. Print it or save it as a PDF from the browser; the CSV is for
 * spreadsheets.
 */
export async function PayerStatementView({
  statement,
  csv,
  actions,
}: {
  statement: PayerStatement;
  /** CSV download link for the same range. */
  csv: string;
  actions?: ReactNode;
}) {
  const t = await getTranslations('finance.statement');
  const tType = await getTranslations('finance.statement.type');
  const z = await zonedFormatter(statement.timeZone);
  const money = (minor: number) => z.money(minor, statement.currency);
  const totals = [
    { key: 'invoiced', value: statement.totals.invoicedMinor },
    { key: 'paid', value: statement.totals.paidMinor },
    { key: 'refunded', value: statement.totals.refundedMinor },
    { key: 'creditIssued', value: statement.totals.creditIssuedMinor },
    { key: 'creditUsed', value: statement.totals.creditUsedMinor },
    { key: 'creditBalance', value: statement.totals.creditBalanceMinor },
  ] as const;

  return (
    <article className="mx-auto max-w-4xl">
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} actions={actions} />
      <StatementRange from={statement.from} to={statement.to} csvHref={csv} />
      <header className="mb-md space-y-0.5 border-b border-rule pb-md">
        <p className="headline text-h3 text-ink-1">Quran Class</p>
        <p className="text-body text-ink-1" dir="auto">
          {statement.payer.fullName}
        </p>
        {statement.payer.email && (
          <p className="text-body-sm text-ink-3" dir="ltr">
            {statement.payer.email}
          </p>
        )}
        <p className="text-body-sm text-ink-2">
          {t('period', {
            from: z.calendar(statement.from),
            to: z.calendar(statement.to),
            zone: statement.timeZone,
          })}
        </p>
        <p className="text-label text-ink-3">
          {t('generated', { date: z.dateTime(statement.generatedAt) })}
        </p>
      </header>
      <dl className="mb-lg grid grid-cols-2 gap-sm sm:grid-cols-3">
        {totals.map((total) => (
          <div key={total.key} className="rounded-xl border border-rule p-sm">
            <dt className="text-label text-ink-3">{t(`totals.${total.key}`)}</dt>
            <dd className="tabular text-body font-medium text-ink-1">{money(total.value)}</dd>
          </div>
        ))}
      </dl>
      {statement.lines.length === 0 ? (
        <p className="text-body-sm text-ink-3">{t('empty')}</p>
      ) : (
        <table className="w-full text-body-sm">
          <caption className="sr-only">{t('caption')}</caption>
          <thead className="border-b border-rule text-ink-3">
            <tr>
              <th scope="col" className="py-xs text-start font-medium">
                {t('cols.date')}
              </th>
              <th scope="col" className="py-xs text-start font-medium">
                {t('cols.type')}
              </th>
              <th scope="col" className="py-xs text-start font-medium">
                {t('cols.details')}
              </th>
              <th scope="col" className="py-xs text-end font-medium">
                {t('cols.amount')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {statement.lines.map((line, index) => (
              <tr key={`${line.type}-${line.reference}-${index}`} className="break-inside-avoid">
                <td className="py-xs pe-sm tabular whitespace-nowrap">{z.date(line.at)}</td>
                <td className="py-xs pe-sm">{tType(line.type)}</td>
                <td className="py-xs pe-sm">
                  <span className="block" dir="auto">
                    {line.description}
                  </span>
                  <span className="font-mono block text-label text-ink-3" dir="ltr">
                    {line.reference}
                  </span>
                </td>
                <td className="py-xs text-end tabular whitespace-nowrap">
                  {money(line.amountMinor)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mt-lg text-label text-ink-3">{t('footnote')}</p>
    </article>
  );
}
