import { BadgeCheckIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

export function VerifiedMark() {
  const t = useTranslations('ustad');
  return (
    <span className="inline-flex items-center gap-1 text-body-sm text-green">
      <BadgeCheckIcon aria-hidden="true" className="size-4" />
      {t('verified')}
    </span>
  );
}
