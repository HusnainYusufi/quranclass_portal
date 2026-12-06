'use client';

import { CalendarClockIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { proposeRescheduleAction } from '@/app/[locale]/app/(learner)/classes/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { SlotPicker } from '../booking/slot-picker';

interface RescheduleDialogProps {
  sessionId: string;
  teacherId: string;
  teacherTimezone: string;
  viewerTimezone: string;
  durationMinutes: number;
  /** "move" for an upcoming class; "replacement" for one the Ustad missed. */
  mode: 'move' | 'replacement';
  ustadName: string;
}

/**
 * Proposes a new time from the Ustad's free times. Nothing moves until the
 * other side accepts; until then the class stays where it is.
 */
export function RescheduleDialog({
  sessionId,
  teacherId,
  teacherTimezone,
  viewerTimezone,
  durationMinutes,
  mode,
  ustadName,
}: RescheduleDialogProps) {
  const t = useTranslations('learner.reschedule');
  const tCommon = useTranslations('common');
  const problem = useProblemMessage();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [slots, setSlots] = useState<string[]>([]);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const proposedStartsAt = slots[0];
    if (!proposedStartsAt) {
      setError(t('pickTime'));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await proposeRescheduleAction({
        sessionId,
        proposedStartsAt,
        reason: reason.trim() || undefined,
      });
      if (!result.ok) {
        setError(problem(result.error));
        if (result.error.code === 'slot-unavailable') setSlots([]);
        return;
      }
      setOpen(false);
      setSlots([]);
      setReason('');
      toast.success(t('sent', { name: ustadName }));
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <CalendarClockIcon aria-hidden="true" />
          {mode === 'move' ? t('open') : t('openReplacement')}
        </Button>
      </DialogTrigger>
      <DialogContent
        closeLabel={tCommon('close')}
        className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl"
      >
        <form onSubmit={submit} noValidate className="space-y-md">
          <DialogHeader>
            <DialogTitle>{mode === 'move' ? t('title') : t('titleReplacement')}</DialogTitle>
            <DialogDescription>
              {mode === 'move'
                ? t('body', { name: ustadName })
                : t('bodyReplacement', { name: ustadName })}
            </DialogDescription>
          </DialogHeader>
          {open && (
            <SlotPicker
              teacherId={teacherId}
              teacherTimezone={teacherTimezone}
              viewerTimezone={viewerTimezone}
              durationMinutes={durationMinutes}
              count={1}
              value={slots}
              onChange={setSlots}
            />
          )}
          <Field id={`${id}-reason`} label={t('reason')} optionalLabel={t('optional')}>
            <Textarea
              id={`${id}-reason`}
              rows={2}
              maxLength={500}
              dir="auto"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </Field>
          {error && (
            <p role="alert" className="text-body-sm text-danger">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {t('keep')}
            </Button>
            <Button type="submit" disabled={pending || slots.length === 0}>
              {pending ? t('sending') : t('submit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
