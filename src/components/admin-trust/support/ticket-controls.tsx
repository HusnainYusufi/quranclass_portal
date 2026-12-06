'use client';

import { useTranslations } from 'next-intl';
import { useId, useTransition } from 'react';
import { toast } from 'sonner';
import { updateTicketAction } from '@/app/[locale]/admin/support/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type TicketPriority,
  type TicketStatus,
} from '@/lib/api/admin-support-shared';

interface ControlsProps {
  ticketId: string;
  status: TicketStatus;
  priority: TicketPriority;
  assigneeId: string | null;
  assigneeName: string | null;
  viewerId: string;
  /** Staff who may take this ticket, from the staff directory; null when it could not load. */
  staff: { id: string; fullName: string }[] | null;
}

/** Status, priority and assignment. Each change saves at once and is audited by the API. */
export function TicketControls({
  ticketId,
  status,
  priority,
  assigneeId,
  assigneeName,
  viewerId,
  staff,
}: ControlsProps) {
  const t = useTranslations('adminTrust.support');
  const tStatus = useTranslations('adminTrust.enums.ticketStatus');
  const tPriority = useTranslations('adminTrust.enums.ticketPriority');
  const problem = useProblemMessage();
  const id = useId();
  const [pending, startTransition] = useTransition();

  const save = (change: {
    status?: TicketStatus;
    priority?: TicketPriority;
    assigneeId?: string | null;
  }) =>
    startTransition(async () => {
      const result = await updateTicketAction({ id: ticketId, ...change });
      if (!result.ok) {
        toast.error(problem(result.error));
        return;
      }
      toast.success(t('saved'));
    });

  const mine = assigneeId === viewerId;

  return (
    <div className="space-y-md" aria-busy={pending || undefined}>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-status`} className="text-body-sm text-ink-2">
          {t('status')}
        </Label>
        <NativeSelect
          id={`${id}-status`}
          value={status}
          disabled={pending}
          onChange={(event) => save({ status: event.target.value as TicketStatus })}
        >
          {TICKET_STATUSES.map((value) => (
            <option key={value} value={value}>
              {tStatus(value)}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-priority`} className="text-body-sm text-ink-2">
          {t('priority')}
        </Label>
        <NativeSelect
          id={`${id}-priority`}
          value={priority}
          disabled={pending}
          onChange={(event) => save({ priority: event.target.value as TicketPriority })}
        >
          {TICKET_PRIORITIES.map((value) => (
            <option key={value} value={value}>
              {tPriority(value)}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1.5">
        {staff ? (
          <>
            <Label htmlFor={`${id}-assignee`} className="text-body-sm text-ink-2">
              {t('assignee')}
            </Label>
            <NativeSelect
              id={`${id}-assignee`}
              value={assigneeId ?? ''}
              disabled={pending}
              onChange={(event) => save({ assigneeId: event.target.value || null })}
            >
              <option value="">{t('unassigned')}</option>
              {assigneeId && !staff.some((member) => member.id === assigneeId) && (
                <option value={assigneeId}>{assigneeName ?? assigneeId}</option>
              )}
              {staff.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.id === viewerId
                    ? t('youName', { name: member.fullName })
                    : member.fullName}
                </option>
              ))}
            </NativeSelect>
          </>
        ) : (
          <>
            <p className="text-body-sm text-ink-2">{t('assignee')}</p>
            <p dir="auto" className="text-body text-ink-1">
              {assigneeId === null
                ? t('unassigned')
                : mine
                  ? t('you')
                  : (assigneeName ?? t('someone'))}
            </p>
          </>
        )}
        <div className="flex flex-wrap gap-xs pt-xs">
          {!mine && (
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => save({ assigneeId: viewerId })}
            >
              {t('assignMe')}
            </Button>
          )}
          {assigneeId !== null && (
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => save({ assigneeId: null })}
            >
              {t('unassign')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
