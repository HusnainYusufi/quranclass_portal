import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * tailwind-merge taught our type and spacing scales (globals.css `--text-*`,
 * `--spacing-*`), so `text-body` is read as a font size and does not knock out
 * a text colour such as `text-primary-foreground`, and `gap-md` replaces `gap-sm`.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['display', 'hero', 'h1', 'h2', 'h3', 'body-lg', 'body', 'body-sm', 'label', 'quran'],
      spacing: ['2xs', 'xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl'],
    },
  },
});

/** Joins class names and resolves Tailwind conflicts (later classes win). */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
