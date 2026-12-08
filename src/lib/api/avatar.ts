import 'server-only';
import { apiRequest } from './client';
import type { Me, UploadTicket } from './types';

const auth = 'required' as const;

export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AvatarType = (typeof AVATAR_TYPES)[number];

/** A presigned upload for a profile photo (JPG, PNG or WebP, up to 5 MB). */
export function createAvatarUpload(input: {
  contentType: AvatarType;
  sizeBytes: number;
  fileName?: string;
}): Promise<UploadTicket> {
  return apiRequest<UploadTicket>('/files/uploads', {
    method: 'POST',
    body: { purpose: 'AVATAR', ...input },
    auth,
  });
}

/** Sets or removes (null) the caller's photo after the upload was checked. */
export async function setAvatar(fileId: string | null): Promise<Me> {
  if (fileId) {
    await apiRequest(`/files/${fileId}/complete`, { method: 'POST', auth, timeoutMs: 30_000 });
  }
  return apiRequest<Me>('/me', { method: 'PATCH', body: { avatarFileId: fileId }, auth });
}
