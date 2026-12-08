import 'server-only';
import { apiRequest } from './client';
import type { ReviewDimensions } from './reviews';
import type { Page } from './types';

/** Review moderation (backend `reviews` module). Reviews publish at once; staff hide or restore. */

export const REVIEW_STATUSES = ['PUBLISHED', 'HIDDEN'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export interface AdminReview {
  id: string;
  bookingId: string;
  teacherId: string;
  rating: number;
  comment: string | null;
  status: ReviewStatus;
  createdAt: string;
  updatedAt: string;
  authorId: string;
  authorName: string;
  moderatedById: string | null;
  moderationNote: string | null;
  /** Sub-ratings 1–5 (PRD §21); null on older reviews. */
  dimensions?: ReviewDimensions;
}

const auth = 'required' as const;

export function listAdminReviews(query: {
  status?: ReviewStatus;
  teacherId?: string;
  maxRating?: number;
  cursor?: string;
  limit?: number;
}): Promise<Page<AdminReview>> {
  return apiRequest<Page<AdminReview>>('/admin/reviews', { query, auth });
}

export function moderateReview(
  id: string,
  action: 'hide' | 'restore',
  reason: string,
): Promise<AdminReview> {
  return apiRequest<AdminReview>(`/admin/reviews/${id}/${action}`, {
    method: 'POST',
    body: { reason },
    auth,
  });
}
