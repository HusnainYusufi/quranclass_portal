import 'server-only';
import { apiRequest } from './client';
import type { Page } from './types';

export interface NotificationView {
  id: string;
  type: string;
  /** Rendered by the API in the user's preferred language. */
  title: string;
  body: string;
  /** A locale-less portal path such as /app/bookings/…, or null. */
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export const NOTIFICATION_CHANNELS = ['IN_APP', 'EMAIL', 'SMS', 'PUSH', 'WHATSAPP'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export interface NotificationPreferences {
  channels: {
    channel: NotificationChannel;
    enabled: boolean;
    /** In-app and safety messages cannot be switched off. */
    locked: boolean;
    /** False while the platform has no sender for the channel. */
    available: boolean;
  }[];
}

export type PreferenceUpdate = Partial<Record<'EMAIL' | 'SMS' | 'PUSH' | 'WHATSAPP', boolean>>;

export function listNotifications(
  query: { unread?: boolean; cursor?: string; limit?: number } = {},
): Promise<Page<NotificationView>> {
  return apiRequest<Page<NotificationView>>('/notifications', {
    auth: 'required',
    query: {
      limit: query.limit ?? 30,
      cursor: query.cursor,
      unread: query.unread === undefined ? undefined : String(query.unread),
    },
  });
}

export async function getUnreadCount(): Promise<number> {
  const { count } = await apiRequest<{ count: number }>('/notifications/unread-count', {
    auth: 'required',
    timeoutMs: 3_000,
  });
  return count;
}

export function markNotificationRead(id: string): Promise<NotificationView> {
  return apiRequest<NotificationView>(`/notifications/${id}/read`, {
    method: 'POST',
    auth: 'required',
  });
}

export function markAllNotificationsRead(): Promise<{ updated: number }> {
  return apiRequest<{ updated: number }>('/notifications/read-all', {
    method: 'POST',
    auth: 'required',
  });
}

export function getNotificationPreferences(): Promise<NotificationPreferences> {
  return apiRequest<NotificationPreferences>('/me/notification-preferences', {
    auth: 'required',
  });
}

export function updateNotificationPreferences(
  body: PreferenceUpdate,
): Promise<NotificationPreferences> {
  return apiRequest<NotificationPreferences>('/me/notification-preferences', {
    method: 'PUT',
    body,
    auth: 'required',
  });
}
