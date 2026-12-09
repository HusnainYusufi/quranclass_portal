import { SearchIcon, XIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Input } from '@/components/ui/input';

/**
 * A GET search box for staff lists (PRD §18 searchable tables). The term
 * lives in the URL as `q`, so results can be shared, refreshed and paged;
 * other filters ride along as hidden fields and the cursor is dropped.
 */
export async function SearchBox({
  id,
  value,
  placeholder,
  keep = {},
  pathname,
}: {
  id: string;
  /** The current `q` as typed. */
  value: string;
  placeholder: string;
  /** Other filters to keep, for example the status tab. */
  keep?: Record<string, string | undefined>;
  /** The list's path, for the clear link. */
  pathname: string;
}) {
  const t = await getTranslations('adminPlatform.search');
  const kept = Object.entries(keep).filter((entry): entry is [string, string] => !!entry[1]);
  return (
    <form method="get" action="" role="search" className="mb-md flex flex-wrap gap-sm">
      {kept.map(([name, keptValue]) => (
        <input key={name} type="hidden" name={name} value={keptValue} />
      ))}
      <label htmlFor={id} className="sr-only">
        {t('label')}
      </label>
      <div className="relative min-w-56 flex-1">
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-ink-3"
        />
        <Input
          id={id}
          name="q"
          type="search"
          defaultValue={value}
          minLength={2}
          maxLength={100}
          placeholder={placeholder}
          className="ps-9"
        />
      </div>
      <Button type="submit" variant="outline">
        {t('submit')}
      </Button>
      {value && (
        <ButtonLink href={{ pathname, query: Object.fromEntries(kept) }} variant="ghost">
          <XIcon aria-hidden="true" />
          {t('clear')}
        </ButtonLink>
      )}
    </form>
  );
}
