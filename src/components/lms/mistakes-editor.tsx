'use client';

import { PlusIcon, Trash2Icon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { MISTAKE_KIND_VALUES } from '@/components/classroom/schemas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import type { MistakeKind } from '@/lib/api/classes';

export interface MistakeDraft {
  surahNumber: number;
  ayahNumber: number;
  kind: MistakeKind;
  note: string;
}

export interface SurahChoice {
  number: number;
  transliteration: string;
  ayahCount: number;
}

/**
 * Per-ayah mistakes for the assessment (PRD §14): which ayah, what kind and
 * an optional note. The new row starts on the lesson's surah so a teacher
 * types only the ayah number.
 */
export function MistakesEditor({
  value,
  onChange,
  surahs,
  defaultSurah,
  disabled,
}: {
  value: MistakeDraft[];
  onChange: (next: MistakeDraft[]) => void;
  surahs: SurahChoice[];
  defaultSurah: number | null;
  disabled?: boolean;
}) {
  const t = useTranslations('lms.mistakes');
  const tKind = useTranslations('lms.mistakeKind');
  const base = useId();
  const [surah, setSurah] = useState(String(defaultSurah ?? ''));
  const [ayah, setAyah] = useState('');
  const [kind, setKind] = useState<MistakeKind>('RECITATION');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string>();
  const chosen = surahs.find((s) => String(s.number) === (surah || String(defaultSurah ?? '')));
  const surahName = (n: number) => surahs.find((s) => s.number === n)?.transliteration ?? String(n);

  const add = () => {
    const ayahNumber = Number(ayah);
    if (
      !chosen ||
      !Number.isInteger(ayahNumber) ||
      ayahNumber < 1 ||
      ayahNumber > chosen.ayahCount
    ) {
      setError(t('invalid', { max: chosen?.ayahCount ?? 286 }));
      return;
    }
    if (value.length >= 300) {
      setError(t('tooMany'));
      return;
    }
    onChange([...value, { surahNumber: chosen.number, ayahNumber, kind, note: note.trim() }]);
    setAyah('');
    setNote('');
    setError(undefined);
  };

  return (
    <fieldset className="space-y-sm" disabled={disabled}>
      <legend className="text-body-sm font-medium text-ink-1">{t('title')}</legend>
      <p className="text-body-sm text-ink-3">{t('hint')}</p>
      {value.length > 0 && (
        <ul className="divide-y divide-rule rounded-xl border border-rule">
          {value.map((m, index) => (
            <li
              key={`${m.surahNumber}-${m.ayahNumber}-${m.kind}-${index}`}
              className="flex items-center justify-between gap-sm px-sm py-xs text-body-sm"
            >
              <span className="min-w-0">
                <span className="text-ink-1">
                  {t('ref', { surah: surahName(m.surahNumber), ayah: m.ayahNumber })}
                </span>
                <span className="text-ink-3"> · {tKind(m.kind)}</span>
                {m.note && (
                  <span className="block truncate text-ink-3" dir="auto">
                    {m.note}
                  </span>
                )}
              </span>
              {!disabled && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t('remove', {
                    ref: t('ref', { surah: surahName(m.surahNumber), ayah: m.ayahNumber }),
                  })}
                  onClick={() => onChange(value.filter((_, i) => i !== index))}
                >
                  <Trash2Icon aria-hidden="true" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!disabled && (
        <div className="grid gap-sm sm:grid-cols-[2fr_1fr_1.4fr] sm:items-end">
          <div className="space-y-1">
            <label htmlFor={`${base}-surah`} className="text-label text-ink-3">
              {t('surah')}
            </label>
            <NativeSelect
              id={`${base}-surah`}
              value={surah || String(defaultSurah ?? '')}
              onChange={(e) => setSurah(e.target.value)}
            >
              <option value="">{t('chooseSurah')}</option>
              {surahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.transliteration}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <label htmlFor={`${base}-ayah`} className="text-label text-ink-3">
              {t('ayah')}
            </label>
            <Input
              id={`${base}-ayah`}
              inputMode="numeric"
              dir="ltr"
              value={ayah}
              onChange={(e) => setAyah(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  add();
                }
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${base}-error` : undefined}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor={`${base}-kind`} className="text-label text-ink-3">
              {t('kind')}
            </label>
            <NativeSelect
              id={`${base}-kind`}
              value={kind}
              onChange={(e) => setKind(e.target.value as MistakeKind)}
            >
              {MISTAKE_KIND_VALUES.map((k) => (
                <option key={k} value={k}>
                  {tKind(k)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1 sm:col-span-2">
            <label htmlFor={`${base}-note`} className="text-label text-ink-3">
              {t('note')}
            </label>
            <Input
              id={`${base}-note`}
              dir="auto"
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <Button type="button" variant="outline" onClick={add}>
            <PlusIcon aria-hidden="true" />
            {t('add')}
          </Button>
        </div>
      )}
      {error && (
        <p id={`${base}-error`} role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
