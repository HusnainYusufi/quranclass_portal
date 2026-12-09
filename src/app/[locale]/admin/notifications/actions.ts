'use server';

import { z } from 'zod';
import {
  previewTemplate,
  resendDeliveries,
  resendDelivery,
  resetTemplate,
  saveTemplate,
  testIntegration,
} from '@/lib/api/admin-platform';
import type {
  BulkResult,
  IntegrationTestResult,
  TemplatePreview,
} from '@/lib/api/admin-platform-shared';
import type { ActionResult } from '@/lib/api/errors';
import { runAction } from '@/lib/api/run-action';

const key = z.string().regex(/^[a-z0-9_.-]{3,100}$/);
const locale = z.enum(['en', 'ur']);
const text = {
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(2000),
};
const refreshPage = { refreshPage: true };

export async function saveTemplateAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({ key, locale, ...text }),
    input,
    async ({ key, locale, title, body }) => {
      await saveTemplate(key, locale, { title, body });
      return undefined;
    },
    refreshPage,
  );
}

export async function resetTemplateAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({ key, locale }),
    input,
    async ({ key, locale }) => {
      await resetTemplate(key, locale);
      return undefined;
    },
    refreshPage,
  );
}

export async function previewTemplateAction(
  input: unknown,
): Promise<ActionResult<TemplatePreview>> {
  return runAction(z.object({ key, locale, ...text }), input, ({ key, ...rest }) =>
    previewTemplate(key, rest),
  );
}

export async function resendDeliveryAction(input: unknown): Promise<ActionResult<undefined>> {
  return runAction(
    z.object({ id: z.uuid() }),
    input,
    async ({ id }) => {
      await resendDelivery(id);
      return undefined;
    },
    refreshPage,
  );
}

export async function resendDeliveriesAction(input: unknown): Promise<ActionResult<BulkResult>> {
  return runAction(
    z.object({ ids: z.array(z.uuid()).min(1).max(100) }),
    input,
    ({ ids }) => resendDeliveries(ids),
    refreshPage,
  );
}

export async function testIntegrationAction(
  input: unknown,
): Promise<ActionResult<IntegrationTestResult>> {
  return runAction(
    z.object({ channel: z.enum(['email', 'sms', 'push', 'whatsapp']) }),
    input,
    ({ channel }) => testIntegration(channel),
  );
}
