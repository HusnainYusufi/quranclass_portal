import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/**
 * shadcn/ui button, themed by our tokens. On hover-capable devices the primary
 * and outline variants fill from the inline start (a 450ms sweep; still with
 * reduced motion). Sizes keep a 44px target by default (WCAG 2.2).
 */
const buttonVariants = cva(
  [
    'relative isolate inline-flex shrink-0 items-center justify-center gap-2 overflow-hidden rounded-md font-medium whitespace-nowrap select-none',
    'transition-[color,background-color,border-color,box-shadow,opacity] duration-[250ms] ease-out outline-none',
    'focus-visible:ring-[3px] focus-visible:ring-ring/40',
    'disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50',
    'aria-invalid:border-destructive aria-invalid:ring-destructive/20',
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      variant: {
        default: [
          'bg-primary text-primary-foreground',
          'before:absolute before:inset-0 before:-z-10 before:scale-x-0 before:bg-green-strong before:transition-transform before:duration-[450ms] before:ease-out motion-reduce:before:transition-none',
          'ltr:before:origin-right rtl:before:origin-left hover:before:scale-x-100 ltr:hover:before:origin-left rtl:hover:before:origin-right',
        ],
        outline: [
          'border border-rule-strong bg-transparent text-foreground hover:border-primary',
          'before:absolute before:inset-0 before:-z-10 before:scale-x-0 before:bg-accent before:transition-transform before:duration-[450ms] before:ease-out motion-reduce:before:transition-none',
          'ltr:before:origin-right rtl:before:origin-left hover:before:scale-x-100 ltr:hover:before:origin-left rtl:hover:before:origin-right',
        ],
        secondary: 'bg-secondary text-secondary-foreground hover:bg-accent',
        ghost: 'text-ink-2 hover:bg-accent hover:text-foreground',
        link: 'text-primary underline decoration-rule-strong underline-offset-4 hover:decoration-primary',
        destructive:
          'bg-destructive text-destructive-foreground hover:bg-destructive/90 focus-visible:ring-destructive/30',
      },
      size: {
        sm: 'h-9 gap-1.5 px-3 text-sm',
        default: 'min-h-11 px-5 text-body-sm',
        lg: 'min-h-13 px-7 text-body',
        icon: 'size-11',
        'icon-sm': 'size-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

type ButtonProps = ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    /** Render the child element (for example a link) with button styling. */
    asChild?: boolean;
  };

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  type,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button';
  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      type={asChild ? undefined : (type ?? 'button')}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
export type { ButtonProps };
