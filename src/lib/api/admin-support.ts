import 'server-only';
import { apiRequest } from './client';
import type { Page, UploadTicket } from './types';
import type { TicketStatus, TicketPriority } from './admin-support-shared';
import type { AttachmentType } from './admin-support-shared';
export {
  ATTACHMENT_TYPES,
  ATTACHMENT_MAX_BYTES,
  ATTACHMENTS_PER_MESSAGE,
  type AttachmentType,
} from './admin-support-shared';
export {
  TICKET_STATUSES,
  type TicketStatus,
  TICKET_PRIORITIES,
  type TicketPriority,
} from './admin-support-shared';

/** The support desk (backend `support` module, PRD §22). */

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

/** Child-safety tickets are visible only with support.safeguarding. */
export const SAFEGUARDING_CATEGORY: TicketCategory = 'CHILD_SAFETY';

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

export interface StaffTicket extends TicketSummary {
  sessionId: string | null;
  bookingId: string | null;
  messages: TicketMessage[];
  requester: { id: string; fullName: string; email: string | null; phone: string | null };
  assigneeName: string | null;
  /** Staff finding on a complaint about an Ustad or a child-safety report (PRD §21). */
  complaint?: ComplaintFinding | null;
}

export interface ComplaintFinding {
  outcome: 'VERIFIED' | 'NOT_VERIFIED';
  note: string | null;
  decidedById: string | null;
  decidedAt: string | null;
}

export interface TicketFilters {
  status?: TicketStatus;
  category?: TicketCategory;
  priority?: TicketPriority;
  /** A staff user ID, `me`, or `none` for unassigned. */
  assignee?: string;
  /** Ticket number, subject, or the requester's name, email or phone. */
  q?: string;
  cursor?: string;
  limit?: number;
}

export interface TicketChange {
  status?: TicketStatus;
  priority?: TicketPriority;
  assigneeId?: string | null;
}

const auth = 'required' as const;
const base = '/admin/support/tickets';

export function listStaffTickets(filters: TicketFilters): Promise<Page<TicketSummary>> {
  return apiRequest<Page<TicketSummary>>(base, { query: { ...filters }, auth });
}

export function getStaffTicket(id: string): Promise<StaffTicket> {
  return apiRequest<StaffTicket>(`${base}/${id}`, { auth });
}

export function postStaffMessage(
  id: string,
  input: { body: string; internal: boolean; attachmentIds: string[] },
): Promise<StaffTicket> {
  return apiRequest<StaffTicket>(`${base}/${id}/messages`, { method: 'POST', body: input, auth });
}

export function updateTicket(id: string, change: TicketChange): Promise<StaffTicket> {
  return apiRequest<StaffTicket>(`${base}/${id}`, { method: 'PATCH', body: change, auth });
}

export interface StaffDirectoryEntry {
  id: string;
  fullName: string;
  email: string | null;
}

/**
 * Active staff holding a permission, for the assignee picker. Open to support
 * staff, unlike `/admin/staff`, which needs staff.manage.
 */
export function listAssignableStaff(
  permission: 'support.handle' | 'support.safeguarding',
): Promise<Page<StaffDirectoryEntry>> {
  return apiRequest<Page<StaffDirectoryEntry>>('/admin/staff-directory', {
    query: { permission, limit: 50 },
    auth,
  });
}

/** A short-lived link; the API records who opened which attachment. */
export function ticketAttachmentUrl(
  id: string,
  fileId: string,
): Promise<{ url: string; expiresInSeconds: number }> {
  return apiRequest(`${base}/${id}/attachments/${fileId}`, { auth });
}

export function createTicketUpload(input: {
  contentType: AttachmentType;
  sizeBytes: number;
  fileName?: string;
}): Promise<UploadTicket> {
  return apiRequest<UploadTicket>('/files/uploads', {
    method: 'POST',
    body: { purpose: 'TICKET_ATTACHMENT', ...input },
    auth,
  });
}

/** The API checks size and signature of what arrived before it can be attached. */
export function completeFileUpload(fileId: string): Promise<unknown> {
  return apiRequest(`/files/${fileId}/complete`, { method: 'POST', auth, timeoutMs: 30_000 });
}
