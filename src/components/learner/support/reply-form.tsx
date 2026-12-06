'use client';

import { useTranslations } from 'next-intl';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { replyAction } from '@/app/[locale]/app/(account)/support/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FileDrop, type DroppedFile } from '../file-drop';

/** Replies to the support team; a reply on a resolved request reopens it. */
export function ReplyForm({ ticketId, resolved }: { ticketId: string; resolved: boolean }) {
  const t = useTranslations('learner.support');
  const problem = useProblemMessage();
  const id = useId();
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<DroppedFile[]>([]);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!body.trim()) {
      setError(t('bodyRequired'));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await replyAction({
        ticketId,
        body: body.trim(),
        attachmentIds: files.map((file) => file.id),
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      setBody('');
      setFiles([]);
      toast.success(t('replied'));
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-sm">
      <Label htmlFor={`${id}-reply`} className="text-body-sm text-ink-2">
        {t('reply')}
      </Label>
      <Textarea
        id={`${id}-reply`}
        rows={4}
        maxLength={5000}
        dir="auto"
        value={body}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => setBody(event.target.value)}
      />
      <FileDrop
        purpose="TICKET_ATTACHMENT"
        files={files}
        onChange={setFiles}
        max={5}
        label={t('attach')}
        disabled={pending}
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-sm">
        <Button type="submit" disabled={pending}>
          {pending ? t('sending') : t('sendReply')}
        </Button>
        {resolved && <p className="text-body-sm text-ink-3">{t('reopenHint')}</p>}
      </div>
    </form>
  );
}
