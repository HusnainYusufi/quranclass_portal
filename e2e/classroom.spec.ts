import { expect, test, type Browser, type Page } from '@playwright/test';
import { storageStatePath } from './auth';

/**
 * A real class between two browsers: the Ustad and the student join one
 * LiveKit room with Chrome's fake camera and microphone, see and hear each
 * other, chat, follow the reading position and share a screen.
 *
 * It needs a class that is open to join now, between the seeded
 * ustad.test and student.test accounts, with a lesson set. Pass its id in
 * E2E_CLASS_SESSION_ID; without it the test is skipped. Joining changes the
 * class (attendance, connection events), so use a dev database.
 */
const SESSION_ID = process.env.E2E_CLASS_SESSION_ID;

test.use({
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--auto-select-desktop-capture-source=Entire screen',
      '--auto-accept-this-tab-capture',
    ],
  },
});

test.describe('two-party class', () => {
  test.skip(!SESSION_ID, 'Set E2E_CLASS_SESSION_ID to a class open to join now.');
  test.setTimeout(180_000);

  test('Ustad and student meet, talk, chat, read together and share a screen', async ({
    browser,
  }) => {
    const ustad = await open(browser, 'ustad');
    const student = await open(browser, 'student');

    await test.step('both pass the network check and join', async () => {
      await Promise.all(
        [ustad, student].map(async (page) => {
          await expect(page.getByText('Round trip')).toBeVisible({ timeout: 30_000 });
          // Reads "Getting the room ready…" until the microphone and the check are done.
          const join = page.getByRole('button', { name: 'Join the class' });
          await expect(join).toBeEnabled({ timeout: 90_000 });
          await join.click();
        }),
      );
    });

    await test.step('each sees and hears the other', async () => {
      for (const page of [ustad, student]) {
        await expect
          .poll(() => remoteMedia(page), { timeout: 45_000 })
          .toEqual({
            video: true,
            audio: true,
          });
      }
    });

    await test.step('chat reaches the other side', async () => {
      const text = `Assalamu alaikum ${Date.now()}`;
      await student.getByRole('tab', { name: /Chat/ }).click();
      await student.getByLabel('Message').fill(text);
      await student.getByRole('button', { name: 'Send' }).click();
      await ustad.getByRole('tab', { name: /Chat/ }).click();
      await expect(ustad.getByText(text)).toBeVisible({ timeout: 15_000 });
    });

    await test.step('the student follows the Ustad’s reading position', async () => {
      await ustad.getByRole('tab', { name: 'Lesson' }).click();
      await student.getByRole('tab', { name: 'Lesson' }).click();
      await expect(student.getByText('Your Ustad is reading')).toBeVisible();
      const next = ustad.getByRole('button', { name: 'Next Ayah' });
      await next.click();
      await next.click();
      const where = (
        await ustad.locator('section[aria-labelledby="reading-title"] p').first().innerText()
      ).trim();
      expect(where).toMatch(/ayah/i);
      await expect(
        student.locator('section[aria-labelledby="reading-title"] p').first(),
      ).toHaveText(where, { timeout: 15_000 });
    });

    await test.step('the Ustad shares a screen and the student sees it', async () => {
      await ustad.getByRole('button', { name: 'Share screen' }).click();
      await expect(student.getByText(/is sharing their screen/)).toBeVisible({ timeout: 30_000 });
      // The sharing banner and the dock both offer it.
      await ustad.getByRole('button', { name: 'Stop sharing' }).first().click();
      await expect(student.getByText(/is sharing their screen/)).toBeHidden({ timeout: 30_000 });
    });

    await ustad.context().close();
    await student.context().close();
  });
});

async function open(browser: Browser, role: 'ustad' | 'student'): Promise<Page> {
  const context = await browser.newContext({
    storageState: storageStatePath(role),
    permissions: ['camera', 'microphone'],
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => console.log(`[${role}] uncaught: ${error.message}`));
  await page.goto(`/en/classroom/${SESSION_ID}`);
  return page;
}

/** Whether a remote participant's video has frames and its audio track is live. */
function remoteMedia(page: Page) {
  return page.evaluate(() => {
    const videos = [...document.querySelectorAll('video')].filter(
      (v) => !v.muted && v.readyState >= 2 && v.videoWidth > 0,
    );
    const remoteVideo = [...document.querySelectorAll('video')].some(
      (v) =>
        v.readyState >= 2 && v.videoWidth > 0 && !/Your/.test(v.getAttribute('aria-label') ?? ''),
    );
    const audio = [...document.querySelectorAll('audio')].some((a) => {
      const stream = a.srcObject as MediaStream | null;
      return stream?.getAudioTracks().some((t) => t.readyState === 'live') ?? false;
    });
    return { video: remoteVideo || videos.length > 0, audio };
  });
}
