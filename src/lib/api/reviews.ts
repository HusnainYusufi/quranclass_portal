import 'server-only';
import { apiRequest } from './client';

/** A published review as the public sees it: first name only (PRD §16). */
export interface PublicReview {
  id: string;
  rating: number;
  comment: string | null;
  authorFirstName: string;
  createdAt: string;
}

export interface OwnReview {
  id: string;
  bookingId: string;
  teacherId: string;
  rating: number;
  comment: string | null;
  status: 'PUBLISHED' | 'HIDDEN';
  createdAt: string;
  updatedAt: string;
}

export function listTeacherReviews(
  teacherId: string,
  query: { cursor?: string; limit?: number } = {},
): Promise<{ items: PublicReview[]; nextCursor: string | null }> {
  return apiRequest<{ items: PublicReview[]; nextCursor: string | null }>(
    `/teachers/${teacherId}/reviews`,
    { query: { limit: 6, ...query } },
  );
}

export function getOwnReview(bookingId: string): Promise<OwnReview> {
  return apiRequest<OwnReview>(`/bookings/${bookingId}/review`, { auth: 'required' });
}

export function createReview(
  bookingId: string,
  body: { rating: number; comment?: string },
): Promise<OwnReview> {
  return apiRequest<OwnReview>(`/bookings/${bookingId}/review`, {
    method: 'POST',
    body,
    auth: 'required',
  });
}

export function updateReview(
  bookingId: string,
  body: { rating?: number; comment?: string | null },
): Promise<OwnReview> {
  return apiRequest<OwnReview>(`/bookings/${bookingId}/review`, {
    method: 'PATCH',
    body,
    auth: 'required',
  });
}
