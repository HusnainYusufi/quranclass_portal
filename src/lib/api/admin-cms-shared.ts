/** Constants shared with Client Components (no server-only imports here). */

export const CMS_LOCALES = ['en', 'ur'] as const;
export type CmsLocale = (typeof CMS_LOCALES)[number];

export const CMS_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type CmsImageType = (typeof CMS_IMAGE_TYPES)[number];

export const CMS_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
