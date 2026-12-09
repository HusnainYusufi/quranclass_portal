'use client';

import { BookmarkIcon, ChevronLeftIcon, ChevronRightIcon, LocateFixedIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import type { ClassLesson } from '@/lib/api/classes';
import {
  MAX_MUSHAF_PAGE,
  type ReadingPosition,
  type ReadingPositionInput,
} from '@/lib/api/classroom-live-shared';

/** The newer of two positions by `seq`, so late messages never move the reader back. */
export function newerPosition(
  current: ReadingPosition | null,
  next: ReadingPosition | null,
): ReadingPosition | null {
  if (!next) return current;
  if (!current || next.seq > current.seq) return next;
  return current;
}

/** Where the lesson starts, as a first position for the Ustad. */
export function lessonStart(lesson: ClassLesson | null): ReadingPositionInput | null {
  const a = lesson?.assignment;
  if (!a) return null;
  if (a.surahNumber === null && a.page === null && a.juz === null) return null;
  return {
    surahNumber: a.surahNumber,
    ayah: a.surahNumber !== null ? a.fromAyah : null,
    page: a.page,
    juz: a.juz,
  };
}

function Stepper({
  label,
  value,
  min,
  max,
  onChange,
  disabled,
}: {
  label: string;
  value: number | null;
  min: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  const t = useTranslations('classroom.reading');
  const format = useFormatter();
  const current = value ?? min;
  return (
    <div className="flex items-center justify-between gap-sm">
      <span className="text-body-sm text-ink-2">{label}</span>
      <span className="flex items-center gap-1" role="group" aria-label={label}>
        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          disabled={disabled || current <= min}
          onClick={() => onChange(current - 1)}
          aria-label={t('previous', { what: label })}
        >
          <ChevronLeftIcon aria-hidden="true" className="rtl:-scale-x-100" />
        </Button>
        <output className="min-w-12 text-center tabular text-body font-medium text-ink-1">
          {value === null ? '—' : format.number(value)}
        </output>
        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          disabled={disabled || current >= max}
          onClick={() => onChange(value === null ? min : current + 1)}
          aria-label={t('next', { what: label })}
        >
          <ChevronRightIcon aria-hidden="true" className="rtl:-scale-x-100" />
        </Button>
      </span>
    </div>
  );
}

/**
 * The shared reading position (PRD §10): the Ustad leads, moving the ayah or
 * page; the learner follows and sees the same reference light up, or browses
 * freely with a way back. References only: the text stays in each person's
 * own Mushaf.
 */
export function ReadingPositionPanel({
  lesson,
  position,
  lead,
  onLead,
  pending,
}: {
  lesson: ClassLesson | null;
  /** The Ustad's position as last saved or received. */
  position: ReadingPosition | null;
  /** The Ustad leads; the learner follows. */
  lead: boolean;
  onLead?: (next: ReadingPositionInput) => void;
  pending?: boolean;
}) {
  const t = useTranslations('classroom.reading');
  const format = useFormatter();
  const [following, setFollowing] = useState(true);
  const [own, setOwn] = useState<ReadingPositionInput | null>(null);

  const surah = lesson?.surah ?? null;
  const base: ReadingPositionInput | null = position ?? lessonStart(lesson);
  const shown: ReadingPositionInput | null = lead || following ? base : (own ?? base);
  const sameSurah = shown?.surahNumber !== null && shown?.surahNumber === surah?.number;
  const ayahMax = sameSurah && surah ? surah.ayahCount : 286;

  const describe = (value: ReadingPositionInput | null) => {
    if (!value) return t('notStarted');
    const parts: string[] = [];
    if (value.surahNumber !== null) {
      const name =
        sameSurah && surah ? surah.transliteration : t('surah', { number: value.surahNumber });
      parts.push(
        value.ayah !== null
          ? t('surahAyah', { surah: name, ayah: format.number(value.ayah) })
          : name,
      );
    }
    if (value.page !== null) parts.push(t('page', { page: format.number(value.page) }));
    if (value.juz !== null) parts.push(t('juz', { juz: format.number(value.juz) }));
    return parts.join(' · ');
  };

  const change = (patch: Partial<ReadingPositionInput>) => {
    const next: ReadingPositionInput = {
      surahNumber: shown?.surahNumber ?? surah?.number ?? null,
      ayah: shown?.ayah ?? null,
      page: shown?.page ?? null,
      juz: shown?.juz ?? null,
      ...patch,
    };
    if (next.ayah !== null && next.surahNumber === null) next.ayah = null;
    if (lead) onLead?.(next);
    else setOwn(next);
  };

  const differs =
    !lead &&
    !following &&
    base !== null &&
    own !== null &&
    (own.ayah !== base.ayah || own.page !== base.page || own.surahNumber !== base.surahNumber);

  return (
    <section
      aria-labelledby="reading-title"
      className="space-y-sm rounded-2xl border border-rule bg-paper-raised p-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <h3 id="reading-title" className="flex items-center gap-2 text-body font-medium">
          <BookmarkIcon aria-hidden="true" className="size-4 text-gold" />
          {lead ? t('leadTitle') : t('followTitle')}
        </h3>
        {!lead && (
          <label className="flex items-center gap-xs text-body-sm text-ink-2">
            <Switch
              checked={following}
              onCheckedChange={(on) => {
                setFollowing(on);
                if (!on) setOwn(base);
              }}
            />
            {t('follow')}
          </label>
        )}
      </div>

      <p
        className="text-body-lg text-ink-1"
        aria-live={lead ? 'off' : following ? 'polite' : 'off'}
        aria-atomic="true"
      >
        {describe(shown)}
      </p>

      {(lead || !following) && (
        <div className="space-y-xs">
          {(shown?.surahNumber ?? surah?.number ?? null) !== null && (
            <Stepper
              label={t('ayah')}
              value={shown?.ayah ?? null}
              min={1}
              max={ayahMax}
              onChange={(ayah) => change({ ayah })}
              disabled={pending}
            />
          )}
          <Stepper
            label={t('pageLabel')}
            value={shown?.page ?? null}
            min={1}
            max={MAX_MUSHAF_PAGE}
            onChange={(page) => change({ page })}
            disabled={pending}
          />
        </div>
      )}

      {lead && (
        <p className="text-label text-ink-3">{position ? t('leadShared') : t('leadHint')}</p>
      )}
      {differs && base && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setFollowing(true);
            setOwn(null);
          }}
        >
          <LocateFixedIcon aria-hidden="true" />
          {t('jump', { where: describe(base) })}
        </Button>
      )}
    </section>
  );
}
