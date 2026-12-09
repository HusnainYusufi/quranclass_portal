import 'server-only';
import { apiSend } from './bookings';
import { apiRequest } from './client';
import type {
  Announcement,
  AnnouncementAudience,
  AnnouncementStatus,
  MyAnnouncement,
} from './lms-shared';
import type { Page } from './types';

/** Dashboard announcements (PRD §16): read by everyone, written by content staff. */

const auth = 'required' as const;

export async function listMyAnnouncements(locale: 'en' | 'ur'): Promise<MyAnnouncement[]> {
  const result = await apiRequest<{ items: MyAnnouncement[] }>('/me/announcements', {
    auth,
    query: { locale },
  });
  return result.items;
}

export interface AnnouncementInput {
  title: string;
  titleUr?: string | null;
  body: string;
  bodyUr?: string | null;
  audience: AnnouncementAudience;
  locale?: 'en' | 'ur' | null;
  pinned: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
}

export function listAnnouncements(
  query: { status?: AnnouncementStatus; cursor?: string; limit?: number } = {},
): Promise<Page<Announcement>> {
  return apiRequest<Page<Announcement>>('/admin/announcements', {
    auth,
    query: { limit: 20, ...query },
  });
}

export function getAnnouncement(id: string): Promise<Announcement> {
  return apiRequest<Announcement>(`/admin/announcements/${id}`, { auth });
}

export function createAnnouncement(input: AnnouncementInput): Promise<Announcement> {
  return apiSend<Announcement>('/admin/announcements', {
    body: input,
    headers: { 'Idempotency-Key': crypto.randomUUID() },
  });
}

export function updateAnnouncement(
  id: string,
  input: Partial<AnnouncementInput>,
): Promise<Announcement> {
  return apiRequest<Announcement>(`/admin/announcements/${id}`, {
    method: 'PATCH',
    body: input,
    auth,
  });
}

export function setAnnouncementStatus(
  id: string,
  action: 'publish' | 'archive',
): Promise<Announcement> {
  return apiRequest<Announcement>(`/admin/announcements/${id}/${action}`, {
    method: 'POST',
    auth,
  });
}
