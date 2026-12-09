'use client';

import { useId, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { complaintOutcomeAction } from '@/app/[locale]/admin/reports/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type Outcome = 'VERIFIED' | 'NOT_VERIFIED';

export interface ComplaintOutcomeLabels {
  intro: string;
  verified: string;
  notVerified: string;
  note: string;
  noteHint: string;
  save: string;
  clear: string;
  saved: string;
  current: string | null;
}

/**
 * Staff finding on a complaint: verified or not, with what it rests on.
 * Verified findings lower the Ustad's internal quality score. Labels come
 * from the server page.
 */
export function ComplaintOutcomeForm({
  ticketId,
  outcome,
  note,
  labels,
}: {
  ticketId: string;
  outcome: Outcome | null;
  note: string | null;
  labels: ComplaintOutcomeLabels;
}) {
  const id = useId();
  const problem = useProblemMessage();
  const [choice, setChoice] = useState<Outcome | null>(outcome);
  const [text, setText] = useState(note ?? '');
  const [pending, startTransition] = useTransition();

  const send = (next: Outcome | null) =>
    startTransition(async () => {
      const result = await complaintOutcomeAction({ ticketId, outcome: next, note: text });
      if (!result.ok) {
        toast.error(problem(result.error));
        return;
      }
      if (next === null) {
        setChoice(null);
        setText('');
      }
      toast.success(labels.saved);
    });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    send(choice);
  };

  return (
    <form onSubmit={submit} className="space-y-sm" aria-busy={pending || undefined}>
      <p className="text-body-sm text-ink-3">{labels.current ?? labels.intro}</p>
      <fieldset className="flex flex-wrap gap-sm">
        <legend className="sr-only">{labels.intro}</legend>
        {(['VERIFIED', 'NOT_VERIFIED'] as const).map((value) => (
          <label
            key={value}
            className="inline-flex min-h-11 cursor-pointer items-center gap-xs rounded-full border border-rule px-md text-body-sm has-[:checked]:border-green has-[:checked]:bg-green-tint has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/40"
          >
            <input
              type="radio"
              name={`${id}-outcome`}
              value={value}
              checked={choice === value}
              onChange={() => setChoice(value)}
              className="accent-green"
            />
            {value === 'VERIFIED' ? labels.verified : labels.notVerified}
          </label>
        ))}
      </fieldset>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-note`} className="text-body-sm text-ink-2">
          {labels.note}
        </Label>
        <Textarea
          id={`${id}-note`}
          rows={3}
          dir="auto"
          minLength={3}
          maxLength={1000}
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-describedby={`${id}-hint`}
        />
        <p id={`${id}-hint`} className="text-body-sm text-ink-3">
          {labels.noteHint}
        </p>
      </div>
      <div className="flex flex-wrap gap-xs">
        <Button
          type="submit"
          size="sm"
          disabled={pending || choice === null || text.trim().length < 3}
        >
          {labels.save}
        </Button>
        {outcome !== null && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => send(null)}
          >
            {labels.clear}
          </Button>
        )}
      </div>
    </form>
  );
}
