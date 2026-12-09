'use client';

import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { updateContactMessageAction } from '@/app/[locale]/admin/support/contact/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { ContactStatus } from '@/lib/contact-shared';

interface ContactControlsProps {
  messageId: string;
  status: ContactStatus;
  staffNote: string | null;
}

/** Status buttons and the internal note for one website message. Each save is audited. */
export function ContactControls({ messageId, status, staffNote }: ContactControlsProps) {
  const t = useTranslations('adminTrust.contact');
  const problem = useProblemMessage();
  const id = useId();
  const [note, setNote] = useState(staffNote ?? '');
  const [pending, startTransition] = useTransition();

  const save = (change: { status?: ContactStatus; staffNote?: string | null }) =>
    startTransition(async () => {
      const result = await updateContactMessageAction({ id: messageId, ...change });
      if (!result.ok) {
        toast.error(problem(result.error));
        return;
      }
      toast.success(t('saved'));
    });

  return (
    <div className="space-y-md">
      <div className="flex flex-wrap gap-sm">
        {status !== 'HANDLED' && (
          <Button size="sm" disabled={pending} onClick={() => save({ status: 'HANDLED' })}>
            {t('markHandled')}
          </Button>
        )}
        {status !== 'SPAM' && (
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => save({ status: 'SPAM' })}
          >
            {t('markSpam')}
          </Button>
        )}
        {status !== 'NEW' && (
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => save({ status: 'NEW' })}
          >
            {t('reopen')}
          </Button>
        )}
      </div>
      <form
        className="space-y-sm"
        onSubmit={(event) => {
          event.preventDefault();
          save({ staffNote: note.trim() || null });
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-note`} className="text-body-sm text-ink-2">
            {t('note')}
          </Label>
          <Textarea
            id={`${id}-note`}
            rows={4}
            maxLength={2000}
            dir="auto"
            value={note}
            aria-describedby={`${id}-note-hint`}
            onChange={(event) => setNote(event.target.value)}
          />
          <p id={`${id}-note-hint`} className="text-body-sm text-ink-3">
            {t('noteHint')}
          </p>
        </div>
        <Button
          type="submit"
          size="sm"
          variant="outline"
          disabled={pending || note.trim() === (staffNote ?? '')}
        >
          {t('saveNote')}
        </Button>
      </form>
    </div>
  );
}
