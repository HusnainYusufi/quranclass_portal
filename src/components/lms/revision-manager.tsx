'use client';

import { PauseIcon, PlayIcon, PlusIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  createRevisionTrackAction,
  updateRevisionTrackAction,
} from '@/app/[locale]/app/ustad/learning-actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import {
  REVISION_CYCLES,
  REVISION_SCOPES,
  type RevisionCycle,
  type RevisionScope,
  type RevisionTrack,
} from '@/lib/api/lms-shared';
import { DueChip } from './insights';

const DEFAULT_DAYS: Record<RevisionCycle, number> = { SABQI: 1, MANZIL: 7, DOHRAI: 30 };

/**
 * The revision schedule an Ustad keeps for a learner (PRD §13): Juz or Surah
 * tracks in the Sabqi, Manzil or Dohrai cycle with an interval. A passed
 * revision lesson moves the due date on; the Ustad can also reschedule,
 * pause or resume a track here.
 */
export function RevisionManager({
  studentId,
  tracks,
  surahs,
  today,
}: {
  studentId: string;
  tracks: RevisionTrack[];
  surahs: { number: number; transliteration: string }[];
  today: string;
}) {
  const t = useTranslations('lms.revision');
  const format = useFormatter();
  const problem = useProblemMessage();
  const [scope, setScope] = useState<RevisionScope>('JUZ');
  const [reference, setReference] = useState('30');
  const [cycle, setCycle] = useState<RevisionCycle>('MANZIL');
  const [interval, setInterval] = useState(String(DEFAULT_DAYS.MANZIL));
  const [due, setDue] = useState(today);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const day = (iso: string) =>
    format.dateTime(new Date(`${iso}T12:00:00Z`), { dateStyle: 'medium', timeZone: 'UTC' });

  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const ref = Number(reference);
    const days = Number(interval);
    if (!Number.isInteger(ref) || ref < 1 || ref > (scope === 'JUZ' ? 30 : 114)) {
      setError(t('referenceInvalid'));
      return;
    }
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      setError(t('intervalInvalid'));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await createRevisionTrackAction({
        studentId,
        scope,
        reference: ref,
        cycle,
        intervalDays: days,
        nextDueOn: due || undefined,
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('added'));
    });
  };

  const update = (track: RevisionTrack, body: { active?: boolean; nextDueOn?: string }) =>
    startTransition(async () => {
      const result = await updateRevisionTrackAction({ trackId: track.id, ...body });
      if (!result.ok) toast.error(problem(result.error));
      else toast.success(t('updated'));
    });

  return (
    <section
      aria-labelledby="revision-title"
      className="rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
    >
      <h2 id="revision-title" className="mb-sm headline text-h3">
        {t('title')}
      </h2>
      {tracks.length === 0 ? (
        <p className="mb-md text-body-sm text-ink-3">{t('empty')}</p>
      ) : (
        <ul className="mb-md divide-y divide-rule">
          {tracks.map((track) => (
            <li key={track.id} className="flex flex-wrap items-center justify-between gap-sm py-xs">
              <span className="min-w-0 text-body-sm">
                <span className="block text-ink-1">{track.label}</span>
                <span className="block text-ink-3">
                  {t(`cycle.${track.cycle}`)} · {t('every', { count: track.intervalDays })}
                  {track.lastRevisedAt &&
                    ` · ${t('lastRevised', {
                      date: format.dateTime(new Date(track.lastRevisedAt), { dateStyle: 'medium' }),
                    })}`}
                </span>
              </span>
              <span className="flex items-center gap-1">
                {track.active ? (
                  <>
                    <DueChip track={track} />
                    <span className="sr-only">{t('dueOn', { date: day(track.nextDueOn) })}</span>
                    {track.dueState !== 'UPCOMING' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={pending}
                        onClick={() => update(track, { nextDueOn: today })}
                      >
                        {t('resetToday')}
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t('pause', { label: track.label })}
                      disabled={pending}
                      onClick={() => update(track, { active: false })}
                    >
                      <PauseIcon aria-hidden="true" />
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pending}
                    onClick={() => update(track, { active: true, nextDueOn: today })}
                  >
                    <PlayIcon aria-hidden="true" />
                    {t('resume')}
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={add} noValidate className="space-y-sm border-t border-rule pt-md">
        <h3 className="text-body-sm font-medium text-ink-1">{t('addTitle')}</h3>
        <div className="grid gap-sm sm:grid-cols-2 lg:grid-cols-3">
          <Field id="rev-scope" label={t('scopeLabel')}>
            <NativeSelect
              id="rev-scope"
              value={scope}
              onChange={(e) => {
                const next = e.target.value as RevisionScope;
                setScope(next);
                setReference(next === 'JUZ' ? '30' : '1');
              }}
            >
              {REVISION_SCOPES.map((value) => (
                <option key={value} value={value}>
                  {t(`scope.${value}`)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id="rev-ref" label={scope === 'JUZ' ? t('juz') : t('surah')}>
            <NativeSelect
              id="rev-ref"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            >
              {scope === 'JUZ'
                ? Array.from({ length: 30 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {t('juzN', { n })}
                    </option>
                  ))
                : surahs.map((s) => (
                    <option key={s.number} value={s.number}>
                      {s.number}. {s.transliteration}
                    </option>
                  ))}
            </NativeSelect>
          </Field>
          <Field id="rev-cycle" label={t('cycleLabel')}>
            <NativeSelect
              id="rev-cycle"
              value={cycle}
              onChange={(e) => {
                const next = e.target.value as RevisionCycle;
                setCycle(next);
                setInterval(String(DEFAULT_DAYS[next]));
              }}
            >
              {REVISION_CYCLES.map((value) => (
                <option key={value} value={value}>
                  {t(`cycle.${value}`)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id="rev-interval" label={t('intervalLabel')}>
            <Input
              id="rev-interval"
              inputMode="numeric"
              dir="ltr"
              value={interval}
              onChange={(e) => setInterval(e.target.value)}
            />
          </Field>
          <Field id="rev-due" label={t('firstDue')}>
            <Input
              id="rev-due"
              type="date"
              dir="ltr"
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </Field>
          <div className="flex items-end">
            <Button type="submit" disabled={pending} className="w-full">
              <PlusIcon aria-hidden="true" />
              {t('add')}
            </Button>
          </div>
        </div>
        {error && (
          <p role="alert" className="text-body-sm text-danger">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
