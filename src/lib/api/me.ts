import 'server-only';
import { cache } from 'react';
import { apiRequest } from './client';
import type { Child, Me, NewChildRequest, OnboardingRequest, PhoneCodeSent } from './types';

/** GET /me. Deduplicated per request. */
export const getMe = cache((): Promise<Me> => apiRequest<Me>('/me', { auth: 'required' }));

/** POST /me/onboarding. Roles are granted in the database, so no token refresh is needed. */
export function completeOnboarding(input: OnboardingRequest): Promise<Me> {
  return apiRequest<Me>('/me/onboarding', { method: 'POST', body: input, auth: 'required' });
}

/** POST /me/phone/verification: sends a 6-digit code by SMS. */
export function requestPhoneCode(phone: string): Promise<PhoneCodeSent> {
  return apiRequest<PhoneCodeSent>('/me/phone/verification', {
    method: 'POST',
    body: { phone },
    auth: 'required',
  });
}

/** POST /me/phone/verification/confirm */
export function confirmPhoneCode(code: string): Promise<Me> {
  return apiRequest<Me>('/me/phone/verification/confirm', {
    method: 'POST',
    body: { code },
    auth: 'required',
  });
}

/** GET /me/children (parents). */
export function listChildren(): Promise<Child[]> {
  return apiRequest<Child[]>('/me/children', { auth: 'required' });
}

/** POST /me/children (parents). */
export function addChild(input: NewChildRequest): Promise<Child> {
  return apiRequest<Child>('/me/children', { method: 'POST', body: input, auth: 'required' });
}
