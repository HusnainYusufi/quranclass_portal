import { useFormatter, useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { AgreementView, WeeklySlot } from '@/lib/api/bookings';
import { WeeklyLines } from './booking-parts';
import { Markdown } from './markdown';
import { zoned } from './zoned-format';

type Json = Record<string, unknown>;

const obj = (value: unknown): Json =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : {};
const str = (value: unknown): string | null => (typeof value === 'string' ? value : null);
const num = (value: unknown): number | null => (typeof value === 'number' ? value : null);

function weeklySlots(value: unknown): WeeklySlot[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const slot = obj(item);
    const weekday = num(slot.weekday);
    const startMinute = num(slot.startMinute);
    return weekday && startMinute !== null ? [{ weekday, startMinute }] : [];
  });
}

function Clause({ index, title, children }: { index: number; title: string; children: ReactNode }) {
  return (
    <section className="grid gap-xs border-t border-rule pt-sm sm:grid-cols-[2.5rem_1fr]">
      <span aria-hidden="true" className="tabular text-body-sm text-gold-ink">
        {String(index).padStart(2, '0')}
      </span>
      <div className="space-y-xs">
        <h3 className="text-body font-medium text-ink-1">{title}</h3>
        <div className="space-y-xs text-body-sm text-ink-2">{children}</div>
      </div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-md">
      <dt className="text-ink-3">{label}</dt>
      <dd className="text-end text-ink-1">{value}</dd>
    </div>
  );
}

/**
 * The agreement snapshot both parties accept (PRD §8, AC-11), laid out as
 * numbered clauses. Labels are translated; the recorded policy sentences are
 * shown exactly as stored, in English. Also renders a preview (no booking
 * yet), where the payment due time is still open.
 */
