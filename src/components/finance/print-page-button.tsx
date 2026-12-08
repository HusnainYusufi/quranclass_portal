'use client';

import { PrinterIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

/** Browser print: the app chrome hides itself, so the page prints or saves as a PDF. */
export function PrintPageButton() {
  const t = useTranslations('finance.print');
  return (
    <Button type="button" variant="outline" onClick={() => window.print()} className="print:hidden">
      <PrinterIcon aria-hidden="true" />
      {t('print')}
    </Button>
  );
}
