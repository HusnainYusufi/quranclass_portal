import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import { StarMark } from './star-mark';

interface WordmarkProps {
  href?: string;
  className?: string;
}

/** Star mark and name. The name follows the UI language ("Quran Class" / "قرآن کلاس"). */
export function Wordmark({ href = '/', className }: WordmarkProps) {
  const t = useTranslations('common');
  return (
    <Link
      href={href}
      className={cn(
        'group inline-flex shrink-0 items-center gap-2.5 rounded-sm whitespace-nowrap text-ink-1',
        className,
      )}
      aria-label={t('homeLabel')}
    >
      <StarMark className="size-7 text-gold transition-transform duration-700 ease-out group-hover:rotate-45 motion-reduce:transition-none" />
      <span className="headline text-[1.3125rem] leading-none tracking-[-0.03em]">
        {t('brand')}
      </span>
    </Link>
  );
}
