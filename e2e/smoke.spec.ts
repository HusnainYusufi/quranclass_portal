import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { storageStatePath } from './auth';
import { staticRoutes } from './routes';

const LOCALES = [
  { locale: 'en', dir: 'ltr' },
  { locale: 'ur', dir: 'rtl' },
] as const;

/** Error boundary titles (messages/<locale>.json errors.errorTitle). */
const ERROR_TITLES = ['Something went wrong on our side', 'ہماری طرف کوئی مسئلہ ہو گیا'];

/**
 * English fallbacks the pages show when an API call fails. Seeing one means
 * the page rendered, but the backend behind it did not answer.
 */
const LOAD_FAILURES = [/couldn[’']t load/i, /could not load/i, /isn[’']t available right now/i];

const routes = staticRoutes();
const roles = [...new Set(routes.map((r) => r.role))];

for (const role of roles) {
  test.describe(`${role} pages`, () => {
    if (role !== 'anonymous') test.use({ storageState: storageStatePath(role) });

    for (const { path } of routes.filter((r) => r.role === role)) {
      for (const { locale, dir } of LOCALES) {
        test(`${locale}${path}`, async ({ page }) => {
          const problems = watchConsole(page);
          const response = await page.goto(`/${locale}${path === '/' ? '' : path}`);

          expect(response?.status(), 'HTTP status').toBeLessThan(500);
          expect(new URL(page.url()).pathname, 'not sent to sign-in').not.toMatch(/\/signin$/);

          const html = page.locator('html');
          await expect(html).toHaveAttribute('lang', locale);
          await expect(html).toHaveAttribute('dir', dir);

          const body = await page.locator('body').innerText();
          for (const title of ERROR_TITLES) expect(body, 'error boundary').not.toContain(title);
          if (locale === 'en') {
            for (const failure of LOAD_FAILURES)
              expect(body, 'API load failure').not.toMatch(failure);
          }
          expect(problems, 'CSP or page errors').toEqual([]);
        });
      }
    }
  });
}

test.describe('signed-out access', () => {
  for (const path of ['/app', '/admin', '/app/ustad']) {
    test(`en${path} sends a signed-out visitor to sign-in`, async ({ page }) => {
      await page.route(/:8180\//, (r) => r.abort());
      await page.goto(`/en${path}`).catch(() => undefined);
      await expect.poll(() => page.url()).toMatch(/\/en\/signin\?callbackUrl=|:8180\//);
    });
  }
});

test.describe('wrong role', () => {
  test.use({ storageState: storageStatePath('student') });
  test('a student cannot open the admin console', async ({ page }) => {
    const response = await page.goto('/en/admin');
    expect(response?.status()).toBeLessThan(500);
    const body = await page.locator('body').innerText();
    expect(new URL(page.url()).pathname === '/en/admin' && /Audit|Payouts|Staff/.test(body)).toBe(
      false,
    );
  });
});

const AXE_PAGES = [
  '/',
  '/ustads',
  '/how-it-works',
  '/pricing',
  '/become-an-ustad',
  '/faq',
  '/contact',
  '/about',
];

test.describe('accessibility', () => {
  for (const { locale } of LOCALES) {
    for (const path of AXE_PAGES) {
      test(`axe ${locale}${path}`, async ({ page }) => {
        await page.goto(`/${locale}${path === '/' ? '' : path}`);
        await page.waitForLoadState('networkidle');
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        const serious = violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => `${v.id} (${v.nodes.length}): ${v.nodes[0]?.target.join(' ')}`);
        expect(serious).toEqual([]);
      });
    }
  }
});

function watchConsole(page: Page) {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    if (/Content Security Policy|Refused to/i.test(text)) problems.push(`CSP: ${text}`);
    else if (/Hydration|did not match|Minified React error/i.test(text))
      problems.push(`React: ${text}`);
    // next-intl in the browser: a namespace the area does not send (src/i18n/client-namespaces.ts).
    else if (/MISSING_MESSAGE|INSUFFICIENT_PATH/.test(text)) problems.push(`i18n: ${text}`);
  });
  page.on('pageerror', (error) => problems.push(`Uncaught: ${error.message}`));
  return problems;
}
