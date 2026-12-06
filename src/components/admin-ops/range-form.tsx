import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/** Report period as a GET form, so the URL holds the state and it works without JavaScript. */
export function RangeForm({
  from,
  to,
  shown,
  children,
}: {
  from: string;
  to: string;
  /** "1 Jan – 6 Dec 2026, Asia/Karachi" as the API resolved it. */
  shown: string;
  /** Extra fields kept with the range, such as a search box. */
  children?: ReactNode;
}) {
  const t = useTranslations('adminOps.reports');
  return (
    <form
      method="get"
      className="mb-lg flex flex-wrap items-end gap-sm rounded-2xl border border-rule bg-paper-raised p-md"
    >
      <fieldset className="flex flex-wrap items-end gap-sm">
        <legend className="sr-only">{t('rangeLabel')}</legend>
        <div className="space-y-1.5">
          <Label htmlFor="range-from" className="text-body-sm text-ink-2">
            {t('from')}
          </Label>
          <Input id="range-from" name="from" type="date" defaultValue={from} className="w-44" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="range-to" className="text-body-sm text-ink-2">
            {t('to')}
          </Label>
          <Input id="range-to" name="to" type="date" defaultValue={to} className="w-44" />
        </div>
      </fieldset>
      {children}
      <Button type="submit" variant="outline">
        {t('apply')}
      </Button>
      <p className="w-full text-body-sm text-ink-3 sm:ms-auto sm:w-auto">{shown}</p>
    </form>
  );
}
