import type { Problem } from './types';

/** The API answered with an error status. Carries the problem details. */
export class ApiProblemError extends Error {
  readonly problem: Problem;

  constructor(problem: Problem) {
    super(problem.detail ?? problem.title);
    this.name = 'ApiProblemError';
    this.problem = problem;
  }

  get status(): number {
    return this.problem.status;
  }
}

/** The API could not be reached, timed out, or sent something unreadable. */
export class ApiUnavailableError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'ApiUnavailableError';
  }
}

/** A call needs a signed-in user and there is none. */
export class NotSignedInError extends Error {
  constructor() {
    super('Not signed in');
    this.name = 'NotSignedInError';
  }
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiProblemError && error.status === 404;
}

/**
 * A failure in a shape that is safe to send to the browser. `code` is a stable
 * problem code (translated under `problems.*` in the messages); `detail` is the
 * API's English sentence, used only when there is no translation.
 */
export interface ActionError {
  code: string;
  detail?: string;
  /** The problem's `details`, when the API sent any (for example `missing`). */
  details?: Record<string, unknown>;
}

export function toActionError(error: unknown): ActionError {
  if (error instanceof ApiProblemError) {
    return {
      code: error.problem.code ?? (error.status >= 500 ? 'server-error' : 'request-failed'),
      detail: error.problem.detail,
      ...(error.problem.details ? { details: error.problem.details } : {}),
    };
  }
  if (error instanceof ApiUnavailableError) return { code: 'api-unavailable' };
  if (error instanceof NotSignedInError) return { code: 'not-signed-in' };
  return { code: 'unexpected' };
}

/** What a Server Action returns: its data, or a failure the client translates. */
export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: ActionError };
