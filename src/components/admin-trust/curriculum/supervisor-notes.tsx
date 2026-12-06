'use client';

import { LockIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { supervisorNotesAction } from '@/app/[locale]/admin/curriculum/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

/** Staff-only notes on an assessment. The family and the Ustad never see them. */
export function SupervisorNotes({ sessionId, initial }: { sessionId: string; initial: string }) {
  const t = useTranslations('adminTrust.assessments');
  const tCommon = useTranslations('adminTrust.common');
  const problem = useProblemMessage();
  const uid = useId();
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const dirty = value.trim() !== saved.trim();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(undefined);
    startTransition(async () => {
      const result = await supervisorNotesAction({ sessionId, notes: value.trim() });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      setSaved(value.trim());
      toast.success(t('notesSaved'));
    });
  };

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-sm rounded-xl border border-dashed border-gold/60 bg-gold/5 p-md"
    >
      <label
        htmlFor={`${uid}-notes`}
        className="flex items-center gap-1.5 text-body-sm font-medium text-ink-1"
      >
        <LockIcon aria-hidden="true" className="size-4 text-gold-ink" />
        {t('supervisorNotes')}
      </label>
      <p id={`${uid}-hint`} className="text-body-sm text-ink-3">
        {t('supervisorNotesHint')}
      </p>
      <Textarea
        id={`${uid}-notes`}
        dir="auto"
        rows={5}
        maxLength={4000}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-describedby={`${uid}-hint`}
      />
      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" disabled={!dirty || pending}>
          {pending ? tCommon('working') : tCommon('save')}
        </Button>
      </div>
    </form>
  );
}
