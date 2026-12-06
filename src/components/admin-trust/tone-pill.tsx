import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type Tone = 'new' | 'progress' | 'waiting' | 'good' | 'bad' | 'muted' | 'alert';

const TONE: Record<Tone, string> = {
  new: 'bg-gold-tint text-gold-ink',
  progress: 'bg-green-tint text-green-strong',
  waiting: 'bg-paper-sunken text-ink-2',
  good: 'bg-green text-on-green',
  bad: 'bg-danger/10 text-danger',
  muted: 'bg-paper-sunken text-ink-3',
  alert: 'bg-danger text-destructive-foreground',
};

/** A status chip with a small diamond, matching the admin status badges. */
export function TonePill({
  tone,
  children,
  className,
}: {
  tone: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex min-h-6 items-center gap-1.5 rounded-full px-2.5 text-body-sm font-medium whitespace-nowrap',
        TONE[tone],
        className,
      )}
    >
      <span aria-hidden="true" className="size-1.5 shrink-0 rotate-45 bg-current opacity-70" />
      {children}
    </span>
  );
}
