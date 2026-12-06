import { SearchIcon } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/** A plain GET form: works without JavaScript, lands on /verify/<code>. */
export async function VerifyForm({ defaultCode = '' }: { defaultCode?: string }) {
  const t = await getTranslations('learner.verification');
  const locale = await getLocale();
  return (
    <form action={`/${locale}/verify`} method="get" className="space-y-xs">
      <Label htmlFor="verify-code" className="text-body-sm text-ink-2">
        {t('codeLabel')}
      </Label>
      <div className="flex flex-col gap-xs sm:flex-row">
        <Input
          id="verify-code"
          name="code"
          required
          defaultValue={defaultCode}
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          maxLength={10}
          className="tabular uppercase sm:max-w-xs"
        />
        <Button type="submit" variant="outline">
          <SearchIcon aria-hidden="true" />
          {t('check')}
        </Button>
      </div>
    </form>
  );
}
