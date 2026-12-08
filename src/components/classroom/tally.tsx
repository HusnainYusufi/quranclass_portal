'use client';

import { CheckIcon, ExternalLinkIcon, MinusIcon, PlusIcon, XIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { classLessonAction } from '@/app/[locale]/app/ustad/learning-actions';
import { saveAssessmentDraftAction } from '@/app/[locale]/classroom/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Link } from '@/i18n/navigation';
import type { Assessment, MistakeKind } from '@/lib/api/classes';
import { cn } from '@/lib/utils';
import { MISTAKE_KIND_VALUES } from './schemas';

type CounterKey = 'recitationMistakes' | 'tajweedMistakes' | 'hesitations' | 'teacherPrompts';
const COUNTERS: CounterKey[] = [
  'recitationMistakes',
  'tajweedMistakes',
  'hesitations',
  'teacherPrompts',
];
type Counts = Record<CounterKey, number>;
const SAVE_AFTER_MS = 1200;
/** Ayah chips shown at once; a longer lesson range scrolls. */
const MAX_CHIPS = 60;

interface LoggedMistake {
  surahNumber: number;
  ayahNumber: number;
  kind: MistakeKind;
  note: string | null;
}

/** The counter each ayah-level mistake kind also counts towards. */
const COUNTER_FOR: Record<MistakeKind, CounterKey> = {
  RECITATION: 'recitationMistakes',
  TAJWEED: 'tajweedMistakes',
  HESITATION: 'hesitations',
  PROMPT: 'teacherPrompts',
};

interface Range {
  surah: number;
  surahName: string | null;
  from: number;
  to: number;
}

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
  const [mistakes, setMistakes] = useState<LoggedMistake[]>(() =>
    (initial?.mistakes ?? []).map(({ surahNumber, ayahNumber, kind, note }) => ({
      surahNumber,
      ayahNumber,
      kind,
      note,
    })),
  );
  const [kind, setKind] = useState<MistakeKind>('RECITATION');
  const [range, setRange] = useState<Range | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(counts);
  const latestMistakes = useRef(mistakes);
  const tKind = useTranslations('lms.mistakeKind');
  const tAyah = useTranslations('lms.tally');

  useEffect(() => {
    let live = true;
    void classLessonAction({ sessionId }).then((result) => {
      const a = result.ok ? result.data.assignment : null;
      if (live && a?.surahNumber && a.fromAyah && a.toAyah) {
        setRange({ surah: a.surahNumber, surahName: a.surahName, from: a.fromAyah, to: a.toAyah });
      }
    });
    return () => {
      live = false;
    };
  }, [sessionId]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const save = async () => {
    const result = await saveAssessmentDraftAction({
      sessionId,
      ...latest.current,
      mistakes: latestMistakes.current,
    });
    if (result.ok) {
      setState('saved');
      setError(undefined);
    } else {
      setState('error');
      setError(problem(result.error));
    }
  };

  const schedule = () => {
    setState('pending');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), SAVE_AFTER_MS);
  };

  const change = (key: CounterKey, delta: number) => {
    if (locked) return;
    const current = latest.current;
    const next = { ...current, [key]: Math.min(500, Math.max(0, current[key] + delta)) };
    latest.current = next;
    setCounts(next);
    schedule();
  };

  /** Notes a mistake on an ayah and counts it under its kind. */
  const logAyah = (ayahNumber: number) => {
    if (locked || !range || latestMistakes.current.length >= 300) return;
    const next = [
      ...latestMistakes.current,
      { surahNumber: range.surah, ayahNumber, kind, note: null },
    ];
    latestMistakes.current = next;
    setMistakes(next);
    change(COUNTER_FOR[kind], 1);
  };

  const unlog = (index: number) => {
    if (locked) return;
    const removed = latestMistakes.current[index];
    if (!removed) return;
    const next = latestMistakes.current.filter((_, i) => i !== index);
    latestMistakes.current = next;
    setMistakes(next);
    change(COUNTER_FOR[removed.kind], -1);
  };

  const ayahs = range
    ? Array.from(
        { length: Math.min(MAX_CHIPS, range.to - range.from + 1) },
        (_, i) => range.from + i,
      )
    : [];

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
      {range && !locked && (
        <div className="space-y-xs border-t border-rule pt-sm">
          <h3 id="tally-ayah-title" className="text-body-sm font-medium text-ink-1">
            {tAyah('ayahTitle', { surah: range.surahName ?? String(range.surah) })}
          </h3>
          <div role="radiogroup" aria-label={tAyah('kindLabel')} className="flex flex-wrap gap-1">
            {MISTAKE_KIND_VALUES.map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={kind === k}
                onClick={() => setKind(k)}
                className={cn(
                  'min-h-9 rounded-full border px-3 text-label transition-colors duration-[200ms] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40',
                  kind === k
                    ? 'border-green bg-green text-on-green'
                    : 'border-rule-strong text-ink-2 hover:bg-accent',
                )}
              >
                {tKind(k)}
              </button>
            ))}
          </div>
          <ul
            aria-labelledby="tally-ayah-title"
            className="flex max-h-40 flex-wrap gap-1 overflow-y-auto"
            dir="ltr"
          >
            {ayahs.map((n) => (
              <li key={n}>
                <button
                  type="button"
                  onClick={() => logAyah(n)}
                  aria-label={tAyah('logAyah', { ayah: n, kind: tKind(kind) })}
                  className="size-10 rounded-lg border border-rule tabular text-body-sm text-ink-1 transition-colors duration-[200ms] outline-none hover:border-green hover:bg-green-tint focus-visible:ring-[3px] focus-visible:ring-ring/40"
                >
                  {n}
                </button>
              </li>
            ))}
          </ul>
          <p className="text-label text-ink-3">{tAyah('ayahHint')}</p>
        </div>
      )}
      {mistakes.length > 0 && (
        <ul className="flex flex-wrap gap-1" aria-label={tAyah('loggedLabel')}>
          {mistakes.map((m, index) => (
            <li
              key={`${m.surahNumber}-${m.ayahNumber}-${index}`}
              className="inline-flex items-center gap-1 rounded-full bg-paper-sunken ps-2.5 text-label text-ink-2"
            >
              {tAyah('logged', { surah: m.surahNumber, ayah: m.ayahNumber, kind: tKind(m.kind) })}
              {!locked && (
                <button
                  type="button"
                  onClick={() => unlog(index)}
                  aria-label={tAyah('unlog', { surah: m.surahNumber, ayah: m.ayahNumber })}
                  className="grid size-8 place-items-center rounded-full outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/40"
                >
                  <XIcon aria-hidden="true" className="size-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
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
