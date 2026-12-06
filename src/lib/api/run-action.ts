import 'server-only';
import { refresh } from 'next/cache';
import type { z } from 'zod';
import { toActionError, type ActionResult } from './errors';

/**
 * Validates a Server Action's input, calls the API and maps failures to an
 * ActionResult the client can translate. `refreshPage` re-renders the current
 * page after a change that moves it to another state.
 */
export async function runAction<S extends z.ZodType, T>(
  schema: S,
  input: unknown,
  work: (data: z.output<S>) => Promise<T>,
  options: { refreshPage?: boolean } = {},
): Promise<ActionResult<T>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: { code: 'validation-failed' } };
  try {
    const data = await work(parsed.data);
    if (options.refreshPage) refresh();
    return { ok: true, data };
  } catch (error) {
    return { ok: false, error: toActionError(error) };
  }
}
