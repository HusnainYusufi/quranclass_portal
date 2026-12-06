'use client';

import { CheckIcon, ExternalLinkIcon, MinusIcon, PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { saveAssessmentDraftAction } from '@/app/[locale]/classroom/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Link } from '@/i18n/navigation';
import type { Assessment } from '@/lib/api/classes';
import { cn } from '@/lib/utils';

type CounterKey = 'recitationMistakes' | 'tajweedMistakes' | 'hesitations' | 'teacherPrompts';
const COUNTERS: CounterKey[] = [
  'recitationMistakes',
  'tajweedMistakes',
  'hesitations',
  'teacherPrompts',
];
type Counts = Record<CounterKey, number>;
const SAVE_AFTER_MS = 1200;

/**
 * The Ustad's in-class tally: tap as you listen. Counts are saved as the
 * assessment draft a moment after the last tap, and the full form opens after
 * class. A submitted assessment is shown read-only.
 */
export function Tally({ sessionId, initial }: { sessionId: string; initial: Assessment | null }) {
  const t = useTranslations('classroom.tally');
  const problem = useProblemMessage();
  const locked = initial?.status === 'SUBMITTED';
  const [counts, setCounts] = useState<Counts>({
    recitationMistakes: initial?.recitationMistakes ?? 0,
    tajweedMistakes: initial?.tajweedMistakes ?? 0,
    hesitations: initial?.hesitations ?? 0,
    teacherPrompts: initial?.teacherPrompts ?? 0,
  });
  const [state, setState] = useState<'idle' | 'pending' | 'saved' | 'error'>('idle');
  const [error, setError] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(counts);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const save = async () => {
    const result = await saveAssessmentDraftAction({ sessionId, ...latest.current });
    if (result.ok) {
      setState('saved');
      setError(undefined);
    } else {
      setState('error');
      setError(problem(result.error));
    }
  };

  const change = (key: CounterKey, delta: number) => {
    if (locked) return;
    const current = latest.current;
    const next = { ...current, [key]: Math.min(500, Math.max(0, current[key] + delta)) };
    latest.current = next;
    setCounts(next);
    setState('pending');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), SAVE_AFTER_MS);
  };

  return (
    <section aria-labelledby="tally-title" className="space-y-sm p-md sm:p-lg">
      <header className="flex items-baseline justify-between gap-sm">
        <h2 id="tally-title" className="text-body font-medium text-ink-1">
          {t('title')}
        </h2>
        <p
          className="flex items-center gap-1 text-label text-ink-3"
          role="status"
          aria-live="polite"
        >
          {state === 'pending' && t('saving')}
          {state === 'saved' && (
            <>
              <CheckIcon aria-hidden="true" className="size-3.5 text-ok" />
              {t('saved')}
            </>
          )}
          {locked && t('submitted')}
        </p>
      </header>
      <p className="text-body-sm text-ink-3">{locked ? t('lockedHint') : t('hint')}</p>
      <ul className="grid grid-cols-2 gap-2">
        {COUNTERS.map((key) => (
          <li
            key={key}
            className="flex flex-col gap-2 rounded-xl border border-rule bg-paper-raised p-sm"
          >
            <span id={`tally-${key}`} className="text-body-sm text-ink-2">
              {t(`counters.${key}`)}
            </span>
            <span className="flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => change(key, -1)}
                disabled={locked || counts[key] === 0}
                aria-label={t('decrease', { counter: t(`counters.${key}`) })}
                className="flex size-11 items-center justify-center rounded-full border border-rule-strong text-ink-2 transition-colors duration-[250ms] outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:opacity-40"
              >
                <MinusIcon aria-hidden="true" className="size-4" />
              </button>
              <output
                aria-labelledby={`tally-${key}`}
                aria-live="polite"
                className="min-w-8 text-center tabular text-h3 font-medium text-ink-1"
              >
                {counts[key]}
              </output>
              <button
                type="button"
                onClick={() => change(key, 1)}
                disabled={locked}
                aria-label={t('increase', { counter: t(`counters.${key}`) })}
                className={cn(
                  'flex size-11 items-center justify-center rounded-full bg-green text-on-green transition-colors duration-[250ms] outline-none hover:bg-green-strong focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:opacity-40',
                )}
              >
                <PlusIcon aria-hidden="true" className="size-4" />
              </button>
            </span>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <Link
        href={`/app/ustad/classes/${sessionId}#assessment`}
        target="_blank"
        className="inline-flex min-h-11 items-center gap-1.5 text-body-sm text-green underline decoration-rule-strong underline-offset-4 hover:decoration-green"
      >
        {t('openFull')}
        <ExternalLinkIcon aria-hidden="true" className="size-3.5" />
        <span className="sr-only">{t('newTab')}</span>
      </Link>
    </section>
  );
}
