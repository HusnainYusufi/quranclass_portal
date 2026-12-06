import 'server-only';
import { withRateLimitCode } from './bookings';
import { apiRequest } from './client';
import type { Page } from './types';

export const TICKET_CATEGORIES = [
  'PAYMENT',
  'BOOKING',
  'TEACHER_COMPLAINT',
  'STUDENT_COMPLAINT',
  'TECHNICAL',
  'VERIFICATION',
  'REFUND',
  'CHILD_SAFETY',
  'GENERAL',
] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];
export type TicketPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export const TICKET_STATUSES = [
  'OPEN',
  'IN_PROGRESS',
  'WAITING_ON_REQUESTER',
  'RESOLVED',
  'CLOSED',
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export interface TicketAttachment {
  id: string;
  originalName: string | null;
  contentType: string;
  sizeBytes: number;
}

export interface TicketMessage {
  id: string;
  authorRole: 'REQUESTER' | 'STAFF';
  authorName: string | null;
  body: string;
  /** Always false for requesters: the API never sends internal notes to them. */
  internal: boolean;
  attachments: TicketAttachment[];
  createdAt: string;
}

export interface TicketSummary {
  id: string;
  number: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  subject: string;
  assigneeId: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface TicketDetail extends TicketSummary {
  sessionId: string | null;
  bookingId: string | null;
  messages: TicketMessage[];
}

export interface CreateTicketBody {
  category: TicketCategory;
  subject: string;
  body: string;
  sessionId?: string;
  bookingId?: string;
  attachmentIds: string[];
}

export function createTicket(body: CreateTicketBody): Promise<TicketDetail> {
  return withRateLimitCode(
    apiRequest<TicketDetail>('/support/tickets', { method: 'POST', body, auth: 'required' }),
  );
}

export function listMyTickets(
  query: { status?: TicketStatus; cursor?: string; limit?: number } = {},
): Promise<Page<TicketSummary>> {
  return apiRequest<Page<TicketSummary>>('/support/tickets', {
    auth: 'required',
    query: { limit: 20, ...query },
  });
}

export function getTicket(id: string): Promise<TicketDetail> {
  return apiRequest<TicketDetail>(`/support/tickets/${id}`, { auth: 'required' });
}

export function replyToTicket(
  id: string,
  body: { body: string; attachmentIds: string[] },
): Promise<TicketDetail> {
  return withRateLimitCode(
    apiRequest<TicketDetail>(`/support/tickets/${id}/messages`, {
      method: 'POST',
      body,
      auth: 'required',
    }),
  );
}

/** A short-lived download link for one attachment of the caller's ticket. */
export function getAttachmentUrl(
  ticketId: string,
  fileId: string,
): Promise<{ url: string; expiresInSeconds: number }> {
  return apiRequest<{ url: string; expiresInSeconds: number }>(
    `/support/tickets/${ticketId}/attachments/${fileId}`,
    { auth: 'required' },
  );
}
