'use client';

import { BadgePercentIcon, CheckIcon, SendIcon, ShieldCheckIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from 'react';
import { toast } from 'sonner';
import {
  createBookingAction,
  previewAgreementAction,
  quoteAction,
} from '@/app/[locale]/app/(learner)/book/[teacherId]/actions';
import { AgreementPreviewDialog } from '@/components/scheduling/agreement-preview-dialog';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { UstadPhoto } from '@/components/ustad/ustad-photo';
import { useRouter } from '@/i18n/navigation';
import type { BookingType, QuoteView, WeeklySlot } from '@/lib/api/bookings';
import type { ActionResult } from '@/lib/api/errors';
import { LEARNER_LEVELS, type LearnerLevel, type Specialization } from '@/lib/api/types';
import { cn } from '@/lib/utils';
import { useZoned } from '../use-zoned';
import { weekdayInstant } from './dates';
import { SlotPicker } from './slot-picker';
import { WeeklyPicker } from './weekly-picker';

export interface FlowTeacher {
  id: string;
  displayName: string;
  photoUrl: string | null;
  headline: string | null;
  specializations: Specialization[];
  timezone: string;
}

export interface FlowPackage {
  id: string;
  key: string;
  name: string;
  nameUr: string | null;
  description: string | null;
  descriptionUr: string | null;
  type: BookingType;
  sessionsPerWeek: number;
  durationMinutes: number;
  sessionCount: number;
}

export interface FlowLearner {
  /** Null for the signed-in student themself (the API's default learner). */
  studentId: string | null;
  name: string;
  self: boolean;
  specialization: Specialization | null;
  level: LearnerLevel | null;
}

interface BookingFlowProps {
  teacher: FlowTeacher;
  packages: FlowPackage[];
  learners: FlowLearner[];
  viewerTimezone: string;
  /** Today in the viewer's zone, YYYY-MM-DD. */
  today: string;
  initialPackageId: string | null;
  /** Shown in place of the learner step when the parent has no child yet. */
  addChild?: ReactNode;
}

type QuoteState = { key: string; result: ActionResult<QuoteView> };

function Step({
  index,
  title,
  hint,
  children,
  id,
}: {
  index: number;
  title: string;
  hint?: string;
  children: ReactNode;
  id: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className="grid gap-sm border-t border-rule pt-lg sm:grid-cols-[3.5rem_1fr] sm:gap-md"
    >
      <span aria-hidden="true" className="headline tabular text-h2 leading-none text-gold-ink">
        {String(index).padStart(2, '0')}
      </span>
      <div className="min-w-0 space-y-md">
        <div className="space-y-1">
          <h2 id={id} className="headline text-h3">
            {title}
          </h2>
          {hint && <p className="max-w-[60ch] text-body-sm text-ink-3">{hint}</p>}
        </div>
        {children}
      </div>
    </section>
  );
}

/**
 * The booking request (PRD §8): who learns, what, which plan and when. The
 * price comes from the API's quote, never from the browser. Sending creates a
 * request the Ustad accepts before anything is paid.
 */
export function BookingFlow({
  teacher,
  packages,
  learners,
  viewerTimezone,
  today,
  initialPackageId,
  addChild,
}: BookingFlowProps) {
  const t = useTranslations('learner.book');
  const tEnums = useTranslations('enums');
  const tScheduling = useTranslations('scheduling.preview');
  const locale = useLocale();
  const router = useRouter();
  const problem = useProblemMessage();
  const z = useZoned(viewerTimezone);
  const baseId = useId();

  const [learnerIndex, setLearnerIndex] = useState(0);
  const learner = learners[learnerIndex] ?? null;
  const offered = teacher.specializations;
  const preferred =
    learner?.specialization && offered.includes(learner.specialization)
      ? learner.specialization
      : (offered[0] ?? null);
  const [specialization, setSpecialization] = useState<Specialization | null>(preferred);
  const [level, setLevel] = useState<LearnerLevel | ''>(learner?.level ?? '');
  const [packageId, setPackageId] = useState<string | null>(
    packages.some((p) => p.id === initialPackageId) ? initialPackageId : null,
  );
  const pkg = packages.find((p) => p.id === packageId) ?? null;
  const monthly = pkg?.type === 'MONTHLY';
  const [times, setTimes] = useState<string[]>([]);
  const [startDate, setStartDate] = useState(today);
  const [weekly, setWeekly] = useState<WeeklySlot[]>([]);
  const [slotsVersion, setSlotsVersion] = useState(0);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const attempt = useRef<{ signature: string; key: string } | null>(null);

  // The quote follows the learner, the package and the applied coupon.
  const quoteKey = pkg
    ? JSON.stringify({
        teacherId: teacher.id,
        packageId: pkg.id,
        studentId: learner?.studentId ?? undefined,
        couponCode: coupon ?? undefined,
      })
    : null;
  const [quoteState, setQuoteState] = useState<QuoteState | null>(null);
  useEffect(() => {
    if (!quoteKey) return;
    let live = true;
    void quoteAction(JSON.parse(quoteKey)).then((result) => {
      if (live) setQuoteState({ key: quoteKey, result });
    });
    return () => {
      live = false;
    };
  }, [quoteKey]);
  const quote = quoteKey && quoteState?.key === quoteKey ? quoteState.result : null;
  const priced = quote?.ok ? quote.data : null;
  const couponValid = priced?.coupon?.valid === true;

  const count = priced?.sessionCount ?? pkg?.sessionCount ?? 1;
  const timesReady = monthly
    ? Boolean(pkg) && weekly.length === pkg?.sessionsPerWeek && Boolean(startDate)
    : times.length === count;
  const ready = Boolean(learner && specialization && pkg && priced && timesReady);

  const chooseLearner = (index: number) => {
    const next = learners[index];
    setLearnerIndex(index);
    if (next?.specialization && offered.includes(next.specialization)) {
      setSpecialization(next.specialization);
    }
    setLevel(next?.level ?? '');
    setError(undefined);
  };

  const choosePackage = (id: string) => {
    setPackageId(id);
    setTimes([]);
    setWeekly([]);
    setError(undefined);
  };

  const packageName = (p: { name: string; nameUr: string | null }) =>
    locale === 'ur' && p.nameUr ? p.nameUr : p.name;
  const packageDescription = (p: FlowPackage) =>
    locale === 'ur' && p.descriptionUr ? p.descriptionUr : p.description;
  const weekdayName = (weekday: number) =>
    z.calendar(weekdayInstant(weekday).toISOString().slice(0, 10), { weekday: 'long' });

  /** The request as it would be sent; the agreement preview reads the same body. */
  const requestBody = () => {
    if (!learner || !specialization || !pkg || !ready) return null;
    return {
      teacherId: teacher.id,
      packageId: pkg.id,
      ...(learner.studentId ? { studentId: learner.studentId } : {}),
      specialization,
      ...(level ? { level } : {}),
      timezone: viewerTimezone,
      ...(monthly ? { startDate, weeklySlots: weekly } : { sessionStarts: times }),
      ...(couponValid && coupon ? { couponCode: coupon } : {}),
      ...(message.trim() ? { message: message.trim() } : {}),
    };
  };

  const submit = () => {
    const body = requestBody();
    if (!body) return;
    setError(undefined);
    const signature = JSON.stringify(body);
    if (attempt.current?.signature !== signature) {
      attempt.current = { signature, key: crypto.randomUUID() };
    }
    const idempotencyKey = attempt.current.key;
    startTransition(async () => {
      const result = await createBookingAction({ ...body, idempotencyKey });
      if (result.ok) {
        toast.success(t('sent', { name: teacher.displayName }));
        router.push(`/app/bookings/requests/${result.data.id}`);
        return;
      }
      const { code, details } = result.error;
      if (code === 'slot-unavailable') {
        const taken = typeof details?.startsAt === 'string' ? details.startsAt : null;
        if (taken && !monthly) setTimes((current) => current.filter((slot) => slot !== taken));
        setSlotsVersion((v) => v + 1);
        setError(taken ? t('slotTakenAt', { time: z.dateTime(taken) }) : problem(result.error));
        return;
      }
      if (code === 'too-soon' || code === 'outside-availability') setSlotsVersion((v) => v + 1);
      setError(problem(result.error));
    });
  };

  const couponMessage = (() => {
    if (!coupon || !priced?.coupon) return null;
    if (priced.coupon.valid) {
      return t('couponApplied', {
        code: priced.coupon.code,
        amount: z.money(priced.discountMinor),
      });
    }
    const reason = priced.coupon.reason ?? 'not-found';
    return (t.has as (key: string) => boolean)(`couponReason.${reason}`)
      ? t(`couponReason.${reason}` as 'couponReason.not-found')
      : t('couponReason.not-found');
  })();

  return (
    <div className="grid gap-xl lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="space-y-xl">
        <Step index={1} id={`${baseId}-who`} title={t('whoTitle')} hint={t('whoHint')}>
          {learners.length === 0 ? (
            addChild
          ) : (
            <div className="space-y-md">
              {learners.length > 1 && (
                <fieldset className="space-y-xs">
                  <legend className="mb-xs text-body-sm text-ink-2">{t('learner')}</legend>
                  <div className="flex flex-wrap gap-xs">
                    {learners.map((option, index) => (
                      <label
                        key={option.studentId ?? 'self'}
                        className={cn(
                          'flex min-h-11 cursor-pointer items-center gap-sm rounded-lg border px-md text-body-sm transition-colors duration-[250ms]',
                          'has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/40',
                          learnerIndex === index
                            ? 'border-green bg-green-tint text-ink-1'
                            : 'border-rule-strong text-ink-2 hover:border-ink-3',
                        )}
                      >
                        <input
                          type="radio"
                          name={`${baseId}-learner`}
                          className="sr-only"
                          checked={learnerIndex === index}
                          onChange={() => chooseLearner(index)}
                        />
                        <span dir="auto" className="font-medium">
                          {option.self ? t('you') : option.name}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              <fieldset className="space-y-xs">
                <legend className="mb-xs text-body-sm text-ink-2">{t('course')}</legend>
                <div className="flex flex-wrap gap-xs">
                  {offered.map((option) => (
                    <label
                      key={option}
                      className={cn(
                        'flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border px-md text-body-sm transition-colors duration-[250ms]',
                        'has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/40',
                        specialization === option
                          ? 'border-green bg-green text-on-green'
                          : 'border-rule-strong text-ink-1 hover:border-green',
                      )}
                    >
                      <input
                        type="radio"
                        name={`${baseId}-course`}
                        className="sr-only"
                        checked={specialization === option}
                        onChange={() => setSpecialization(option)}
                      />
                      {specialization === option && (
                        <CheckIcon aria-hidden="true" className="size-4" />
                      )}
                      {tEnums(`specialization.${option}`)}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="max-w-xs">
                <Field id={`${baseId}-level`} label={t('level')}>
                  <NativeSelect
                    id={`${baseId}-level`}
                    value={level}
                    onChange={(event) => setLevel(event.target.value as LearnerLevel | '')}
                  >
                    <option value="">{t('levelProfile')}</option>
                    {LEARNER_LEVELS.map((option) => (
                      <option key={option} value={option}>
                        {tEnums(`level.${option}`)}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              </div>
            </div>
          )}
        </Step>

        <Step index={2} id={`${baseId}-plan`} title={t('planTitle')} hint={t('planHint')}>
          {packages.length === 0 ? (
            <p className="text-body-sm text-ink-2">{t('noPackages')}</p>
          ) : (
            <div
              role="radiogroup"
              aria-labelledby={`${baseId}-plan`}
              className="grid gap-sm sm:grid-cols-2"
            >
              {packages.map((option) => {
                const selected = option.id === packageId;
                return (
                  <label
                    key={option.id}
                    className={cn(
                      'group relative flex cursor-pointer flex-col gap-xs rounded-xl border p-md transition-[border-color,background-color,box-shadow] duration-[250ms]',
                      'has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/40',
                      selected
                        ? 'border-green bg-green-tint shadow-[inset_0_0_0_1px_var(--green)]'
                        : 'border-rule bg-paper-raised hover:border-ink-3',
                    )}
                  >
                    <input
                      type="radio"
                      name={`${baseId}-package`}
                      className="sr-only"
                      checked={selected}
                      onChange={() => choosePackage(option.id)}
                    />
                    <span className="flex items-start justify-between gap-sm">
                      <span className="text-body font-medium text-ink-1">
                        {packageName(option)}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          'mt-1 grid size-5 shrink-0 place-items-center rounded-full border transition-colors',
                          selected ? 'border-green bg-green text-on-green' : 'border-ink-4',
                        )}
                      >
                        {selected && <CheckIcon className="size-3" />}
                      </span>
                    </span>
                    {packageDescription(option) && (
                      <span className="text-body-sm text-ink-3">{packageDescription(option)}</span>
                    )}
                    <span className="mt-auto flex flex-wrap gap-1.5 pt-xs">
                      {option.type === 'TRIAL' && (
                        <span className="rounded-full bg-gold-tint px-2 py-0.5 text-label text-gold-ink">
                          {t('trialChip')}
                        </span>
                      )}
                      <span className="rounded-full bg-paper-sunken px-2 py-0.5 tabular text-label text-ink-2">
                        {t('minutes', { count: option.durationMinutes })}
                      </span>
                      <span className="rounded-full bg-paper-sunken px-2 py-0.5 tabular text-label text-ink-2">
                        {option.type === 'MONTHLY'
                          ? t('perWeek', { count: option.sessionsPerWeek })
                          : t('classes', { count: option.sessionCount })}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </Step>

        <Step
          index={3}
          id={`${baseId}-when`}
          title={monthly ? t('weeklyTitle') : t('whenTitle')}
          hint={pkg ? undefined : t('whenLocked')}
        >
          {pkg &&
            (monthly ? (
              <WeeklyPicker
                key={`${pkg.id}-${slotsVersion}`}
                teacherId={teacher.id}
                viewerTimezone={viewerTimezone}
                durationMinutes={pkg.durationMinutes}
                sessionsPerWeek={pkg.sessionsPerWeek}
                today={today}
                startDate={startDate}
                onStartDate={setStartDate}
                value={weekly}
                onChange={setWeekly}
              />
            ) : (
              <SlotPicker
                key={`${pkg.id}-${slotsVersion}`}
                teacherId={teacher.id}
                teacherTimezone={teacher.timezone}
                viewerTimezone={viewerTimezone}
                durationMinutes={priced?.durationMinutes ?? pkg.durationMinutes}
                count={count}
                value={times}
                onChange={setTimes}
              />
            ))}
        </Step>

        <Step index={4} id={`${baseId}-note`} title={t('noteTitle')} hint={t('noteHint')}>
          <Field id={`${baseId}-message`} label={t('message')} optionalLabel={t('optional')}>
            <Textarea
              id={`${baseId}-message`}
              rows={4}
              maxLength={1000}
              value={message}
              dir="auto"
              onChange={(event) => setMessage(event.target.value)}
              placeholder={t('messagePlaceholder')}
            />
          </Field>
        </Step>
      </div>

      <aside className="lg:sticky lg:top-6" aria-labelledby={`${baseId}-summary`}>
        <div className="frame space-y-md rounded-xl bg-paper-raised p-md">
          <h2 id={`${baseId}-summary`} className="label-caps text-gold-ink">
            {t('summary')}
          </h2>
          <div className="flex items-center gap-sm">
            <UstadPhoto
              name={teacher.displayName}
              photoUrl={teacher.photoUrl}
              className="size-12"
            />
            <div className="min-w-0">
              <p className="truncate text-body font-medium text-ink-1">{teacher.displayName}</p>
              {teacher.headline && (
                <p className="truncate text-body-sm text-ink-3" dir="auto">
                  {teacher.headline}
                </p>
              )}
            </div>
          </div>

          <dl className="space-y-xs text-body-sm">
            <div className="flex justify-between gap-sm">
              <dt className="text-ink-3">{t('learner')}</dt>
              <dd className="text-end text-ink-1" dir="auto">
                {learner ? (learner.self ? t('you') : learner.name) : '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-sm">
              <dt className="text-ink-3">{t('course')}</dt>
              <dd className="text-end text-ink-1">
                {specialization ? tEnums(`specialization.${specialization}`) : '—'}
              </dd>
            </div>
            <div className="flex justify-between gap-sm">
              <dt className="text-ink-3">{t('plan')}</dt>
              <dd className="text-end text-ink-1">{pkg ? packageName(pkg) : '—'}</dd>
            </div>
            <div className="space-y-1">
              <dt className="text-ink-3">{t('when')}</dt>
              <dd className="text-ink-1">
                {monthly ? (
                  weekly.length > 0 ? (
                    <ul className="space-y-0.5">
                      <li className="text-ink-3">
                        {t('startsOn', { date: z.calendar(startDate) })}
                      </li>
                      {weekly.map((slot) => (
                        <li key={slot.weekday} className="tabular">
                          {weekdayName(slot.weekday)} · {z.clock(slot.startMinute)}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    '—'
                  )
                ) : times.length > 0 ? (
                  <ul className="space-y-0.5 tabular">
                    {times.map((slot) => (
                      <li key={slot}>{z.dateTime(slot)}</li>
                    ))}
                  </ul>
                ) : (
                  '—'
                )}
              </dd>
            </div>
          </dl>

          {pkg && (
            <div className="space-y-xs border-t border-rule pt-sm">
              <form
                className="flex gap-xs"
                onSubmit={(event) => {
                  event.preventDefault();
                  const code = couponInput.trim().toUpperCase();
                  setCoupon(code.length >= 3 ? code : null);
                }}
              >
                <label htmlFor={`${baseId}-coupon`} className="sr-only">
                  {t('coupon')}
                </label>
                <Input
                  id={`${baseId}-coupon`}
                  value={couponInput}
                  onChange={(event) => setCouponInput(event.target.value)}
                  placeholder={t('coupon')}
                  autoComplete="off"
                  dir="ltr"
                  className="uppercase"
                  aria-describedby={couponMessage ? `${baseId}-coupon-status` : undefined}
                />
                <Button type="submit" variant="outline" disabled={!couponInput.trim()}>
                  <BadgePercentIcon aria-hidden="true" />
                  {t('apply')}
                </Button>
              </form>
              {couponMessage && (
                <p
                  id={`${baseId}-coupon-status`}
                  aria-live="polite"
                  className={cn('text-body-sm', couponValid ? 'text-green' : 'text-danger')}
                >
                  {couponMessage}
                  {coupon && (
                    <button
                      type="button"
                      onClick={() => {
                        setCoupon(null);
                        setCouponInput('');
                      }}
                      className="ms-sm text-ink-3 underline underline-offset-4 hover:text-ink-1"
                    >
                      {t('removeCoupon')}
                    </button>
                  )}
                </p>
              )}
            </div>
          )}

          <div className="space-y-1 border-t border-rule pt-sm" aria-live="polite">
            {!pkg ? (
              <p className="text-body-sm text-ink-3">{t('pricePending')}</p>
            ) : !quote ? (
              <div className="space-y-1.5" aria-hidden="true">
                <Skeleton className="block h-4 w-full" />
                <Skeleton className="block h-7 w-2/3" />
              </div>
            ) : !quote.ok ? (
              <p role="alert" className="text-body-sm text-danger">
                {problem(quote.error)}
              </p>
            ) : (
              <dl className="space-y-1 tabular text-body-sm">
                <div className="flex justify-between gap-sm text-ink-2">
                  <dt>
                    {monthly
                      ? t('periodClasses', { count: quote.data.sessionCount })
                      : t('classes', { count: quote.data.sessionCount })}
                  </dt>
                  <dd>{z.money(quote.data.subtotalMinor, quote.data.currency)}</dd>
                </div>
                {quote.data.discountMinor > 0 && (
                  <div className="flex justify-between gap-sm text-green">
                    <dt>{t('discount')}</dt>
                    <dd>−{z.money(quote.data.discountMinor, quote.data.currency)}</dd>
                  </div>
                )}
                <div className="flex items-baseline justify-between gap-sm pt-1">
                  <dt className="text-body text-ink-1">{t('total')}</dt>
                  <dd className="headline text-h3 text-ink-1">
                    {z.money(quote.data.totalMinor, quote.data.currency)}
                  </dd>
                </div>
                {monthly && <p className="text-ink-3">{t('monthlyNote')}</p>}
              </dl>
            )}
          </div>

          {error && (
            <p id={`${baseId}-error`} role="alert" className="text-body-sm text-danger">
              {error}
            </p>
          )}
          <AgreementPreviewDialog
            load={() => previewAgreementAction(requestBody())}
            viewerTimezone={viewerTimezone}
            triggerLabel={tScheduling('trigger')}
            triggerClassName="w-full"
            disabled={!ready}
            description={tScheduling('learnerDescription')}
          />
          <Button
            type="button"
            size="lg"
            className="w-full"
            disabled={!ready || pending}
            onClick={submit}
            aria-describedby={describedBy(baseId, { error })}
          >
            <SendIcon aria-hidden="true" className="rtl:-scale-x-100" />
            {pending ? t('sending') : t('send')}
          </Button>
          <p className="text-body-sm text-ink-3">{t('payLater')}</p>
          <p className="flex gap-sm border-t border-rule pt-sm text-body-sm text-ink-3">
            <ShieldCheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-green" />
            {t('monitoring')}
          </p>
        </div>
      </aside>
    </div>
  );
}
