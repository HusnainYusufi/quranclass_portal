import 'server-only';
import { apiRequest } from './client';
import type {
  BulkResult,
  Delivery,
  DeliveryDetail,
  DeliveryFilters,
  IntegrationList,
  IntegrationTestResult,
  Locale,
  RegisteredAgreement,
  RegisteredAgreementDetail,
  TeacherAgreementRecord,
  TemplateDetail,
  TemplatePreview,
  TemplateSummary,
  TestChannel,
} from './admin-platform-shared';
import type { Page } from './types';

const auth = 'required' as const;
const notifications = '/admin/notifications';

// ── Templates ───────────────────────────────────────────────────────────────

export async function listTemplates(): Promise<TemplateSummary[]> {
  const result = await apiRequest<{ items: TemplateSummary[] }>(`${notifications}/templates`, {
    auth,
  });
  return result.items;
}

export function getTemplate(key: string): Promise<TemplateDetail> {
  return apiRequest<TemplateDetail>(`${notifications}/templates/${encodeURIComponent(key)}`, {
    auth,
  });
}

export function saveTemplate(
  key: string,
  locale: Locale,
  text: { title: string; body: string },
): Promise<TemplateDetail> {
  return apiRequest<TemplateDetail>(
    `${notifications}/templates/${encodeURIComponent(key)}/${locale}`,
    { method: 'PUT', body: text, auth },
  );
}

export function resetTemplate(key: string, locale: Locale): Promise<TemplateDetail> {
  return apiRequest<TemplateDetail>(
    `${notifications}/templates/${encodeURIComponent(key)}/${locale}`,
    { method: 'DELETE', auth },
  );
}

export function previewTemplate(
  key: string,
  input: { locale: Locale; title: string; body: string },
): Promise<TemplatePreview> {
  return apiRequest<TemplatePreview>(
    `${notifications}/templates/${encodeURIComponent(key)}/preview`,
    { method: 'POST', body: input, auth },
  );
}

// ── Delivery history ────────────────────────────────────────────────────────

export function listDeliveries(filters: DeliveryFilters): Promise<Page<Delivery>> {
  return apiRequest<Page<Delivery>>(`${notifications}/deliveries`, {
    query: { ...filters },
    auth,
  });
}

export function getDelivery(id: string): Promise<DeliveryDetail> {
  return apiRequest<DeliveryDetail>(`${notifications}/deliveries/${id}`, { auth });
}

export function resendDelivery(id: string): Promise<DeliveryDetail> {
  return apiRequest<DeliveryDetail>(`${notifications}/deliveries/${id}/resend`, {
    method: 'POST',
    auth,
  });
}

export function resendDeliveries(ids: string[]): Promise<BulkResult> {
  return apiRequest<BulkResult>(`${notifications}/deliveries/resend`, {
    method: 'POST',
    body: { ids },
    auth,
  });
}

// ── Integrations ────────────────────────────────────────────────────────────

export function listIntegrations(): Promise<IntegrationList> {
  return apiRequest<IntegrationList>('/admin/integrations', { auth, timeoutMs: 20_000 });
}

export function testIntegration(channel: TestChannel): Promise<IntegrationTestResult> {
  return apiRequest<IntegrationTestResult>('/admin/integrations/test', {
    method: 'POST',
    body: { channel },
    auth,
    timeoutMs: 30_000,
  });
}

// ── Agreements register ─────────────────────────────────────────────────────

interface RegisterQuery {
  q?: string;
  cursor?: string;
  limit?: number;
}

export function listBookingAgreements(query: RegisterQuery): Promise<Page<RegisteredAgreement>> {
  return apiRequest<Page<RegisteredAgreement>>('/admin/agreements/bookings', {
    query: { ...query },
    auth,
  });
}

export function getBookingAgreement(id: string): Promise<RegisteredAgreementDetail> {
  return apiRequest<RegisteredAgreementDetail>(`/admin/agreements/bookings/${id}`, { auth });
}

export function listUstadAgreements(query: RegisterQuery): Promise<Page<TeacherAgreementRecord>> {
  return apiRequest<Page<TeacherAgreementRecord>>('/admin/agreements/ustads', {
    query: { ...query },
    auth,
  });
}

// ── Support bulk actions ────────────────────────────────────────────────────

export type TicketBulkAction = 'resolve' | 'close' | 'assign_me';

export function bulkTickets(ids: string[], action: TicketBulkAction): Promise<BulkResult> {
  return apiRequest<BulkResult>('/admin/support/tickets/bulk', {
    method: 'POST',
    body: { ids, action },
    auth,
  });
}
