import 'server-only';
import { apiRequest } from './client';

type CmsLocale = 'en' | 'ur';

export interface BlogPostSummary {
  id: string;
  slug: string;
  locale: CmsLocale;
  title: string;
  excerpt: string | null;
  coverUrl: string | null;
  authorName: string;
  tags: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  publishedAt: string | null;
  updatedAt: string;
}

export interface BlogPost extends BlogPostSummary {
  /** Markdown. */
  body: string;
}

export interface Faq {
  id: string;
  locale: CmsLocale;
  category: string;
  question: string;
  answer: string;
  sortOrder: number;
  published: boolean;
}

export function listBlogPosts(query: {
  locale: CmsLocale;
  tag?: string;
  cursor?: string;
  limit?: number;
}): Promise<{ items: BlogPostSummary[]; nextCursor: string | null }> {
  return apiRequest<{ items: BlogPostSummary[]; nextCursor: string | null }>('/cms/blog', {
    query: { limit: 12, ...query },
  });
}

export function getBlogPost(slug: string, locale: CmsLocale): Promise<BlogPost> {
  return apiRequest<BlogPost>(`/cms/blog/${encodeURIComponent(slug)}`, { query: { locale } });
}

export function listFaqs(locale: CmsLocale): Promise<Faq[]> {
  return apiRequest<Faq[]>('/cms/faqs', { query: { locale } });
}
