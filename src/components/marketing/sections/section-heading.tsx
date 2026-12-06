import { cn } from '@/lib/utils';

interface SectionHeadingProps {
  id: string;
  eyebrow?: string;
  title: string;
  body?: string;
  className?: string;
}

export function SectionHeading({ id, eyebrow, title, body, className }: SectionHeadingProps) {
  return (
    <header data-reveal className={cn('max-w-[58ch] space-y-sm', className)}>
      {eyebrow && <p className="label-caps text-gold-ink">{eyebrow}</p>}
      <h2 id={id} className="headline text-h2 text-balance">
        {title}
      </h2>
      {body && <p className="text-body-lg text-ink-2">{body}</p>}
    </header>
  );
}
