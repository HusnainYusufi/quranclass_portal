/**
 * Types and constants for the staff Notifications, Integrations and
 * Agreements modules (PRD §18, §19), safe to import from Client Components.
 */

export const NOTIFICATION_CHANNELS = ['IN_APP', 'EMAIL', 'SMS', 'PUSH', 'WHATSAPP'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const DELIVERY_STATUSES = ['QUEUED', 'SENT', 'FAILED', 'SKIPPED'] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

export type Locale = 'en' | 'ur';

export interface TemplateText {
  title: string;
  body: string;
}

export interface TemplateSummary {
  key: string;
  channels: NotificationChannel[];
  overridden: Locale[];
  updatedAt: string | null;
}

export interface TemplateVersion {
  id: string;
  locale: Locale;
  version: number;
  title: string | null;
  body: string | null;
  reset: boolean;
  createdBy: { id: string; name: string };
  createdAt: string;
}

export interface TemplateDetail {
  key: string;
  channels: NotificationChannel[];
  placeholders: string[];
  builtIn: Record<Locale, TemplateText>;
  current: Record<Locale, TemplateText | null>;
  history: TemplateVersion[];
}

export interface TemplatePreview {
  title: string;
  body: string;
  sms: string;
  email: { subject: string; html: string };
}

export interface Delivery {
  id: string;
  user: { id: string; name: string; email: string | null };
  channel: NotificationChannel;
  templateKey: string;
  locale: Locale;
  status: DeliveryStatus;
  attempts: number;
  lastError: string | null;
  providerStatus: string | null;
  createdAt: string;
  sentAt: string | null;
  deliveredAt: string | null;
}

export interface DeliveryDetail extends Delivery {
  title: string | null;
  body: string | null;
  url: string | null;
  nextAttemptAt: string;
}

export interface DeliveryFilters {
  q?: string;
  userId?: string;
  channel?: NotificationChannel;
  status?: DeliveryStatus;
  template?: string;
  from?: string;
  to?: string;
  cursor?: string;
  limit?: number;
}

/** One result per item of a bulk action; `code` is the problem code of a refusal. */
export interface BulkResult {
  results: { id: string; ok: boolean; code: string | null }[];
}

/** Only failed or skipped messages on a real channel can be sent again. */
export function isResendable(delivery: Pick<Delivery, 'status' | 'channel'>): boolean {
  return (
    (delivery.status === 'FAILED' || delivery.status === 'SKIPPED') && delivery.channel !== 'IN_APP'
  );
}

export const INTEGRATION_KEYS = [
  'email',
  'sms',
  'push',
  'whatsapp',
  'clamav',
  'livekit',
  'storage',
  'keycloak',
  'redis',
  'sentry',
] as const;
export type IntegrationKey = (typeof INTEGRATION_KEYS)[number];
export type IntegrationState = 'off' | 'ok' | 'down' | 'unknown';
export type TestChannel = 'email' | 'sms' | 'push' | 'whatsapp';

export interface Integration {
  key: IntegrationKey;
  state: IntegrationState;
  mode: string;
  detail: string | null;
  last24h: { sent: number; failed: number; skipped: number; queued: number } | null;
  lastError: { at: string; message: string } | null;
  testable: boolean;
}

export interface IntegrationList {
  items: Integration[];
  checkedAt: string;
}

export interface IntegrationTestResult {
  ok: boolean;
  target: string | null;
  detail: string | null;
}

export type AgreementParty = 'PAYER' | 'USTAD';

export interface RegisteredAgreement {
  id: string;
  bookingId: string;
  bookingStatus: string;
  version: string;
  payer: { id: string; name: string | null };
  ustad: { id: string; name: string | null };
  learner: { id: string; name: string | null };
  acceptances: { party: AgreementParty; acceptedAt: string }[];
  complete: boolean;
  createdAt: string;
}

export interface RegisteredAgreementDetail extends Omit<RegisteredAgreement, 'acceptances'> {
  terms: Record<string, unknown>;
  acceptances: {
    party: AgreementParty;
    userId: string;
    name: string | null;
    version: string;
    acceptedAt: string;
    ipAddress: string | null;
    userAgent: string | null;
  }[];
}

export interface TeacherAgreementRecord {
  id: string;
  userId: string;
  name: string | null;
  email: string | null;
  version: string;
  acceptedAt: string;
  ipAddress: string | null;
  userAgent: string | null;
  revokedAt: string | null;
}

export interface PushConfig {
  available: boolean;
  publicKey: string | null;
  subscriptions: number;
}

/** Reads a search box value the way the API accepts it: 2 to 100 characters. */
export function searchTerm(value: string | string[] | undefined): {
  raw: string;
  q: string | undefined;
} {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
  return { raw, q: raw.length >= 2 ? raw.slice(0, 100) : undefined };
}
