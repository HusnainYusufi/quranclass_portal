import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CLIENT_NAMESPACES,
  isSent,
  pickClientMessages,
  type ClientArea,
} from './client-namespaces';

/**
 * Guards the client message sets. For every route file under
 * src/app/[locale], it follows the imports, finds the Client Components the
 * route can render, reads the namespaces they pass to useTranslations, and
 * checks that the route's area sends them. A missing namespace would show raw
 * keys or crash the page in the browser, and typecheck cannot see it.
 */

const SRC = resolve(__dirname, '..');
const LOCALE_DIR = join(SRC, 'app', '[locale]');

const files = new Map<string, string>();
(function walk(dir: string) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) {
      files.set(full, readFileSync(full, 'utf8'));
    }
  }
})(SRC);

function resolveImport(from: string, spec: string) {
  let base: string;
  if (spec.startsWith('@/')) base = join(SRC, spec.slice(2));
  else if (spec.startsWith('.')) base = resolve(dirname(from), spec);
  else return null;
  for (const candidate of [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    join(base, 'index.ts'),
    join(base, 'index.tsx'),
  ]) {
    if (files.has(candidate)) return candidate;
  }
  return null;
}

const importsOf = new Map(
  [...files].map(([file, text]) => [
    file,
    [...text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)]
      .map((m) => resolveImport(file, m[1]!))
      .filter((f): f is string => f !== null),
  ]),
);

const isClient = (file: string) => /^\s*(['"])use client\1/m.test(files.get(file)!.slice(0, 300));

const catalogue = JSON.parse(
  readFileSync(join(SRC, '..', 'messages', 'en.json'), 'utf8'),
) as object;
const partNames = readdirSync(join(SRC, '..', 'messages', 'en'));
const topLevel = new Set([
  ...Object.keys(catalogue),
  ...partNames.flatMap((part) =>
    Object.keys(JSON.parse(readFileSync(join(SRC, '..', 'messages', 'en', part), 'utf8'))),
  ),
]);

/** Namespace strings passed to useTranslations, including both arms of a ternary. */
function namespacesIn(file: string) {
  const found = new Set<string>();
  for (const call of files.get(file)!.matchAll(/useTranslations\(([^)]*)\)/g)) {
    for (const literal of call[1]!.matchAll(/['"`]([A-Za-z][\w.]*)['"`]/g)) {
      const path = literal[1]!;
      if (topLevel.has(path.split('.')[0]!)) found.add(path);
    }
  }
  return found;
}

function areaOf(file: string): ClientArea {
  const path = relative(LOCALE_DIR, file);
  if (path.startsWith('admin/')) return 'admin';
  if (path.startsWith('app/ustad/')) return 'ustad';
  if (path.startsWith('app/')) return 'app';
  if (path.startsWith('classroom/')) return 'classroom';
  return 'root';
}

const ROUTE_FILE = /\/(page|layout|error|loading|not-found|template|default)\.tsx$/;
const routeFiles = [...files.keys()].filter((f) => f.startsWith(LOCALE_DIR) && ROUTE_FILE.test(f));

describe('client message sets', () => {
  it('finds the route files', () => {
    expect(routeFiles.length).toBeGreaterThan(100);
  });

  it('sends every namespace a Client Component translates', () => {
    const missing: string[] = [];
    for (const route of routeFiles) {
      const area = areaOf(route);
      const seen = new Set<string>();
      const stack: [string, boolean][] = [[route, false]];
      while (stack.length) {
        const [file, underClient] = stack.pop()!;
        const client = underClient || isClient(file);
        const key = `${file}|${client}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (client) {
          for (const ns of namespacesIn(file)) {
            if (!isSent(area, ns)) {
              missing.push(`${area}: ${ns} (${relative(SRC, file)} via ${relative(SRC, route)})`);
            }
          }
        }
        for (const next of importsOf.get(file) ?? []) stack.push([next, client]);
      }
    }
    expect([...new Set(missing)].sort()).toEqual([]);
  });

  it('keeps every area a superset of the root set, and ustad of app', () => {
    for (const area of Object.keys(CLIENT_NAMESPACES) as ClientArea[]) {
      for (const ns of CLIENT_NAMESPACES.root) expect(isSent(area, ns), `${area} ${ns}`).toBe(true);
    }
    for (const ns of CLIENT_NAMESPACES.app) expect(isSent('ustad', ns), ns).toBe(true);
  });
});

describe('pickClientMessages', () => {
  const messages = {
    common: { ok: 'OK' },
    account: { link: { title: 'Link' }, nav: { settings: 'Settings' } },
    site: { contact: { send: 'Send' }, filters: { all: 'All' } },
    learner: { title: 'Learn' },
  };

  it('keeps only a path when the area sends only that path', () => {
    const picked = pickClientMessages(messages, 'root');
    expect(picked.site).toEqual({ contact: { send: 'Send' } });
    expect(picked.account).toEqual({ link: { title: 'Link' } });
    expect(picked.learner).toBeUndefined();
  });

  it('sends a whole namespace when the area lists it, whatever paths also appear', () => {
    const picked = pickClientMessages(messages, 'app');
    expect(picked.account).toBe(messages.account);
    expect(picked.learner).toBe(messages.learner);
  });
});
