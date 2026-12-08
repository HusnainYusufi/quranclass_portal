import 'server-only';
import { apiRequest } from './client';
import type {
  AcceptableConsent,
  ChildUpdate,
  ClosureCheck,
  ConsentOverview,
  GuardianConsentView,
  GuardianContact,
  GuardianDecision,
  GuardianLinkView,
  GuardianRequest,
  ProfileUpdate,
} from './account-shared';
import type { Child, Me } from './types';

/** Profile, guardian confirmation, consents and account closure (backend identity, students, accounts). */

const auth = 'required' as const;

/** PATCH /me */
export function updateProfile(input: ProfileUpdate): Promise<Me> {
  return apiRequest<Me>('/me', { method: 'PATCH', body: input, auth });
}

// ── A minor's guardian ──────────────────────────────────────────────────────

export function getMyGuardian(): Promise<GuardianConsentView> {
  return apiRequest<GuardianConsentView>('/me/guardian', { auth });
}

export function changeMyGuardian(input: GuardianContact): Promise<GuardianConsentView> {
  return apiRequest<GuardianConsentView>('/me/guardian', { method: 'PUT', body: input, auth });
}

export function resendGuardianLink(): Promise<GuardianConsentView> {
  return apiRequest<GuardianConsentView>('/me/guardian/resend', { method: 'POST', auth });
}

// ── Requests addressed to the signed-in person ──────────────────────────────

export function listGuardianRequests(): Promise<GuardianRequest[]> {
  return apiRequest<GuardianRequest[]>('/me/guardian-requests', { auth });
}

export function decideGuardianRequest(
  id: string,
  decision: 'confirm' | 'decline',
): Promise<GuardianDecision> {
  return apiRequest<GuardianDecision>(
    `/me/guardian-requests/${encodeURIComponent(id)}/${decision}`,
    { method: 'POST', auth },
  );
}

// ── The emailed link ────────────────────────────────────────────────────────

export function getGuardianLink(token: string): Promise<GuardianLinkView> {
  return apiRequest<GuardianLinkView>(`/guardian-consents/${encodeURIComponent(token)}`, {
    auth: 'none',
  });
}

/** Declining needs no account: the link proves who the guardian is. */
export function declineGuardianLink(token: string): Promise<GuardianDecision> {
  return apiRequest<GuardianDecision>(`/guardian-consents/${encodeURIComponent(token)}/decline`, {
    method: 'POST',
    auth: 'none',
  });
}

export function confirmGuardianLink(token: string): Promise<GuardianDecision> {
  return apiRequest<GuardianDecision>(`/guardian-consents/${encodeURIComponent(token)}/confirm`, {
    method: 'POST',
    auth,
  });
}

// ── Consents ────────────────────────────────────────────────────────────────

export function getConsents(): Promise<ConsentOverview> {
  return apiRequest<ConsentOverview>('/me/consents', { auth });
}

export function acceptConsents(types: AcceptableConsent[]): Promise<ConsentOverview> {
  return apiRequest<ConsentOverview>('/me/consents', { method: 'POST', body: { types }, auth });
}

export function withdrawConsent(id: string): Promise<ConsentOverview> {
  return apiRequest<ConsentOverview>(`/me/consents/${encodeURIComponent(id)}/withdraw`, {
    method: 'POST',
    auth,
  });
}

// ── Closing the account ─────────────────────────────────────────────────────

export function getClosureCheck(): Promise<ClosureCheck> {
  return apiRequest<ClosureCheck>('/me/account/closure', { auth });
}

export function closeAccount(reason?: string): Promise<void> {
  return apiRequest<void>('/me/account/closure', {
    method: 'POST',
    body: { confirm: true, ...(reason ? { reason } : {}) },
    auth,
  });
}

// ── A parent's children ─────────────────────────────────────────────────────

export function updateChild(childUserId: string, input: ChildUpdate): Promise<Child> {
  return apiRequest<Child>(`/me/children/${encodeURIComponent(childUserId)}`, {
    method: 'PATCH',
    body: input,
    auth,
  });
}

export function setChildArchived(childUserId: string, archived: boolean): Promise<Child> {
  return apiRequest<Child>(
    `/me/children/${encodeURIComponent(childUserId)}/${archived ? 'archive' : 'restore'}`,
    { method: 'POST', auth },
  );
}

export function unlinkChild(childUserId: string): Promise<void> {
  return apiRequest<void>(`/me/children/${encodeURIComponent(childUserId)}/guardian`, {
    method: 'DELETE',
    auth,
  });
}
