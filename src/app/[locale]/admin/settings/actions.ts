'use server';

import { z } from 'zod';
import { setFeatureFlag, setSetting } from '@/lib/api/admin';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';
import type { FeatureFlag, SystemSetting } from '@/lib/api/types';

const key = z.string().regex(/^[a-zA-Z][\w.]{0,99}$/);

/** PUT /admin/settings/:key. The API validates the value against the setting's schema. */
export async function saveSettingAction(input: unknown): Promise<ActionResult<SystemSetting>> {
  return runAction(
    z.object({ key, value: z.json() }),
    input,
    ({ key, value }) => setSetting(key, value),
    { refreshPage: true, tags: ['settings'] },
  );
}

/** PUT /admin/feature-flags/:key */
export async function saveFlagAction(input: unknown): Promise<ActionResult<FeatureFlag>> {
  return runAction(
    z.object({ key, enabled: z.boolean() }),
    input,
    ({ key, enabled }) => setFeatureFlag(key, enabled),
    { refreshPage: true, tags: ['settings'] },
  );
}
