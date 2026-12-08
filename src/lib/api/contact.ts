import 'server-only';
import type { ContactStatus, ContactTopic } from '@/lib/contact-shared';
import { apiRequest } from './client';
import type { Page } from './types';

export interface ContactMessageInput {
  name: string;
  email: string;
  phone?: string;
  topic: ContactTopic;
  message: string;
  locale: 'en' | 'ur';
  /** Honeypot: people never see or fill it. */
  website?: string;
}

export interface ContactReceipt {
  number: string;
  receivedAt: string;
}

export interface ContactMessageView {
  id: string;
  number: string;
  name: string;
  email: string;
  phone: string | null;
  topic: ContactTopic;
  message: string;
  locale: 'en' | 'ur';
  status: ContactStatus;
  staffNote: string | null;
  handledBy: { id: string; name: string } | null;
  handledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContactMessageFilters {
  status?: ContactStatus;
  topic?: ContactTopic;
  q?: string;
  cursor?: string;
  limit?: number;
}

/** POST /contact: anyone may write; the API rate-limits per visitor. */
export function sendContactMessage(body: ContactMessageInput): Promise<ContactReceipt> {
  return apiRequest<ContactReceipt>('/contact', { method: 'POST', body, auth: 'none' });
}

export function listContactMessages(
  filters: ContactMessageFilters,
): Promise<Page<ContactMessageView>> {
  return apiRequest<Page<ContactMessageView>>('/admin/support/contact-messages', {
    auth: 'required',
    query: { ...filters },
  });
}

export function getContactMessage(id: string): Promise<ContactMessageView> {
  return apiRequest<ContactMessageView>(
    `/admin/support/contact-messages/${encodeURIComponent(id)}`,
    { auth: 'required' },
  );
}

export function updateContactMessage(
  id: string,
  body: { status?: ContactStatus; staffNote?: string | null },
): Promise<ContactMessageView> {
  return apiRequest<ContactMessageView>(
    `/admin/support/contact-messages/${encodeURIComponent(id)}`,
    { method: 'PATCH', auth: 'required', body },
  );
}
