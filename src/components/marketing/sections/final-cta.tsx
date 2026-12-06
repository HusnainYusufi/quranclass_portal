import { useTranslations } from 'next-intl';
import { ArrowIcon } from '@/components/ui/arrow-icon';
import { ButtonLink } from '@/components/ui/button-link';

export function FinalCta() {
  const t = useTranslations('home.finalCta');
  return (
    <section aria-labelledby="final-cta-title" className="page-container py-2xl text-center">
      <h2
        id="final-cta-title"
        data-reveal
        className="mx-auto max-w-[22ch] headline text-h1 text-balance"
      >
        {t('title')}
      </h2>
      <div data-reveal className="mt-lg flex justify-center">
        <ButtonLink href="/ustads" size="lg">
          {t('cta')}
          <ArrowIcon />
        </ButtonLink>
      </div>
    </section>
  );
}
