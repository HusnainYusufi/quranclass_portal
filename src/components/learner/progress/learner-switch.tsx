import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import type { LearnerOption } from '../access';

/** Pills to switch between a parent's children (and the student themself). */
export function LearnerSwitch({
  options,
  selected,
  path,
}: {
  options: LearnerOption[];
  selected: string;
  path:
    | '/app/progress'
    | '/app/progress/statement'
    | '/app/certificates'
    | '/app/lessons'
    | '/app/quran';
}) {
  const t = useTranslations('learner.common');
  if (options.length < 2) return null;
  return (
    <nav
      aria-label={t('chooseLearner')}
      className="-mx-1 mb-lg flex gap-xs overflow-x-auto px-1 pb-1"
    >
      {options.map((option) => {
        const active = option.id === selected;
        return (
          <Link
            key={option.id}
            href={{ pathname: path, query: { student: option.id } }}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center rounded-full border px-md text-body-sm transition-colors duration-[250ms] motion-reduce:transition-none',
              active
                ? 'border-green bg-green text-on-green'
                : 'border-rule-strong text-ink-2 hover:border-green hover:text-ink-1',
            )}
          >
            <span dir="auto">{option.self ? t('you') : option.name}</span>
          </Link>
        );
      })}
    </nav>
  );
}
