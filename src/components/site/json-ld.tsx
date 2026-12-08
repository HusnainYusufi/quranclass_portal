import { jsonLd } from '@/lib/site';

/** Structured data for search engines (schema.org). */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      // JSON-LD must be inline; jsonLd() escapes "<" so content cannot close the tag.
      dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
    />
  );
}
