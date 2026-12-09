/**
 * Content Security Policy for every page, built at request time in
 * src/proxy.ts so one image can serve staging and production (the browser
 * talks to different storage, media and Keycloak hosts in each).
 *
 * The browser reaches these origins directly:
 * - PUBLIC_API_ORIGIN: Ustad photos and intro videos (the API redirects to storage).
 * - PUBLIC_STORAGE_ORIGIN: presigned uploads (PUT) and downloads of proofs, documents, CMS media.
 * - PUBLIC_MEDIA_ORIGIN: LiveKit signalling (wss) and its HTTP fallback for the classroom.
 * - KEYCLOAK_ISSUER: sign-in redirects after a form post.
 * - NEXT_PUBLIC_SENTRY_DSN: error reports from the browser.
 * Each PUBLIC_* value may list several origins, comma-separated.
 *
 * Scripts allow 'unsafe-inline': most pages are prerendered (cacheComponents),
 * and a per-request nonce would force every page to render dynamically. The
 * policy still blocks third-party scripts, plugins, framing, base-tag tricks
 * and requests to unknown hosts (exfiltration). See docs/ops/security-headers.md
 * in the backend repository.
 */

type Env = Record<string, string | undefined>;

/** Development defaults: the docker-compose services of the backend repository. */
const DEV_ORIGINS = {
  api: ['http://localhost:4000'],
  storage: ['http://localhost:9010'],
  media: ['ws://localhost:7880', 'http://localhost:7880'],
  keycloak: ['http://localhost:8180'],
};

function origins(value: string | undefined): string[] {
  if (!value) return [];
  const list: string[] = [];
  for (const item of value.split(',')) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    try {
      list.push(new URL(trimmed).origin);
    } catch {
      // Ignore malformed entries rather than emit an invalid policy.
    }
  }
  return list;
}

/** LiveKit needs wss:// for signalling and https:// for its validate fallback. */
function withBothSchemes(list: string[]): string[] {
  const out = new Set<string>();
  for (const origin of list) {
    out.add(origin);
    if (origin.startsWith('wss://')) out.add(`https://${origin.slice(6)}`);
    if (origin.startsWith('https://')) out.add(`wss://${origin.slice(8)}`);
    if (origin.startsWith('ws://')) out.add(`http://${origin.slice(5)}`);
    if (origin.startsWith('http://')) out.add(`ws://${origin.slice(7)}`);
  }
  return [...out];
}

function sentryOrigin(dsn: string | undefined): string[] {
  if (!dsn) return [];
  try {
    return [new URL(dsn).origin];
  } catch {
    return [];
  }
}

/** Where browsers send violation reports: Sentry's security endpoint when a DSN is set. */
function sentryReportUri(dsn: string | undefined): string | undefined {
  if (!dsn) return undefined;
  try {
    const url = new URL(dsn);
    const projectId = url.pathname.replace(/^\//, '');
    if (!projectId || !url.username) return undefined;
    return `${url.origin}/api/${projectId}/security/?sentry_key=${url.username}`;
  } catch {
    return undefined;
  }
}

export interface CspHeader {
  name: 'Content-Security-Policy' | 'Content-Security-Policy-Report-Only';
  value: string;
}

export function buildCsp(env: Env = process.env): CspHeader {
  const production = env.NODE_ENV === 'production';
  const dev = (list: string[], fallback: string[]) =>
    list.length > 0 || production ? list : fallback;

  const api = dev(origins(env.PUBLIC_API_ORIGIN), DEV_ORIGINS.api);
  const storage = dev(origins(env.PUBLIC_STORAGE_ORIGIN), DEV_ORIGINS.storage);
  const media = withBothSchemes(dev(origins(env.PUBLIC_MEDIA_ORIGIN), DEV_ORIGINS.media));
  const keycloak = dev(origins(env.KEYCLOAK_ISSUER), DEV_ORIGINS.keycloak);
  const sentry = sentryOrigin(env.NEXT_PUBLIC_SENTRY_DSN);
  const reportUri = env.CSP_REPORT_URI || sentryReportUri(env.NEXT_PUBLIC_SENTRY_DSN);

  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    // React development builds evaluate code; production never does.
    'script-src': ["'self'", "'unsafe-inline'", ...(production ? [] : ["'unsafe-eval'"])],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', ...api, ...storage],
    'media-src': ["'self'", 'blob:', ...api, ...storage],
    'font-src': ["'self'", 'data:'],
    'connect-src': ["'self'", ...storage, ...media, ...sentry],
    'worker-src': ["'self'", 'blob:'],
    'frame-src': ["'self'"],
    'manifest-src': ["'self'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'", ...keycloak],
    'frame-ancestors': ["'none'"],
  };

  const parts = Object.entries(directives).map(
    ([name, values]) => `${name} ${[...new Set(values)].join(' ')}`,
  );
  if (production) parts.push('upgrade-insecure-requests');
  if (reportUri) parts.push(`report-uri ${reportUri}`);

  return {
    name:
      env.CSP_REPORT_ONLY === 'true'
        ? 'Content-Security-Policy-Report-Only'
        : 'Content-Security-Policy',
    value: parts.join('; '),
  };
}

let cached: CspHeader | undefined;

/** The policy for this process; the environment does not change while it runs. */
export function contentSecurityPolicy(): CspHeader {
  if (!cached) {
    cached = buildCsp();
    const missing = missingOrigins();
    if (missing.length > 0) {
      // Not fatal: the site still works, but browsers block what these hosts serve.
      console.warn(
        `CSP: ${missing.join(', ')} not set, so browsers will block Ustad photos, uploads or the classroom. See .env.example.`,
      );
    }
  }
  return cached;
}

/** Production origins the policy needs but the environment does not give. */
export function missingOrigins(env: Env = process.env): string[] {
  if (env.NODE_ENV !== 'production') return [];
  return (['PUBLIC_API_ORIGIN', 'PUBLIC_STORAGE_ORIGIN', 'PUBLIC_MEDIA_ORIGIN'] as const).filter(
    (name) => origins(env[name]).length === 0,
  );
}
