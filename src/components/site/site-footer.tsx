import { getTranslations } from 'next-intl/server';
import { Wordmark } from '@/components/brand/wordmark';
import { Link } from '@/i18n/navigation';
import { LEGAL_SLUGS } from '@/lib/legal';

export async function SiteFooter() {
  const t = await getTranslations();
  const columns = [
    {
      title: t('footer.learn'),
      links: [
        { href: '/ustads', label: t('nav.findUstad') },
        { href: '/how-it-works', label: t('site.footer.howItWorks') },
        { href: '/pricing', label: t('site.footer.pricing') },
        { href: '/ustads?trial=true', label: t('footer.freeTrial') },
        { href: '/blog', label: t('footer.blog') },
        { href: '/faq', label: t('footer.faq') },
        { href: '/verify', label: t('footer.verify') },
      ],
    },
    {
      title: t('footer.teach'),
      links: [
        { href: '/become-an-ustad', label: t('nav.becomeUstad') },
        { href: '/legal/teacher-agreement', label: t('legal.teacher-agreement') },
      ],
    },
    {
      title: t('site.footer.company'),
      links: [
        { href: '/about', label: t('site.footer.about') },
        { href: '/help', label: t('site.footer.help') },
        { href: '/contact', label: t('site.footer.contact') },
      ],
    },
    {
      title: t('footer.legal'),
      links: LEGAL_SLUGS.filter((slug) => slug !== 'teacher-agreement').map((slug) => ({
        href: `/legal/${slug}`,
        label: t(`legal.${slug}`),
      })),
    },
  ];

  return (
    <footer className="mt-2xl border-t border-rule">
      <div className="page-container grid gap-xl py-xl sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]">
        <div className="max-w-[34ch] space-y-sm">
          <Wordmark />
          <p className="text-body-sm text-ink-3">{t('footer.tagline')}</p>
        </div>
        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="mb-sm label-caps text-ink-3">{column.title}</h2>
            <ul className="space-y-2">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="rounded-sm text-body-sm text-ink-2 transition-colors duration-[250ms] hover:text-ink-1"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="page-container flex flex-wrap justify-between gap-sm border-t border-rule py-md text-body-sm text-ink-3">
        <p>{t('footer.copyright')}</p>
        <p>{t('footer.disclosure')}</p>
      </div>
    </footer>
  );
}
