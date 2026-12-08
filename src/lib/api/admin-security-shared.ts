/** Security monitoring types (PRD §28), shared by server pages and client components. */

/** Event types the API records, in the order the filter offers them. */
export const SECURITY_EVENT_TYPES = [
  'alert.raised',
  'login.failed',
  'login.locked',
  'otp.failed',
  'otp.locked',
  'otp.daily_limit',
  'mfa.refused',
  'access.denied',
  'cnic.duplicate',
  'webhook.signature_invalid',
  'file.infected',
  'file.scan_failed',
  'audit.chain_verified',
  'audit.chain_broken',
  'retention.applied',
] as const;
export type SecurityEventType = (typeof SECURITY_EVENT_TYPES)[number];

type Underscored<S extends string> = S extends `${infer A}.${infer B}`
  ? Underscored<`${A}_${B}`>
  : S;

export function isSecurityEventType(type: string): type is SecurityEventType {
  return (SECURITY_EVENT_TYPES as readonly string[]).includes(type);
}

/** Message key for an event type: next-intl reads dots as nesting. */
export function eventTypeKey<T extends SecurityEventType>(type: T): Underscored<T> {
  return type.replaceAll('.', '_') as Underscored<T>;
}

export interface SecurityEvent {
  id: string;
  type: string;
  userId: string | null;
  userName: string | null;
  userEmail: string | null;
  ipAddress: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface SecuritySummary {
  /** Start of the 24-hour window. */
  since: string;
  /** Events per type in the window. */
  counts: Partial<Record<string, number>>;
  /** Staff alerts raised in the window. */
  alerts: number;
}

export type AuditChainReason =
  'prev-hash-mismatch' | 'audit-row-missing' | 'row-altered' | 'chain-truncated' | 'unlinked-rows';

export interface AuditIntegrity {
  /** Null until the first check has run. */
  lastCheck: {
    ok: boolean;
    checkedAt: string;
    rows: number;
    headHash: string;
    firstBadSeq: number | null;
    reason: AuditChainReason | null;
    unlinkedRows: number;
  } | null;
}
