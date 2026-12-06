import { ChevronDownIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/**
 * A styled native <select>. Used on public pages, where filters must work
 * without JavaScript; app screens use the Radix Select.
 */
export function NativeSelect({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <span className="relative block">
      <select
        className={cn(
          'h-11 w-full appearance-none rounded-md border border-input bg-paper-raised ps-3 pe-9 text-body-sm text-foreground',
          'transition-[border-color,box-shadow] duration-[250ms] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDownIcon
        aria-hidden="true"
        className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-ink-3"
      />
    </span>
  );
}