export function AgreementTerms({
  agreement,
  viewerTimezone,
}: {
  agreement: Pick<AgreementView, 'terms' | 'version'>;
  viewerTimezone: string;
}) {
  const t = useTranslations('learner.agreement');
  const tEnums = useTranslations('enums');
  const locale = useLocale();
  const format = useFormatter();
  const terms = agreement.terms;
  const parties = obj(terms.parties);
  const course = obj(terms.course);
  const schedule = obj(terms.schedule);
  const fees = obj(terms.fees);
  const validity = obj(terms.validity);
  const payment = obj(terms.payment);
  const cancellation = obj(terms.cancellation);
  const missed = obj(terms.missedClasses);
  const policy = obj(terms.policy);
  const document = obj(terms.document);
  // The published wording for this version, in the reader's language when there is one.
  const wording = obj(locale === 'ur' && document.ur ? document.ur : document.en);
  const wordingLang = locale === 'ur' && document.ur ? 'ur' : 'en';
  const zone = str(schedule.timezone) ?? viewerTimezone;
  const z = zoned(format, viewerTimezone);
  const currency = str(fees.currency) ?? 'PKR';
  const starts = Array.isArray(schedule.sessionStarts)
    ? schedule.sessionStarts.filter((s): s is string => typeof s === 'string')
    : [];
  const slots = weeklySlots(schedule.weeklySlots);
  const specialization = str(course.specialization);
  const level = str(course.level);
  const recorded = (text: string | null) =>
    text ? (
      <p lang="en" dir="ltr" className="text-start">
        {text}
      </p>
    ) : null;

  return (
    <article className="space-y-sm">
      {locale !== 'en' && <p className="text-body-sm text-ink-3">{t('englishNote')}</p>}
      <Clause index={1} title={t('parties')}>
        <dl className="space-y-1">
          <Row label={t('ustad')} value={str(obj(parties.ustad).displayName) ?? '—'} />
          <Row label={t('learner')} value={str(obj(parties.learner).fullName) ?? '—'} />
          <Row label={t('payer')} value={str(obj(parties.payer).fullName) ?? '—'} />
        </dl>
      </Clause>
      <Clause index={2} title={t('course')}>
        <dl className="space-y-1">
          <Row
            label={t('course')}
            value={
              specialization &&
              (tEnums.has as (key: string) => boolean)(`specialization.${specialization}`)
                ? tEnums(`specialization.${specialization}` as 'specialization.QAIDA')
                : (specialization ?? '—')
            }
          />
          <Row
            label={t('level')}
            value={
              level && (tEnums.has as (key: string) => boolean)(`level.${level}`)
                ? tEnums(`level.${level}` as 'level.BEGINNER')
                : (level ?? '—')
            }
          />
          <Row label={t('plan')} value={str(course.packageName) ?? '—'} />
        </dl>
      </Clause>
      <Clause index={3} title={t('schedule')}>
        <dl className="space-y-1">
          <Row
            label={t('length')}
            value={t('minutes', { count: num(schedule.durationMinutes) ?? 0 })}
          />
          {num(schedule.sessionsPerPeriod) !== null && slots.length > 0 && (
            <Row
              label={t('perPeriod')}
              value={t('classes', { count: num(schedule.sessionsPerPeriod) ?? 0 })}
            />
          )}
        </dl>
        {slots.length > 0 && (
          <WeeklyLines slots={slots} timezone={zone} viewerTimezone={viewerTimezone} />
        )}
        {starts.length > 0 && (
          <ul className="space-y-0.5 tabular">
            {starts.map((start) => (
              <li key={start}>{z.dateTime(start)}</li>
            ))}
          </ul>
        )}
      </Clause>
      <Clause index={4} title={t('fees')}>
        <dl className="space-y-1 tabular">
          <Row label={t('subtotal')} value={z.money(num(fees.subtotalMinor) ?? 0, currency)} />
          {(num(fees.discountMinor) ?? 0) > 0 && (
            <Row
              label={
                str(fees.couponCode)
                  ? t('couponDiscount', { code: str(fees.couponCode) ?? '' })
                  : t('discount')
              }
              value={`−${z.money(num(fees.discountMinor) ?? 0, currency)}`}
            />
          )}
          <Row
            label={t('total')}
            value={<strong>{z.money(num(fees.totalMinor) ?? 0, currency)}</strong>}
          />
        </dl>
        {recorded(str(fees.renewal))}
      </Clause>
      <Clause index={5} title={t('validity')}>
        <dl className="space-y-1">
          {str(validity.firstSessionOn) && (
            <Row label={t('firstClass')} value={z.calendar(str(validity.firstSessionOn) ?? '')} />
          )}
          {str(validity.periodEndsOn) && (
            <Row label={t('periodEnds')} value={z.calendar(str(validity.periodEndsOn) ?? '')} />
          )}
          <Row
            label={t('renewal')}
            value={validity.autoRenew === true ? t('renewsYes') : t('renewsNo')}
          />
        </dl>
      </Clause>
      <Clause index={6} title={t('payment')}>
        <dl>
          <Row
            label={t('dueBy')}
            value={str(payment.dueBy) ? z.dateTime(str(payment.dueBy) ?? '') : t('dueOnAccept')}
          />
        </dl>
        {recorded(str(payment.terms))}
      </Clause>
      <Clause index={7} title={t('cancellation')}>
        <dl className="space-y-1">
          {num(cancellation.noticeHours) !== null && (
            <Row
              label={t('notice')}
              value={t('hours', { count: num(cancellation.noticeHours) ?? 0 })}
            />
          )}
          {num(policy.rescheduleNoticeHours) !== null && (
            <Row
              label={t('rescheduleNotice')}
              value={t('hours', { count: num(policy.rescheduleNoticeHours) ?? 0 })}
            />
          )}
        </dl>
        {recorded(str(cancellation.terms))}
      </Clause>
      <Clause index={8} title={t('missed')}>
        {num(missed.graceMinutes) !== null && (
          <dl>
            <Row
              label={t('grace')}
              value={t('minutes', { count: num(missed.graceMinutes) ?? 0 })}
            />
          </dl>
        )}
        <dl className="space-y-1">
          {str(missed.studentNoShow) && (
            <Row label={t('studentNoShow')} value={recorded(str(missed.studentNoShow))} />
          )}
          {str(missed.ustadNoShow) && (
            <Row label={t('ustadNoShow')} value={recorded(str(missed.ustadNoShow))} />
          )}
        </dl>
        {recorded(str(missed.interrupted))}
      </Clause>
      <Clause index={9} title={t('monitoring')}>
        {recorded(str(terms.monitoring))}
      </Clause>
      {Object.keys(document).length > 0 && (
        <Clause index={10} title={t('document')}>
          {str(wording.body) ? (
            <div lang={wordingLang} dir="auto" className="space-y-xs">
              {str(wording.title) && <p className="font-medium text-ink-1">{str(wording.title)}</p>}
              <Markdown source={str(wording.body) ?? ''} />
            </div>
          ) : (
            <p>{t('documentMissing')}</p>
          )}
        </Clause>
      )}
      <p className="border-t border-rule pt-sm text-body-sm text-ink-3">
        {t('version', { version: agreement.version })}
      </p>
    </article>
  );
}
