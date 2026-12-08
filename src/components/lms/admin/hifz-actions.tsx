'use client';

import { CalendarPlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  cancelHifzExamAction,
  recordHifzResultsAction,
  scheduleHifzExamAction,
} from '@/app/[locale]/admin/curriculum/lms-actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { HIFZ_EXAM_KINDS, type HifzExam, type HifzExamKind } from '@/lib/api/lms-shared';
import { ReasonDialog } from './reason-dialog';

const ALL_JUZ = Array.from({ length: 30 }, (_, i) => i + 1);

/** Schedules a Hifz exam for one learner with an examiner who may assess (PRD §15). */
export function HifzScheduleDialog({
  studentId,
  examiners,
}: {
  studentId: string;
  examiners: { userId: string; fullName: string }[];
}) {
  const t = useTranslations('lms.admin.hifz');
  const problem = useProblemMessage();
  const base = useId();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<HifzExamKind>('JUZ');
  const [juz, setJuz] = useState<number[]>([]);
  const [when, setWhen] = useState('');
  const [examinerId, setExaminerId] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const toggle = (n: number) =>
    setJuz((current) =>
      current.includes(n) ? current.filter((x) => x !== n) : [...current, n].sort((a, b) => a - b),
    );

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const at = when ? new Date(when) : null;
    if (kind === 'JUZ' && juz.length === 0) return setError(t('juzRequired'));
    if (!at || Number.isNaN(at.getTime()) || at.getTime() <= Date.now())
      return setError(t('whenInvalid'));
    if (!examinerId) return setError(t('examinerRequired'));
    setError(undefined);
    startTransition(async () => {
      const result = await scheduleHifzExamAction({
        studentId,
        kind,
        ...(kind === 'JUZ' ? { juz } : {}),
        scheduledFor: at.toISOString(),
        examinerId,
        notes: notes.trim() || null,
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('scheduled'));
      setOpen(false);
      setJuz([]);
      setWhen('');
      setNotes('');
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <CalendarPlusIcon aria-hidden="true" />
          {t('schedule')}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={t('close')} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('scheduleTitle')}</DialogTitle>
          <DialogDescription>{t('scheduleBody')}</DialogDescription>
        </DialogHeader>
        {examiners.length === 0 ? (
          <p className="text-body-sm text-ink-3">{t('noExaminers')}</p>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-md">
            <Field id={`${base}-kind`} label={t('kind')}>
              <NativeSelect
                id={`${base}-kind`}
                value={kind}
                onChange={(e) => setKind(e.target.value as HifzExamKind)}
              >
                {HIFZ_EXAM_KINDS.map((value) => (
                  <option key={value} value={value}>
                    {t(`kindName.${value}`)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            {kind === 'JUZ' && (
              <fieldset className="space-y-xs">
                <legend className="text-body-sm text-ink-2">{t('juz')}</legend>
                <div className="flex flex-wrap gap-1">
                  {ALL_JUZ.map((n) => (
                    <label
                      key={n}
                      className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg border border-rule tabular text-body-sm has-checked:border-green has-checked:bg-green-tint has-checked:text-green has-focus-visible:ring-[3px] has-focus-visible:ring-ring/40"
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={juz.includes(n)}
                        onChange={() => toggle(n)}
                        aria-label={t('juzN', { n })}
                      />
                      {n}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <Field id={`${base}-when`} label={t('when')} hint={t('whenHint')}>
              <Input
                id={`${base}-when`}
                type="datetime-local"
                dir="ltr"
                value={when}
                onChange={(e) => setWhen(e.target.value)}
                aria-describedby={`${base}-when-hint`}
              />
            </Field>
            <Field id={`${base}-examiner`} label={t('examiner')}>
              <NativeSelect
                id={`${base}-examiner`}
                value={examinerId}
                onChange={(e) => setExaminerId(e.target.value)}
              >
                <option value="">{t('chooseExaminer')}</option>
                {examiners.map((e) => (
                  <option key={e.userId} value={e.userId}>
                    {e.fullName}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field id={`${base}-notes`} label={t('notes')} optionalLabel={t('optional')}>
              <Textarea
                id={`${base}-notes`}
                dir="auto"
                rows={2}
                maxLength={2000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>
            {error && (
              <p role="alert" className="text-body-sm text-danger">
                {error}
              </p>
            )}
            <div className="flex justify-end">
              <Button type="submit" disabled={pending}>
                {pending ? t('scheduling') : t('scheduleSubmit')}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface Row {
  juz: number;
  score: string;
  mistakes: string;
  passed: boolean;
  note: string;
}

const isInt = (value: string, min: number, max: number) =>
  /^\d+$/.test(value) && Number(value) >= min && Number(value) <= max;

/** The examiner's per-Juz results; recording them decides the exam. */
export function HifzResultsForm({ exam }: { exam: HifzExam }) {
  const t = useTranslations('lms.admin.hifz');
  const problem = useProblemMessage();
  const base = useId();
  const juzList = exam.juz.length > 0 ? exam.juz : ALL_JUZ;
  const [rows, setRows] = useState<Row[]>(
    juzList.map((juz) => ({ juz, score: '', mistakes: '0', passed: false, note: '' })),
  );
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const set = (index: number, patch: Partial<Row>) =>
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const bad = rows.find((r) => !isInt(r.score, 0, 100) || !isInt(r.mistakes, 0, 1000));
    if (bad) return setError(t('rowInvalid', { juz: bad.juz }));
    setError(undefined);
    startTransition(async () => {
      const result = await recordHifzResultsAction({
        examId: exam.id,
        results: rows.map((r) => ({
          juz: r.juz,
          score: Number(r.score),
          mistakes: Number(r.mistakes),
          passed: r.passed,
          note: r.note.trim() || null,
        })),
        notes: notes.trim() || null,
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(result.data.status === 'PASSED' ? t('recordedPassed') : t('recordedFailed'));
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-md">
      <div className="overflow-x-auto rounded-xl border border-rule">
        <table className="w-full text-body-sm">
          <caption className="sr-only">{t('resultsCaption')}</caption>
          <thead className="bg-paper-sunken text-start text-label text-ink-3">
            <tr>
              <th scope="col" className="px-sm py-xs text-start">
                {t('juz')}
              </th>
              <th scope="col" className="px-sm py-xs text-start">
                {t('score')}
              </th>
              <th scope="col" className="px-sm py-xs text-start">
                {t('mistakes')}
              </th>
              <th scope="col" className="px-sm py-xs text-start">
                {t('passed')}
              </th>
              <th scope="col" className="px-sm py-xs text-start">
                {t('note')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {rows.map((row, index) => (
              <tr key={row.juz}>
                <th scope="row" className="px-sm py-xs text-start tabular font-medium">
                  {row.juz}
                </th>
                <td className="px-sm py-xs">
                  <Input
                    inputMode="numeric"
                    dir="ltr"
                    className="w-20"
                    value={row.score}
                    onChange={(e) => set(index, { score: e.target.value })}
                    aria-label={t('scoreFor', { juz: row.juz })}
                  />
                </td>
                <td className="px-sm py-xs">
                  <Input
                    inputMode="numeric"
                    dir="ltr"
                    className="w-20"
                    value={row.mistakes}
                    onChange={(e) => set(index, { mistakes: e.target.value })}
                    aria-label={t('mistakesFor', { juz: row.juz })}
                  />
                </td>
                <td className="px-sm py-xs">
                  <input
                    type="checkbox"
                    className="size-5 accent-green"
                    checked={row.passed}
                    onChange={(e) => set(index, { passed: e.target.checked })}
                    aria-label={t('passedFor', { juz: row.juz })}
                  />
                </td>
                <td className="px-sm py-xs">
                  <Input
                    dir="auto"
                    maxLength={500}
                    value={row.note}
                    onChange={(e) => set(index, { note: e.target.value })}
                    aria-label={t('noteFor', { juz: row.juz })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Field id={`${base}-notes`} label={t('overallNotes')} optionalLabel={t('optional')}>
        <Textarea
          id={`${base}-notes`}
          dir="auto"
          rows={3}
          maxLength={4000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </Field>
      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? t('recording') : t('record')}
        </Button>
      </div>
    </form>
  );
}

export function CancelHifzExam({ examId }: { examId: string }) {
  const t = useTranslations('lms.admin.hifz');
  const problem = useProblemMessage();
  return (
    <ReasonDialog
      trigger={
        <Button variant="outline" size="sm">
          {t('cancel')}
        </Button>
      }
      title={t('cancelTitle')}
      description={t('cancelBody')}
      label={t('reason')}
      submitLabel={t('cancelConfirm')}
      pendingLabel={t('cancelling')}
      closeLabel={t('close')}
      requiredMessage={t('reasonRequired')}
      onSubmit={async (reason) => {
        const result = await cancelHifzExamAction({ examId, reason });
        if (!result.ok) return problem(result.error);
        toast.success(t('cancelled'));
        return null;
      }}
    />
  );
}
