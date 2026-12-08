import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export type Role = 'anonymous' | 'student' | 'parent' | 'ustad' | 'superadmin';

export interface Route {
  /** Path without the locale, e.g. `/app/classes`. */
  path: string;
  role: Role;
}

const APP_DIR = join(process.cwd(), 'src', 'app', '[locale]');

/** Routes that never render a page of their own. */
const SKIP = new Set([
  // Starts the Keycloak redirect on load: covered by the sign-in setup.
  '/signin',
]);

/**
 * Every page under src/app/[locale] that needs no URL parameter, read from
 * disk so the list cannot fall behind the app. Route groups such as
 * `(public)` are dropped from the path.
 */
export function staticRoutes(): Route[] {
  const paths: string[] = [];
  walk(APP_DIR, [], paths);
  return paths
    .filter((p) => !SKIP.has(p))
    .sort()
    .map((path) => ({ path, role: roleFor(path) }));
}

function walk(dir: string, segments: string[], out: string[]) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name.startsWith('[') || name.startsWith('_') || name.startsWith('@')) continue;
      const group = name.startsWith('(') && name.endsWith(')');
      walk(full, group ? segments : [...segments, name], out);
    } else if (/^page\.(tsx|ts|jsx|js)$/.test(name)) {
      out.push(`/${segments.join('/')}`.replace(/\/$/, '') || '/');
    }
  }
}

function roleFor(path: string): Role {
  if (path.startsWith('/admin')) return 'superadmin';
  if (path.startsWith('/app/ustad') || path === '/app/application') return 'ustad';
  if (path.startsWith('/app/parent')) return 'parent';
  if (path.startsWith('/app') || path.startsWith('/onboarding')) return 'student';
  return 'anonymous';
}
