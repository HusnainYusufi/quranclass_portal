const BASE = 'https://same-origin.invalid';

/**
 * Returns `value` as a path on this site, or null when it could leave it.
 * Browsers strip tabs and newlines and read `\` as `/`, so `/%09/evil.com`
 * or `/\evil.com` would become `//evil.com`: parse it the way a browser
 * does and keep it only if it stays on the same origin.
 */
export function sameOriginPath(value: string | undefined | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed.startsWith('/')) return null;
  let url: URL;
  try {
    url = new URL(trimmed, BASE);
  } catch {
    return null;
  }
  if (url.origin !== BASE) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}
