import type { ComponentProps } from 'react';
import { Link } from '@/i18n/navigation';
import { Button, type ButtonProps } from './button';

type ButtonLinkProps = ComponentProps<typeof Link> & Pick<ButtonProps, 'variant' | 'size'>;

/** A locale-aware link styled as a button. */
export function ButtonLink({ variant, size, className, children, ...props }: ButtonLinkProps) {
  return (
    <Button asChild variant={variant} size={size} className={className}>
      <Link {...props}>{children}</Link>
    </Button>
  );
}
