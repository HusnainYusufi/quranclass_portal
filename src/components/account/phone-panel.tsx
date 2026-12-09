'use client';

import { CheckIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { PhoneStep } from '@/components/onboarding/phone-step';
import { Button } from '@/components/ui/button';
import { useRouter } from '@/i18n/navigation';

/** The verified mobile number, and changing it with a new code (PRD §5). */
export function PhonePanel({ phone, verified }: { phone: string | null; verified: boolean }) {
  const t = useTranslations('account.phone');
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <div className="space-y-sm">
        <PhoneStep
          initialPhone={phone}
          onVerified={() => {
            toast.success(t('changed'));
            setEditing(false);
            router.refresh();
          }}
        />
        <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
          {t('cancel')}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-sm">
      <p className="text-body text-ink-1">
        {phone ? (
          <span dir="ltr" className="inline-flex items-center gap-1.5 tabular">
            {phone}
            {verified && (
              <span className="inline-flex items-center gap-0.5 text-body-sm text-green">
                <CheckIcon aria-hidden="true" className="size-4" />
                {t('verified')}
              </span>
            )}
          </span>
        ) : (
          <span className="text-ink-3">{t('none')}</span>
        )}
      </p>
      <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
        {phone ? t('change') : t('add')}
      </Button>
    </div>
  );
}
