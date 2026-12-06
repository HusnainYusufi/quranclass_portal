'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { proposeRatesAction, withdrawRatesAction } from '@/app/[locale]/app/ustad/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toMajorInput, toMinor } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface RateProposalItem {
  id: string;
  hourlyRateMinor: number | null;
  monthlyRateMinor: number | null;
  currency: string;
  note: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN';
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
}

const STATUS_TONE: Record<RateProposalItem['status'], string> = {
  PENDING: 'bg-gold-tint text-gold-ink',
  APPROVED: 'bg-green-tint text-green',
  REJECTED: 'bg-danger/10 text-danger',
  WITHDRAWN: 'bg-paper-sunken text-ink-3',
};

/**
 * Rates (PRD §6, §17): what families pay now, a proposal for new rates that
 * staff approve, and the history with staff's notes. Approved rates apply to
 * new bookings only.
 */
export function Rates({
  currency,
  hourlyRateMinor,
  monthlyRateMinor,
  proposals,
  canPropose,
  timeZone,
}: {
  currency: string;
  hourlyRateMinor: number | null;
  monthlyRateMinor: number | null;
  proposals: RateProposalItem[];
  canPropose: boolean;
  timeZone: string;
}) {
  const t = useTranslations('teaching.rates');
  const format = useFormatter();
  const problem = useProblemMessage();
  const [hourly, setHourly] = useState(toMajorInput(hourlyRateMinor));
  const [monthly, setMonthly] = useState(toMajorInput(monthlyRateMinor));
  const [note, setNote] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const open = proposals.find((p) => p.status === 'PENDING');
  const history = proposals.filter((p) => p.status !== 'PENDING');

  const money = (minor: number | null) =>
    minor === null
      ? '—'
      : format.number(minor / 100, { style: 'currency', currency, maximumFractionDigits: 0 });
  const date = (iso: string) => format.dateTime(new Date(iso), { dateStyle: 'medium', timeZone });

  const propose = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const h = toMinor(hourly);
    const m = toMinor(monthly);
    if (Number.isNaN(h) || Number.isNaN(m) || h === 0 || m === 0) {
      setError(t('invalid'));
      return;
    }
    if (h === null && m === null) {
      setError(t('oneRequired'));
      return;
    }
    if (h === hourlyRateMinor && m === monthlyRateMinor) {
      setError(t('unchanged'));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await proposeRatesAction({
        hourlyRateMinor: h,
        monthlyRateMinor: m,
        note: note.trim() || undefined,
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      setNote('');
      toast.success(t('sent'));
    });
  };

  const withdraw = (proposalId: string) =>
    startTransition(async () => {
      const result = await withdrawRatesAction({ proposalId });
      if (!result.ok) toast.error(problem(result.error));
      else toast.success(t('withdrawn'));
    });

  return (
    <section
      id="rates"
      aria-labelledby="rates-title"
      className="scroll-mt-24 rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
    >
      <header className="mb-md space-y-0.5">
        <h2 id="rates-title" className="headline text-h3">
          {t('title')}
        </h2>
        <p className="text-body-sm text-ink-3">{t('body')}</p>
      </header>

      <dl className="mb-md grid grid-cols-2 gap-sm">
        <div className="rounded-xl bg-paper-sunken p-sm">
          <dt className="text-label text-ink-3">{t('hourly')}</dt>
          <dd className="tabular text-h3 font-semibold text-ink-1">{money(hourlyRateMinor)}</dd>
        </div>
        <div className="rounded-xl bg-paper-sunken p-sm">
          <dt className="text-label text-ink-3">{t('monthly')}</dt>
          <dd className="tabular text-h3 font-semibold text-ink-1">{money(monthlyRateMinor)}</dd>
        </div>
      </dl>

      {open ? (
        <div className="mb-md rounded-xl border border-gold/50 bg-gold-tint p-sm text-body-sm text-ink-1">
          <p className="font-medium">{t('pendingTitle', { date: date(open.createdAt) })}</p>
          <p className="mt-1 tabular">
            {t('proposedRates', {
              hourly: money(open.hourlyRateMinor),
              monthly: money(open.monthlyRateMinor),
            })}
          </p>
          {open.note && (
            <p className="mt-1 text-ink-2" dir="auto">
              {open.note}
            </p>
          )}
          <Button
            size="sm"
            variant="outline"
            className="mt-sm"
            disabled={pending}
            onClick={() => withdraw(open.id)}
          >
            {t('withdraw')}
          </Button>
        </div>
      ) : canPropose ? (
        <form onSubmit={propose} noValidate className="mb-md space-y-sm">
          <h3 className="text-body font-medium text-ink-1">{t('proposeTitle')}</h3>
          <div className="grid gap-sm sm:grid-cols-2">
            <Field id="rate-hourly" label={t('newHourly', { currency })}>
              <Input
                id="rate-hourly"
                inputMode="numeric"
                value={hourly}
                onChange={(e) => setHourly(e.target.value)}
                aria-invalid={error ? true : undefined}
                className="tabular"
              />
            </Field>
            <Field id="rate-monthly" label={t('newMonthly', { currency })}>
              <Input
                id="rate-monthly"
                inputMode="numeric"
                value={monthly}
                onChange={(e) => setMonthly(e.target.value)}
                aria-invalid={error ? true : undefined}
                className="tabular"
              />
            </Field>
          </div>
          <Field id="rate-note" label={t('note')} hint={t('noteHint')} error={error}>
            <Textarea
              id="rate-note"
              dir="auto"
              rows={3}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              aria-describedby={describedBy('rate-note', { error, hint: 'hint' })}
            />
          </Field>
          <Button type="submit" disabled={pending}>
            {pending ? t('sending') : t('propose')}
          </Button>
        </form>
      ) : (
        <p className="mb-md text-body-sm text-ink-3">{t('notActive')}</p>
      )}

      {history.length > 0 && (
        <div>
          <h3 className="mb-xs text-body font-medium text-ink-1">{t('history')}</h3>
          <ol className="divide-y divide-rule text-body-sm">
            {history.map((item) => (
              <li key={item.id} className="space-y-0.5 py-xs">
                <div className="flex flex-wrap items-baseline justify-between gap-sm">
                  <span className="tabular text-ink-1">
                    {t('proposedRates', {
                      hourly: money(item.hourlyRateMinor),
                      monthly: money(item.monthlyRateMinor),
                    })}
                  </span>
                  <span
                    className={cn('rounded-full px-2 py-0.5 text-label', STATUS_TONE[item.status])}
                  >
                    {t(`status.${item.status}`)}
                  </span>
                </div>
                <p className="text-label text-ink-3">
                  {date(item.createdAt)}
                  {item.decidedAt && <> · {t('decidedOn', { date: date(item.decidedAt) })}</>}
                </p>
                {item.decisionNote && (
                  <p className="text-ink-2" dir="auto">
                    <span className="font-medium">{t('staffNote')}: </span>
                    {item.decisionNote}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
