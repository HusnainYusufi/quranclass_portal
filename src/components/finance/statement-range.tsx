import { DownloadIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PrintPageButton } from './print-page-button';

/**
 * Date range for a statement as a GET form (the URL holds the range), with
 * print and CSV download. Hidden when printing.
 */
export function StatementRange({
  from,
  to,
  csvHref,
}: {
  from: string;
  to: string;
  csvHref: string;
}) {
  const t = useTranslations('finance.statement');
  return (
    <div className="mb-lg flex flex-wrap items-end justify-between gap-sm rounded-2xl border border-rule bg-paper-raised p-md print:hidden">
      <form method="get" className="flex flex-wrap items-end gap-sm">
        <div className="space-y-1.5">
          <Label htmlFor="statement-from" className="text-body-sm text-ink-2">
            {t('from')}
          </Label>
          <Input id="statement-from" name="from" type="date" defaultValue={from} className="w-44" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="statement-to" className="text-body-sm text-ink-2">
            {t('to')}
          </Label>
          <Input id="statement-to" name="to" type="date" defaultValue={to} className="w-44" />
        </div>
        <Button type="submit" variant="outline">
          {t('apply')}
        </Button>
      </form>
      <div className="flex flex-wrap gap-xs">
        <PrintPageButton />
        <a
          href={csvHref}
          className="inline-flex min-h-11 items-center gap-xs rounded-full border border-rule-strong px-md text-body-sm font-medium text-ink-1 hover:bg-paper-sunken"
        >
          <DownloadIcon aria-hidden="true" className="size-4" />
          {t('csv')}
        </a>
      </div>
    </div>
  );
}
