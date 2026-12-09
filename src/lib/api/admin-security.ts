import 'server-only';
import type { AuditIntegrity, SecurityEvent, SecuritySummary } from './admin-security-shared';
import { apiRequest } from './client';
import type { Page } from './types';

/** Security events and audit-chain integrity for staff with audit.read (PRD §28). */

export interface SecurityEventFilters {
  type?: string;
  userId?: string;
  from?: string;
  to?: string;
  cursor?: string;
  limit?: number;
}

export function listSecurityEvents(filters: SecurityEventFilters): Promise<Page<SecurityEvent>> {
  return apiRequest<Page<SecurityEvent>>('/admin/security/events', {
    query: { ...filters },
    auth: 'required',
  });
}

export function getSecuritySummary(): Promise<SecuritySummary> {
  return apiRequest<SecuritySummary>('/admin/security/summary', { auth: 'required' });
}

export function getAuditIntegrity(): Promise<AuditIntegrity> {
  return apiRequest<AuditIntegrity>('/admin/security/audit-integrity', { auth: 'required' });
}

/** Walks the whole audit hash chain now. The API allows a few calls a minute. */
export function verifyAuditChain(): Promise<AuditIntegrity> {
  return apiRequest<AuditIntegrity>('/admin/security/audit-integrity/verify', {
    method: 'POST',
    auth: 'required',
  });
}
