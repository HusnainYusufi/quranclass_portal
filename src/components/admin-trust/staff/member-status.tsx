'use client';

import { MailIcon, UserCheckIcon, UserXIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { resendInviteAction, setStaffStatusAction } from '@/app/[locale]/admin/staff/actions';
import { ActionDialog } from '@/components/admin-trust/action-dialog';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import type { AccountStatus } from '@/lib/api/admin-staff';

/** Disable or re-enable a staff account, and resend the setup email until they sign in. */
export function MemberStatus({
  memberId,
  name,
  status,
  hasLogin,
  self,
}: {
  memberId: string;
  name: string;
  status: AccountStatus;
  hasLogin: boolean;
  self: boolean;
}) {
  const t = useTranslations('adminTrust.staff');
  const tCommon = useTranslations('adminTrust.common');
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();

  const resend = () =>
    startTransition(async () => {
      const result = await resendInviteAction({ id: memberId });
      if (!result.ok) {
        toast.error(problem(result.error));
        return;
      }
      if (result.data.setupEmailSent) toast.success(t('inviteResent'));
      else toast.warning(t('invitedNoEmail'));
    });

  return (
    <div className="flex flex-col gap-sm">
      {!hasLogin && status === 'ACTIVE' && (
        <Button type="button" variant="outline" disabled={pending} onClick={resend}>
          <MailIcon aria-hidden="true" />
          {pending ? tCommon('working') : t('resendInvite')}
        </Button>
      )}
      {status === 'ACTIVE' && !self && (
        <ActionDialog
          trigger={
            <>
              <UserXIcon aria-hidden="true" />
              {t('disable')}
            </>
          }
          title={t('disableTitle', { name })}
          description={t('disableDescription')}
          confirm={t('disable')}
          done={t('disabled')}
          destructive
          text={{ label: t('reason'), hint: t('reasonHint'), minLength: 3, maxLength: 500 }}
          onConfirm={(reason) => setStaffStatusAction({ id: memberId, action: 'disable', reason })}
        />
      )}
      {status === 'SUSPENDED' && (
        <ActionDialog
          trigger={
            <>
              <UserCheckIcon aria-hidden="true" />
              {t('enable')}
            </>
          }
          title={t('enableTitle', { name })}
          description={t('enableDescription')}
          confirm={t('enable')}
          done={t('enabled')}
          text={{ label: t('reason'), hint: t('reasonHint'), minLength: 3, maxLength: 500 }}
          onConfirm={(reason) => setStaffStatusAction({ id: memberId, action: 'enable', reason })}
        />
      )}
      {self && <p className="text-body-sm text-ink-3">{t('selfHint')}</p>}
    </div>
  );
}
