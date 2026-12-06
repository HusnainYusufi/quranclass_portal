import 'server-only';
import { apiRequest } from './client';
import type { Page } from './types';

/** The append-only audit trail (PRD §28), newest first. */

export interface AuditLog {
  id: string;
  actorId: string | null;
  /** Null for system actions. */
  actorName: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface AuditFilters {
  entityType?: string;
  entityId?: string;
  actorId?: string;
  /** Exact action, or a prefix ending in "." such as "staff.". */
  action?: string;
  from?: string;
  to?: string;
  cursor?: string;
  limit?: number;
}

export function listAuditLogs(filters: AuditFilters): Promise<Page<AuditLog>> {
  return apiRequest<Page<AuditLog>>('/admin/audit-logs', {
    query: { ...filters },
    auth: 'required',
  });
}
