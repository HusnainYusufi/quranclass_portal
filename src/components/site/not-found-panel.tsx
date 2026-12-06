import { useTranslations } from 'next-intl';
import { Wordmark } from '@/components/brand/wordmark';
import { Girih } from '@/components/ornament/girih';
import { ArrowIcon } from '@/components/ui/arrow-icon';
import { ButtonLink } from '@/components/ui/button-link';

export function NotFoundPanel() {
  const t = useTranslations();
  return (
    <div className="frame relative overflow-hidden rounded-xl bg-paper-raised p-lg sm:p-xl">
      <Girih className="absolute inset-0 size-full [mask-image:radial-gradient(ellipse_at_80%_40%,black,transparent_70%)] text-gold opacity-[0.08]" />
      <div className="relative max-w-[46ch] space-y-md">
        <Wordmark />
        <p className="tabular label-caps text-gold-ink">{t('errors.notFoundCode')}</p>
        <h1 className="headline text-h1">{t('errors.notFoundTitle')}</h1>
        <p className="text-body-lg text-ink-2">{t('errors.notFoundBody')}</p>
        <div className="flex flex-wrap gap-sm pt-xs">
          <ButtonLink href="/">{t('common.home')}</ButtonLink>
          <ButtonLink href="/ustads" variant="outline">
            {t('nav.findUstad')}
            <ArrowIcon />
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
