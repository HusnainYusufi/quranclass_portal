import { mkdirSync } from 'node:fs';
import { chromium, type Page } from '@playwright/test';
import { account, BASE_URL, resetOtp, storageStatePath, totp } from './auth';
import type { Role } from './routes';

const ROLES = ['student', 'parent', 'ustad', 'superadmin'] as const satisfies readonly Exclude<
  Role,
  'anonymous'
>[];

/**
 * Signs in once per role through Keycloak and saves the session cookies, so
 * every test starts signed in. Staff accounts must use a one-time code
 * (browser-staff-mfa flow); the superadmin's code setup is reset first and
 * enrolled again with a secret the suite reads off the setup page.
 */
export default async function globalSetup() {
  mkdirSync('e2e/.auth', { recursive: true });
  const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'chrome' });
  try {
    for (const role of ROLES) {
      const { email, password } = account(role);
      if (role === 'superadmin') await resetOtp(email);
      const context = await browser.newContext({ locale: 'en-GB' });
      const page = await context.newPage();
      await signIn(page, email, password);
      await context.storageState({ path: storageStatePath(role) });
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto(`${BASE_URL}/en/signin?callbackUrl=${encodeURIComponent('/en/app')}`);
  await page.waitForSelector('#username', { timeout: 30_000 });
  await page.fill('#username', email);
  // Email-first realms ask for the password on a second page.
  if (!(await page.isVisible('#password'))) {
    await page.click('#kc-login');
    await page.waitForSelector('#password');
  }
  await page.fill('#password', password);
  await page.click('#kc-login');

  const portal = new URL(BASE_URL).origin;
  const otpSetup = page.locator('#totp');
  const otpLogin = page.locator('#otp');
  await page.waitForURL((url) => url.origin === portal || url.pathname.includes('login-actions'), {
    timeout: 30_000,
  });
  // A dedicated wait: Keycloak may chain the password and code pages.
  await Promise.race([
    page.waitForURL((url) => url.origin === portal, { timeout: 30_000 }),
    otpSetup.waitFor({ timeout: 30_000 }),
    otpLogin.waitFor({ timeout: 30_000 }),
  ]);

  if (await otpSetup.isVisible()) {
    await page.click('#mode-manual');
    const secret = (await page.locator('#kc-totp-secret-key').innerText()).trim();
    await otpSetup.fill(totp(secret));
    if (await page.isVisible('#userLabel')) await page.fill('#userLabel', 'e2e');
    await page.click('#saveTOTPBtn');
  } else if (await otpLogin.isVisible()) {
    throw new Error(`${email} already has a one-time code the suite does not know`);
  }

  await page.waitForURL((url) => url.origin === portal && !url.pathname.endsWith('/signin'), {
    timeout: 30_000,
  });
  const error = page.locator('#input-error, .kc-feedback-text');
  if (await error.count())
    throw new Error(`Sign-in failed for ${email}: ${await error.first().innerText()}`);
}
