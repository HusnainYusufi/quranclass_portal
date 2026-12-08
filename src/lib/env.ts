import { z } from 'zod';

/**
 * Server environment, validated on first use (not at import time, so `next build`
 * works without secrets). These values are never sent to the browser: only
 * NEXT_PUBLIC_ variables reach client bundles, and none are used here.
 */
const serverEnvSchema = z.object({
  NEXTAUTH_URL: z.url(),
  NEXTAUTH_SECRET: z.string().min(32, 'Use at least 32 characters: openssl rand -base64 32'),
  KEYCLOAK_ISSUER: z.url(),
  KEYCLOAK_CLIENT_ID: z.string().min(1),
  KEYCLOAK_CLIENT_SECRET: z.string().min(1),
  API_BASE_URL: z.url(),
  /**
   * Shared with the API (its PORTAL_PROXY_SECRET). Sent on every API call
   * with the browser's IP, so the API rate-limits and audits per visitor
   * rather than per portal server. Optional in development.
   */
  PORTAL_PROXY_SECRET: z.string().min(32).optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const result = serverEnvSchema.safeParse(process.env);
  if (!result.success) {
    throw new Error(`Invalid portal environment:\n${z.prettifyError(result.error)}`);
  }
  cached = result.data;
  return cached;
}
