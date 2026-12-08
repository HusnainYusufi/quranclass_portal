import { ScrollTextIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getConsents } from '@/lib/api/account';
import { getViewer } from '@/lib/auth/viewer';

/**
 * Asks a customer to accept a policy again after its version changed
 * (legal.*Version settings, PRD §28). Quiet when nothing is due.
 */
export async function ConsentBanner() {
  const viewer = await getViewer().catch(() => null);
  if (!viewer || viewer.isStaff || !viewer.me.onboarded) return null;
  const overview = await getConsents().catch(() => null);
  if (!overview || overview.required.length === 0) return null;
  const t = await getTranslations('account.banner');
  return (
    <div
      role="status"
      className="mb-lg flex flex-wrap items-center gap-sm rounded-lg border border-gold/50 bg-gold-tint px-md py-sm"
    >
      <ScrollTextIcon aria-hidden="true" className="size-5 shrink-0 text-gold-ink" />
      <p className="min-w-0 flex-1 text-body-sm text-ink-1">{t('body')}</p>
      <Link
        href="/app/settings#consents"
        className="text-body-sm font-medium text-green underline underline-offset-4"
      >
        {t('review')}
      </Link>
    </div>
  );
}
