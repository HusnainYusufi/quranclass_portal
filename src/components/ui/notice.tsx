import type { ReactNode } from 'react';
import { Girih } from '@/components/ornament/girih';

interface NoticeProps {
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  tone?: 'calm' | 'problem';
  /** Heading level for the title, to fit the page outline. */
  as?: 'h1' | 'h2' | 'h3';
}

/**
 * Designed empty and error states: a quiet panel with a faint girih behind it,
 * a plain sentence and one way forward.
 */
export function Notice({
  title,
  children,
  actions,
  tone = 'calm',
  as: Heading = 'h2',
}: NoticeProps) {
  return (
    <div
      role={tone === 'problem' ? 'alert' : undefined}
      className="relative overflow-hidden rounded-lg border border-rule bg-paper-raised px-lg py-xl"
    >
      <Girih className="absolute inset-0 size-full [mask-image:linear-gradient(to_left,black,transparent_65%)] text-gold opacity-[0.08] rtl:[mask-image:linear-gradient(to_right,black,transparent_65%)]" />
      <div className="relative max-w-[52ch] space-y-sm">
        <span
          aria-hidden="true"
          className={`block size-2 rotate-45 ${tone === 'problem' ? 'bg-danger' : 'bg-gold'}`}
        />
        <Heading className="headline text-h3">{title}</Heading>
        {children && <div className="text-body text-ink-2">{children}</div>}
        {actions && <div className="flex flex-wrap gap-sm pt-xs">{actions}</div>}
      </div>
    </div>
  );
}
