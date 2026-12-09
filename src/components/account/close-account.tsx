'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { closeAccountAction } from '@/app/[locale]/app/(account)/settings/actions';
import { signOutAction } from '@/app/actions/sign-out';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { Link } from '@/i18n/navigation';
import type { ClosureCheck } from '@/lib/api/account-shared';

/** Closing one's own account (PRD §5): what blocks it, what closes with it, then sign out. */
export function CloseAccount({ check }: { check: ClosureCheck }) {
  const t = useTranslations('account.close');
  const tCommon = useTranslations('common');
  const problem = useProblemMessage();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  if (!check.allowed) {
    return (
      <div className="space-y-sm">
        <p className="text-body-sm text-ink-2">{t('blockedIntro')}</p>
        <ul className="list-inside list-disc text-body-sm text-ink-2">
          {check.blockers.map((blocker) => (
            <li key={blocker.code}>
              {blocker.code === 'open-bookings'
                ? t('blocker.open-bookings', { count: blocker.count ?? 0 })
                : t(`blocker.${blocker.code}`)}
            </li>
          ))}
        </ul>
        {check.blockers.some((b) => b.code === 'open-bookings') && (
          <Link
            href="/app/bookings"
            className="text-body-sm text-green underline underline-offset-4"
          >
            {t('seeBookings')}
          </Link>
        )}
      </div>
    );
  }

  const submit = () =>
    startTransition(async () => {
      const result = await closeAccountAction(reason);
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      await signOutAction();
    });

  return (
    <div className="space-y-sm">
      <p className="text-body-sm text-ink-2">{t('intro')}</p>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="destructive" size="sm">
            {t('open')}
          </Button>
        </DialogTrigger>
        <DialogContent closeLabel={tCommon('close')} className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('dialogTitle')}</DialogTitle>
            <DialogDescription>{t('dialogBody')}</DialogDescription>
          </DialogHeader>
          {check.childrenToDeactivate.length > 0 && (
            <div className="space-y-xs rounded-lg border border-rule bg-paper-sunken p-sm text-body-sm">
              <p className="text-ink-1">{t('children')}</p>
              <ul className="list-inside list-disc text-ink-2">
                {check.childrenToDeactivate.map((child) => (
                  <li key={child.userId} dir="auto">
                    {child.fullName}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="space-y-1.5">
            <label htmlFor="close-reason" className="text-body-sm text-ink-2">
              {t('reason')} <span className="text-ink-3">({t('optional')})</span>
            </label>
            <Textarea
              id="close-reason"
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <div className="flex gap-sm">
            <Checkbox
              id="close-sure"
              checked={sure}
              onCheckedChange={(checked) => setSure(checked === true)}
              className="mt-1 size-5"
            />
            <label htmlFor="close-sure" className="text-body-sm text-ink-1">
              {t('confirm')}
            </label>
          </div>
          {error && (
            <p role="alert" className="text-body-sm text-danger">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button variant="destructive" disabled={!sure || pending} onClick={submit}>
              {pending ? t('closing') : t('submit')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
