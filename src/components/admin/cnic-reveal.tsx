'use client';

import { EyeIcon, ShieldAlertIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { revealCnicAction } from '@/app/[locale]/admin/applications/actions';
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
import { maskCnic } from '@/lib/format';

/** Shows the CNIC's last four digits; the full number only after a confirmed, audited reveal. */
export function CnicReveal({
  id,
  last4,
  canReveal,
}: {
  id: string;
  last4: string | null;
  canReveal: boolean;
}) {
  const t = useTranslations('review.cnic');
  const tCommon = useTranslations('common');
  const problem = useProblemMessage();
  const [open, setOpen] = useState(false);
  const [cnic, setCnic] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  if (!last4) return <span className="text-ink-3">{t('none')}</span>;

  const reveal = () =>
    startTransition(async () => {
      const result = await revealCnicAction({ id });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      setCnic(maskCnic(result.data.cnic));
      setOpen(false);
    });

  return (
    <span className="inline-flex flex-wrap items-center gap-sm">
      <span dir="ltr" className="tabular text-ink-1">
        {cnic ?? `•••••-••••${last4.slice(0, 3)}-${last4.slice(3)}`}
      </span>
      {!cnic && canReveal && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="outline">
              <EyeIcon aria-hidden="true" />
              {t('reveal')}
            </Button>
          </DialogTrigger>
          <DialogContent closeLabel={tCommon('close')} className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-sm">
                <ShieldAlertIcon aria-hidden="true" className="size-5 text-gold-ink" />
                {t('confirmTitle')}
              </DialogTitle>
              <DialogDescription>{t('confirmBody')}</DialogDescription>
            </DialogHeader>
            {error && (
              <p role="alert" className="text-body-sm text-danger">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                {tCommon('cancel')}
              </Button>
              <Button onClick={reveal} disabled={pending}>
                {pending ? t('revealing') : t('confirm')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </span>
  );
}
