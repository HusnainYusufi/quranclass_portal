import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** A resting placeholder that breathes slowly (still, with reduced motion). */
function Skeleton({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      data-slot="skeleton"
      aria-hidden="true"
      className={cn(
        'block rounded-sm bg-paper-sunken motion-safe:animate-[breathe_2.4s_ease-in-out_infinite]',
        className,
      )}
      {...props}
    />
  );
}

export { Skeleton };
