import { type NextRequest, NextResponse } from 'next/server';
import { getAuth } from '@/lib/auth/session';
import { serverEnv } from '@/lib/env';
import { CSV_KINDS, type CsvKind } from '@/lib/api/finance-shared';

/**
 * Downloads a finance CSV from the API with the visitor's own session, so a
 * plain link works: the payer's statement, the Ustad's earnings statement, or
 * staff reconciliation. The API checks access; this route only forwards.
 */
const PATHS: Record<CsvKind, string> = {
  statement: '/me/statement/csv',
  earnings: '/me/earnings/statement/csv',
  reconciliation: '/admin/finance/reconciliation/csv',
};

const FILE_NAMES: Record<CsvKind, string> = {
  statement: 'statement',
  earnings: 'earnings-statement',
  reconciliation: 'reconciliation',
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const kind = CSV_KINDS.find((k) => k === params.get('kind'));
  if (!kind) return new NextResponse('Unknown export', { status: 404 });
  const session = await getAuth();
  if (!session) return new NextResponse('Sign in first', { status: 401 });

  const query = new URLSearchParams();
  for (const key of ['from', 'to'] as const) {
    const value = params.get(key);
    if (value && ISO_DATE.test(value)) query.set(key, value);
  }
  const account = params.get('paymentAccountId');
  if (kind === 'reconciliation' && account && UUID.test(account)) {
    query.set('paymentAccountId', account);
  }
  const base = serverEnv().API_BASE_URL.replace(/\/+$/, '');
  const suffix = query.size > 0 ? `?${query.toString()}` : '';
  let upstream: Response;
  try {
    upstream = await fetch(`${base}${PATHS[kind]}${suffix}`, {
      headers: { Accept: 'text/csv', Authorization: `Bearer ${session.accessToken}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return new NextResponse('The service did not answer. Try again in a moment.', { status: 502 });
  }
  if (!upstream.ok) {
    return new NextResponse('This export could not be made.', { status: upstream.status });
  }
  const range = [query.get('from'), query.get('to')].filter(Boolean).join('_');
  const name = `${FILE_NAMES[kind]}${range ? `-${range}` : ''}.csv`;
  return new NextResponse(upstream.body, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
