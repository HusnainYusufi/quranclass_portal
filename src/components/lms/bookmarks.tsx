'use client';

import { BookmarkIcon, BookmarkPlusIcon, Trash2Icon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  addBookmarkAction,
  removeBookmarkAction,
} from '@/app/[locale]/app/(learner)/quran/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import type { Bookmark } from '@/lib/api/lms-shared';

/** Toggles a bookmark on one ayah of the reader page. */
export function AyahBookmark({
  studentId,
  surahNumber,
  ayahNumber,
  bookmark,
  label,
}: {
  studentId: string;
  surahNumber: number;
  ayahNumber: number;
  bookmark: Bookmark | null;
  /** "Surah, ayah" for the accessible name. */
  label: string;
}) {
  const t = useTranslations('lms.reader');
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  const toggle = () =>
    startTransition(async () => {
      const result = bookmark
        ? await removeBookmarkAction({ bookmarkId: bookmark.id })
        : await addBookmarkAction({ studentId, surahNumber, ayahNumber });
      if (!result.ok) toast.error(problem(result.error));
    });
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-pressed={bookmark !== null}
      aria-label={bookmark ? t('unbookmark', { ref: label }) : t('bookmark', { ref: label })}
      className="inline-grid size-9 place-items-center rounded-full text-ink-3 transition-colors duration-[200ms] outline-none hover:bg-accent hover:text-green focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:opacity-50 aria-pressed:text-gold-ink"
    >
      <BookmarkIcon aria-hidden="true" className="size-4 [[aria-pressed=true]_&]:fill-current" />
    </button>
  );
}

/** The learner's saved places, with a form to add one by surah and ayah. */
export function BookmarkList({
  studentId,
  bookmarks,
  surahs,
  readerHref,
}: {
  studentId: string;
  bookmarks: Bookmark[];
  surahs: { number: number; transliteration: string; ayahCount: number }[];
  /** Whether a verified edition exists to open a bookmark in. */
  readerHref: ((bookmark: Bookmark) => string) | null;
}) {
  const t = useTranslations('lms.reader');
  const problem = useProblemMessage();
  const [surah, setSurah] = useState('1');
  const [ayah, setAyah] = useState('');
  const [label, setLabel] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const chosen = surahs.find((s) => String(s.number) === surah);

  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const n = Number(ayah);
    if (!chosen || !Number.isInteger(n) || n < 1 || n > chosen.ayahCount) {
      setError(t('ayahInvalid', { max: chosen?.ayahCount ?? 286 }));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await addBookmarkAction({
        studentId,
        surahNumber: chosen.number,
        ayahNumber: n,
        label: label.trim() || null,
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      setAyah('');
      setLabel('');
      toast.success(t('saved'));
    });
  };

  const remove = (bookmark: Bookmark) =>
    startTransition(async () => {
      const result = await removeBookmarkAction({ bookmarkId: bookmark.id });
      if (!result.ok) toast.error(problem(result.error));
    });

  return (
    <div className="space-y-md">
      {bookmarks.length === 0 ? (
        <p className="text-body-sm text-ink-3">{t('bookmarksEmpty')}</p>
      ) : (
        <ul className="divide-y divide-rule">
          {bookmarks.map((b) => {
            const ref = t('ref', { surah: b.surahName, ayah: b.ayahNumber });
            return (
              <li
                key={b.id}
                className="flex items-center justify-between gap-sm py-xs text-body-sm"
              >
                <span className="min-w-0">
                  {readerHref ? (
                    <a
                      href={readerHref(b)}
                      className="text-green underline decoration-rule-strong underline-offset-4 hover:decoration-green"
                    >
                      {ref}
                    </a>
                  ) : (
                    <span className="text-ink-1">{ref}</span>
                  )}
                  {b.label && (
                    <span className="block truncate text-ink-3" dir="auto">
                      {b.label}
                    </span>
                  )}
                </span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t('remove', { ref })}
                  disabled={pending}
                  onClick={() => remove(b)}
                >
                  <Trash2Icon aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={add} noValidate className="space-y-sm border-t border-rule pt-sm">
        <div className="grid gap-sm sm:grid-cols-[2fr_1fr]">
          <Field id="bm-surah" label={t('surah')}>
            <NativeSelect id="bm-surah" value={surah} onChange={(e) => setSurah(e.target.value)}>
              {surahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.transliteration}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id="bm-ayah" label={t('ayah')}>
            <Input
              id="bm-ayah"
              inputMode="numeric"
              dir="ltr"
              value={ayah}
              onChange={(e) => setAyah(e.target.value)}
              aria-invalid={error ? true : undefined}
            />
          </Field>
        </div>
        <Field id="bm-label" label={t('label')}>
          <Input
            id="bm-label"
            dir="auto"
            maxLength={120}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </Field>
        {error && (
          <p role="alert" className="text-body-sm text-danger">
            {error}
          </p>
        )}
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          <BookmarkPlusIcon aria-hidden="true" />
          {t('add')}
        </Button>
      </form>
    </div>
  );
}
