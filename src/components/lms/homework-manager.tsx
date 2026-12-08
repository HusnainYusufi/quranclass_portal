'use client';

import { NotebookPenIcon, PencilIcon, PlusIcon, XIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  cancelHomeworkAction,
  createHomeworkAction,
  updateHomeworkAction,
} from '@/app/[locale]/app/ustad/learning-actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { Assignment } from '@/lib/api/classes';
import {
  LessonFields,
  lessonFieldsFrom,
  lessonFieldsPayload,
  type LessonFieldsState,
  type SurahPick,
} from './lesson-fields';

/**
 * Standalone homework (PRD §13, AC-21): lessons set for a date with no class
 * attached, from a program lesson or by hand. The Ustad creates, edits and
 * cancels them; the learner sees them on their Lessons page.
 */
export function HomeworkManager({
  studentId,
  items,
  surahs,
  today,
}: {
  studentId: string;
  items: Assignment[];
  surahs: SurahPick[];
  /** The Ustad's today, `YYYY-MM-DD`: the default date. */
  today: string;
}) {
  const t = useTranslations('lms.homework');
  const tType = useTranslations('classEnums.lessonType');
  const format = useFormatter();
  const problem = useProblemMessage();
  const [editing, setEditing] = useState<Assignment | 'new' | null>(null);
  const [cancelling, startCancel] = useTransition();
  const day = (iso: string) =>
    format.dateTime(new Date(`${iso.slice(0, 10)}T12:00:00Z`), {
      dateStyle: 'medium',
      timeZone: 'UTC',
    });

  const cancel = (item: Assignment) =>
    startCancel(async () => {
      const result = await cancelHomeworkAction({ assignmentId: item.id });
      if (result.ok) toast.success(t('cancelled'));
      else toast.error(problem(result.error));
    });

  return (
    <section
      aria-labelledby="homework-title"
      className="rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
    >
      <div className="mb-sm flex flex-wrap items-center justify-between gap-sm">
        <h2 id="homework-title" className="headline text-h3">
          {t('title')}
        </h2>
        <Button size="sm" onClick={() => setEditing('new')}>
          <PlusIcon aria-hidden="true" />
          {t('add')}
        </Button>
      </div>
      {items.length === 0 ? (
        <p className="text-body-sm text-ink-3">{t('empty')}</p>
      ) : (
        <ul className="divide-y divide-rule">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-start justify-between gap-sm py-xs text-body-sm"
            >
              <span className="flex min-w-0 gap-xs">
                <NotebookPenIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-green" />
                <span className="min-w-0">
                  <span className="block font-medium text-ink-1">
                    {tType(item.lessonType)}
                    <span className="font-normal text-ink-3"> · {day(item.assignedFor)}</span>
                  </span>
                  <span className="block text-ink-2" dir="auto">
                    {describe(item, t)}
                  </span>
                  {item.instructions && (
                    <span className="block text-ink-3" dir="auto">
                      {item.instructions}
                    </span>
                  )}
                </span>
              </span>
              <span className="flex shrink-0 gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t('edit')}
                  onClick={() => setEditing(item)}
                >
                  <PencilIcon aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t('cancel')}
                  disabled={cancelling}
                  onClick={() => cancel(item)}
                >
                  <XIcon aria-hidden="true" />
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent
          closeLabel={t('close')}
          className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
        >
          <DialogHeader>
            <DialogTitle>{editing === 'new' ? t('addTitle') : t('editTitle')}</DialogTitle>
            <DialogDescription>{t('dialogBody')}</DialogDescription>
          </DialogHeader>
          {editing !== null && (
            <HomeworkForm
              key={editing === 'new' ? 'new' : editing.id}
              studentId={studentId}
              initial={editing === 'new' ? null : editing}
              surahs={surahs}
              today={today}
              onDone={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

export function describe(item: Assignment, t: ReturnType<typeof useTranslations<'lms.homework'>>) {
  const parts = [
    item.curriculumTitle && item.lessonSequence
      ? t('programLesson', { program: item.curriculumTitle, n: item.lessonSequence })
      : item.lessonTitle,
    item.surahName && item.fromAyah && item.toAyah
      ? t('range', { surah: item.surahName, from: item.fromAyah, to: item.toAyah })
      : null,
    item.qaidaLesson ? t('qaidaLesson', { n: item.qaidaLesson }) : null,
    item.page ? t('page', { page: item.page }) : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : '—';
}

function HomeworkForm({
  studentId,
  initial,
  surahs,
  today,
  onDone,
}: {
  studentId: string;
  initial: Assignment | null;
  surahs: SurahPick[];
  today: string;
  onDone: () => void;
}) {
  const t = useTranslations('lms.homework');
  const tFields = useTranslations('lms.lessonFields');
  const problem = useProblemMessage();
  const [form, setForm] = useState<LessonFieldsState>(() => lessonFieldsFrom(initial));
  const [date, setDate] = useState(initial?.assignedFor.slice(0, 10) ?? today);
  const [fieldError, setFieldError] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(undefined);
    const built = lessonFieldsPayload(form, surahs, tFields);
    if (!built.ok) {
      setFieldError(built.error);
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setFieldError(t('dateRequired'));
      return;
    }
    startTransition(async () => {
      const result = initial
        ? await updateHomeworkAction({ assignmentId: initial.id, ...built.body, assignedFor: date })
        : await createHomeworkAction({ studentId, ...built.body, assignedFor: date });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(initial ? t('updated') : t('created'));
      onDone();
    });
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-md">
      <Field id="homework-date" label={t('date')}>
        <Input
          id="homework-date"
          type="date"
          dir="ltr"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setFieldError(undefined);
          }}
        />
      </Field>
      <LessonFields
        form={form}
        onChange={(next) => {
          setForm(next);
          setFieldError(undefined);
        }}
        surahs={surahs}
        error={fieldError}
      />
      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-sm">
        <Button type="button" variant="ghost" onClick={onDone}>
          {t('close')}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? t('saving') : t('save')}
        </Button>
      </div>
    </form>
  );
}
