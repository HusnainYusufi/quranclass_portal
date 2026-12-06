import 'server-only';
import { unstable_rethrow } from 'next/navigation';
import { getAuth } from '@/lib/auth/session';
import { serverEnv } from '@/lib/env';
import { ApiProblemError, ApiUnavailableError, NotSignedInError } from './errors';
import type { Problem } from './types';

const DEFAULT_TIMEOUT_MS = 8_000;

type QueryValue = string | number | boolean | undefined | null;

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Serialised as JSON. */
  body?: unknown;
  query?: Record<string, QueryValue>;
  /** `required` sends the signed-in user's access token; `none` sends nothing. */
  auth?: 'required' | 'none';
  timeoutMs?: number;
}

function buildUrl(path: string, query?: Record<string, QueryValue>): URL {
  const base = serverEnv().API_BASE_URL.replace(/\/+$/, '');
  const url = new URL(`${base}/${path.replace(/^\/+/, '')}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

function isProblem(value: unknown): value is Problem {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Problem).title === 'string' &&
    typeof (value as Problem).status === 'number'
  );
}

async function readProblem(response: Response): Promise<Problem> {
  const fallback: Problem = {
    type: 'about:blank',
    title: response.statusText || 'Request failed',
    status: response.status,
  };
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('json')) return fallback;
  try {
    const body: unknown = await response.json();
    return isProblem(body) ? { ...body, type: body.type ?? 'about:blank' } : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Calls the Quran Class API from the server. Throws ApiProblemError for error
 * statuses, ApiUnavailableError when the API cannot be reached, and
 * NotSignedInError when `auth: 'required'` and there is no session.
 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, auth = 'none', timeoutMs = DEFAULT_TIMEOUT_MS } = options;

  const headers = new Headers({ Accept: 'application/json, application/problem+json' });
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  if (auth === 'required') {
    const session = await getAuth();
    if (!session) throw new NotSignedInError();
    headers.set('Authorization', `Bearer ${session.accessToken}`);
  }

  const url = buildUrl(path, query);
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    // Let Next.js handle its own control-flow errors (e.g. an aborted prerender).
    unstable_rethrow(error);
    throw new ApiUnavailableError(`API request failed: ${method} ${url.pathname}`, {
      cause: error,
    });
  }

  if (!response.ok) throw new ApiProblemError(await readProblem(response));
  if (response.status === 204) return undefined as T;

  try {
    return (await response.json()) as T;
  } catch (error) {
    throw new ApiUnavailableError(`API sent an unreadable response: ${method} ${url.pathname}`, {
      cause: error,
    });
  }
}
