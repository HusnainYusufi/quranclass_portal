'use client';

import { AwardIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { requestCertificateAction } from '@/app/[locale]/app/ustad/learning-actions';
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
import { CERTIFICATE_KINDS, examKindFor, type HifzExam } from '@/lib/api/lms-shared';
import type { CertificateKind } from '@/lib/api/progress';

/**
 * Asks the academic team to issue a certificate (PRD §15, AC-38). Hifz
 * certificates name the learner's passed Hifz exam of the matching kind; the
 * request then waits for approval by someone other than the requester.
 */
export function CertificateRequest({
  studentId,
  exams,
  size = 'sm',
}: {
  studentId: string;
  /** The learner's Hifz exams; only passed ones are offered. */
  exams: HifzExam[];
  size?: 'sm' | 'default';
}) {
  const t = useTranslations('lms.certRequest');
  const tKind = useTranslations('lms.certificateKind');
  const problem = useProblemMessage();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<CertificateKind>('COURSE_COMPLETION');
  const [title, setTitle] = useState('');
  const [examId, setExamId] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const needed = examKindFor(kind);
  const eligible = exams.filter((exam) => exam.status === 'PASSED' && exam.kind === needed);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (title.trim().length < 3) {
      setError(t('titleRequired'));
      return;
    }
    if (needed && !examId) {
      setError(t('examRequired'));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await requestCertificateAction({
        studentId,
        kind,
        title: title.trim(),
        hifzExamId: needed ? examId : null,
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('sent'));
      setOpen(false);
      setTitle('');
      setExamId('');
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size={size}>
          <AwardIcon aria-hidden="true" />
          {t('open')}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={t('close')} className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('body')}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-md">
          <Field id="cr-kind" label={t('kind')}>
            <NativeSelect
              id="cr-kind"
              value={kind}
              onChange={(e) => {
                setKind(e.target.value as CertificateKind);
                setExamId('');
              }}
            >
              {CERTIFICATE_KINDS.map((value) => (
                <option key={value} value={value}>
                  {tKind(value)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {needed && (
            <Field
              id="cr-exam"
              label={t('exam')}
              hint={eligible.length === 0 ? t('noExam') : undefined}
            >
              <NativeSelect
                id="cr-exam"
                value={examId}
                disabled={eligible.length === 0}
                onChange={(e) => setExamId(e.target.value)}
                aria-describedby={eligible.length === 0 ? 'cr-exam-hint' : undefined}
              >
                <option value="">{t('chooseExam')}</option>
                {eligible.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.kind === 'COMPLETE'
                      ? t('examComplete')
                      : t('examJuz', { juz: exam.juz.join(', ') })}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          )}
          <Field id="cr-title" label={t('certTitle')} hint={t('certTitleHint')}>
            <Input
              id="cr-title"
              dir="auto"
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-describedby="cr-title-hint"
            />
          </Field>
          {error && (
            <p role="alert" className="text-body-sm text-danger">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-sm">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t('close')}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? t('sending') : t('send')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
