import 'server-only';
import { apiRequest } from './client';
import type { PushConfig } from './admin-platform-shared';

const auth = 'required' as const;

/** Whether browser push is set up, its public key, and how many browsers this user subscribed. */
export function getPushConfig(): Promise<PushConfig> {
  return apiRequest<PushConfig>('/me/push', { auth });
}

export interface BrowserSubscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  expirationTime?: number | null;
  userAgent?: string;
}

export function subscribePush(subscription: BrowserSubscription): Promise<PushConfig> {
  return apiRequest<PushConfig>('/me/push/subscriptions', {
    method: 'POST',
    body: subscription,
    auth,
  });
}

export function unsubscribePush(endpoint: string): Promise<PushConfig> {
  return apiRequest<PushConfig>('/me/push/subscriptions/remove', {
    method: 'POST',
    body: { endpoint },
    auth,
  });
}
