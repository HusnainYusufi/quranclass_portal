'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { saveFlagAction } from '@/app/[locale]/admin/settings/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Switch } from '@/components/ui/switch';

/** A feature flag; the change applies platform-wide as soon as it is saved. */
export function FlagSwitch({
  flagKey,
  enabled,
  label,
  description,
  isDefault,
}: {
  flagKey: string;
  enabled: boolean;
  label: string;
  description: string;
  isDefault: boolean;
}) {
  const t = useTranslations('settings');
  const problem = useProblemMessage();
  const [on, setOn] = useState(enabled);
  const [pending, startTransition] = useTransition();
  const id = `flag-${flagKey.replaceAll('.', '-')}`;

  const toggle = (next: boolean) => {
    setOn(next);
    startTransition(async () => {
      const result = await saveFlagAction({ key: flagKey, enabled: next });
      if (!result.ok) {
        setOn(!next);
        toast.error(problem(result.error));
        return;
      }
      toast.success(next ? t('flagOn', { label }) : t('flagOff', { label }));
    });
  };

  return (
    <div className="flex items-start justify-between gap-md py-md">
      <div className="space-y-0.5">
        <label htmlFor={id} className="text-body-sm font-medium text-ink-1">
          {label}
        </label>
        <p id={`${id}-description`} className="text-body-sm text-ink-3">
          {description}
        </p>
        <p className="font-mono text-xs text-ink-4">
          {flagKey}
          {!isDefault && <span className="ms-sm font-sans text-gold-ink">{t('changed')}</span>}
        </p>
      </div>
      <Switch
        id={id}
        checked={on}
        disabled={pending}
        onCheckedChange={toggle}
        aria-describedby={`${id}-description`}
        className="mt-1"
      />
    </div>
  );
}
