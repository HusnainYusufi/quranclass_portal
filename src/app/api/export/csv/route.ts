import { type NextRequest, NextResponse } from 'next/server';
import { getAuth } from '@/lib/auth/session';
import { serverEnv } from '@/lib/env';
import { LIST_CSV_KINDS, REPORT_CSV_KINDS, REPORT_FILTER_KEYS } from '@/lib/api/reports-shared';

/**
 * Downloads a staff CSV from the API with the visitor's own session, so a
 * plain link works: any admin report, an admin list export, or a payer's or
 * Ustad's statement. Only whitelisted paths and well-formed filters are
 * forwarded; the API checks permissions and records the export.
 */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID: Record<(typeof REPORT_FILTER_KEYS)[number], RegExp> = {
  from: ISO_DATE,
  to: ISO_DATE,
  teacherId: UUID,
  studentId: UUID,
  packageId: UUID,
  specialization: /^(QAIDA|NAZRA|TAJWEED|HIFZ|REVISION)$/,
  country: /^[A-Za-z]{2}$/,
  q: /^.{2,100}$/u,
  status: /^[A-Z_]{2,40}$/,
};

/** Extra filters of the notification delivery log (PRD §19), on top of the report filters. */
const DELIVERY_FILTERS: Record<string, RegExp> = {
  channel: /^(IN_APP|EMAIL|SMS|PUSH|WHATSAPP)$/,
  template: /^[a-z0-9_.-]{2,100}$/,
  userId: UUID,
};

function resolve(
  kind: string,
  id: string | null,
): { path: string; name: string; extra?: Record<string, RegExp> } | null {
  if (kind === 'notifications.deliveries') {
    return {
      path: '/admin/notifications/deliveries.csv',
      name: 'deliveries',
      extra: DELIVERY_FILTERS,
    };
  }
  const [group, name] = kind.split('.', 2);
  if (group === 'report' && REPORT_CSV_KINDS.some((k) => k === name)) {
    return { path: `/admin/reports/${name}/csv`, name: `${name}-report` };
  }
  if (group === 'list' && LIST_CSV_KINDS.some((k) => k === name)) {
    return { path: `/admin/exports/${name}.csv`, name: name as string };
  }
  if (group === 'statement' && id && UUID.test(id)) {
    if (name === 'payer') {
      return { path: `/admin/finance/statements/payers/${id}/csv`, name: 'payer-statement' };
    }
    if (name === 'ustad') {
      return { path: `/admin/finance/statements/teachers/${id}/csv`, name: 'ustad-statement' };
    }
  }
  return null;
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const target = resolve(params.get('kind') ?? '', params.get('id'));
  if (!target) return new NextResponse('Unknown export', { status: 404 });
  const session = await getAuth();
  if (!session) return new NextResponse('Sign in first', { status: 401 });

  const query = new URLSearchParams();
  for (const key of REPORT_FILTER_KEYS) {
    const value = params.get(key);
    if (value && VALID[key].test(value))
      query.set(key, key === 'country' ? value.toUpperCase() : value);
  }
  for (const [key, pattern] of Object.entries(target.extra ?? {})) {
    const value = params.get(key);
    if (value && pattern.test(value)) query.set(key, value);
  }
  const base = serverEnv().API_BASE_URL.replace(/\/+$/, '');
  const suffix = query.size > 0 ? `?${query.toString()}` : '';
  let upstream: Response;
  try {
    upstream = await fetch(`${base}${target.path}${suffix}`, {
      headers: { Accept: 'text/csv', Authorization: `Bearer ${session.accessToken}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    return new NextResponse('The service did not answer. Try again in a moment.', { status: 502 });
  }
  if (!upstream.ok) {
    return new NextResponse('This export could not be made.', { status: upstream.status });
  }
  const range = [query.get('from'), query.get('to')].filter(Boolean).join('_');
  const name = `${target.name}${range ? `-${range}` : ''}.csv`;
  return new NextResponse(upstream.body, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
