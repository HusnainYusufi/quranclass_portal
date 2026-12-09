'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { changeTeacherStatusAction } from '@/app/[locale]/admin/ustads/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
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
import type { TeacherStatus } from '@/lib/api/types';
import { ReasonDialog } from './reason-dialog';

/**
 * Suspend, reinstate or deactivate an Ustad. Deactivation is final, so it asks
 * twice. Both take effect at once: rooms close, upcoming classes are
 * cancelled, pending requests are declined and families are told.
 */
export function TeacherActions({
  teacherId,
  name,
  status,
}: {
  teacherId: string;
  name: string;
  status: TeacherStatus;
}) {
  const t = useTranslations('review.ustads');
  const tEffect = useTranslations('lifecycle.statusEffects');
  const tCommon = useTranslations('common');
  const problem = useProblemMessage();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const reinstate = () =>
    startTransition(async () => {
      const result = await changeTeacherStatusAction({ teacherId, action: 'reinstate' });
      if (!result.ok) {
        toast.error(problem(result.error));
        return;
      }
      toast.success(t('reinstated', { name }));
      setOpen(false);
    });

  if (status === 'DEACTIVATED') return <span className="text-body-sm text-ink-3">—</span>;

  return (
    <div className="flex flex-wrap justify-end gap-xs">
      {(status === 'ACTIVE' || status === 'PENDING_AGREEMENT') && (
        <ReasonDialog
          trigger={
            <>
              {t('suspend')}
              <span className="sr-only">{name}</span>
            </>
          }
          triggerVariant="outline"
          title={t('suspendTitle', { name })}
          description={tEffect('suspend')}
          label={t('reason')}
          confirm={t('suspendConfirm')}
          done={t('suspended', { name })}
          destructive
          onConfirm={(reason) =>
            changeTeacherStatusAction({ teacherId, action: 'suspend', reason })
          }
        />
      )}
      {status === 'SUSPENDED' && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="outline">
              {t('reinstate')}
              <span className="sr-only">{name}</span>
            </Button>
          </DialogTrigger>
          <DialogContent closeLabel={tCommon('close')} className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{t('reinstateTitle', { name })}</DialogTitle>
              <DialogDescription>{tEffect('reinstate')}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                {tCommon('cancel')}
              </Button>
              <Button onClick={reinstate} disabled={pending}>
                {pending ? t('working') : t('reinstateConfirm')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      <ReasonDialog
        trigger={
          <>
            {t('deactivate')}
            <span className="sr-only">{name}</span>
          </>
        }
        triggerVariant="ghost"
        title={t('deactivateTitle', { name })}
        description={tEffect('deactivate')}
        label={t('reason')}
        confirm={t('deactivateConfirm')}
        done={t('deactivated', { name })}
        destructive
        onConfirm={(reason) =>
          changeTeacherStatusAction({ teacherId, action: 'deactivate', reason })
        }
      />
    </div>
  );
}
