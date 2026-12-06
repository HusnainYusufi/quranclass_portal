import { useTranslations } from 'next-intl';
import { Girih } from '@/components/ornament/girih';
import { ArrowIcon } from '@/components/ui/arrow-icon';
import { ButtonLink } from '@/components/ui/button-link';

export function UstadBand() {
  const t = useTranslations('home.ustadBand');
  return (
    <section aria-labelledby="ustad-band-title" className="page-container py-xl">
      <div
        data-theme="dark"
        className="relative overflow-hidden rounded-xl bg-paper p-lg text-ink-1 sm:p-xl"
      >
        <Girih className="absolute inset-0 size-full [mask-image:linear-gradient(to_left,black,transparent_70%)] text-gold opacity-[0.12] rtl:[mask-image:linear-gradient(to_right,black,transparent_70%)]" />
        <div className="relative flex flex-col gap-lg md:flex-row md:items-end md:justify-between">
          <div className="max-w-[48ch] space-y-sm">
            <p className="label-caps text-gold">{t('eyebrow')}</p>
            <h2 id="ustad-band-title" className="headline text-h2">
              {t('title')}
            </h2>
            <p className="text-body-lg text-ink-2">{t('body')}</p>
          </div>
          <ButtonLink href="/become-an-ustad" size="lg">
            {t('cta')}
            <ArrowIcon />
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
