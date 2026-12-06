'use client';

import { type Messages, useTranslations } from 'next-intl';
import type { ActionError } from '@/lib/api/errors';

// Problem codes from the base messages and every part (src/types/i18n.d.ts).
type ProblemCode = keyof Messages['problems'];

/**
 * Turns an action's problem code into a sentence in the visitor's language,
 * falling back to the API's own (English) detail, then a generic message.
 */
export function useProblemMessage(): (error: ActionError) => string {
  const t = useTranslations('problems');
  return (error) => {
    const code = error.code as ProblemCode;
    if (t.has(code)) return t(code);
    return error.detail ?? t('unexpected');
  };
}
