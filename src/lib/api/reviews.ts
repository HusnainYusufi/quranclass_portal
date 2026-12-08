import 'server-only';
import { apiRequest } from './client';

/** A published review as the public sees it: first name only (PRD §16). */
export interface PublicReview {
  id: string;
  rating: number;
  comment: string | null;
  authorFirstName: string;
  createdAt: string;
  dimensions?: ReviewDimensions;
}

/** Sub-ratings 1–5 (PRD §21); null on reviews written before they existed. */
export interface ReviewDimensions {
  teachingQuality: number | null;
  quranKnowledge: number | null;
  communication: number | null;
  punctuality: number | null;
  professionalism: number | null;
}

type DimensionInput = { [K in keyof ReviewDimensions]: number };

/** GET /teachers/:id/reviews/summary: average, stars and sub-rating averages. */
export interface ReviewSummary {
  teacherId: string;
  count: number;
  average: number | null;
  distribution: Record<'1' | '2' | '3' | '4' | '5', number>;
  dimensions: ReviewDimensions;
}

export function getReviewSummary(teacherId: string): Promise<ReviewSummary> {
  return apiRequest<ReviewSummary>(`/teachers/${teacherId}/reviews/summary`);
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
  dimensions?: ReviewDimensions;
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
  body: { rating: number; comment?: string } & DimensionInput,
): Promise<OwnReview> {
  return apiRequest<OwnReview>(`/bookings/${bookingId}/review`, {
    method: 'POST',
    body,
    auth: 'required',
  });
}

export function updateReview(
  bookingId: string,
  body: { rating?: number; comment?: string | null } & Partial<DimensionInput>,
): Promise<OwnReview> {
  return apiRequest<OwnReview>(`/bookings/${bookingId}/review`, {
    method: 'PATCH',
    body,
    auth: 'required',
  });
}
