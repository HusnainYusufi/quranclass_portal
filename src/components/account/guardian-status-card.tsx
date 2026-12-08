import { ShieldAlertIcon, ShieldCheckIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Viewer } from '@/lib/auth/viewer';

/**
 * For a minor who signed up themself: whether their guardian confirmed, and
 * that the guardian books for them (PRD §3, §5). Nothing for adults.
 */
export async function GuardianStatusCard({ viewer }: { viewer: Viewer }) {
  const status = viewer.me.guardianConsent;
  if (!status || status === 'NOT_REQUIRED') return null;
  const t = await getTranslations('account.card');
  const granted = status === 'GRANTED';
  return (
    <section
      aria-labelledby="guardian-card-title"
      className={`mb-lg flex gap-sm rounded-xl border p-md ${
        granted ? 'border-rule bg-paper-raised' : 'border-warn/40 bg-paper-sunken'
      }`}
    >
      {granted ? (
        <ShieldCheckIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-green" />
      ) : (
        <ShieldAlertIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warn" />
      )}
      <div className="space-y-1">
        <h2 id="guardian-card-title" className="font-medium text-ink-1">
          {t(`title.${status}`)}
        </h2>
        <p className="text-body-sm text-ink-2">{t(`body.${status}`)}</p>
        {!granted && (
          <Link
            href="/app/settings#guardian"
            className="inline-flex min-h-11 items-center text-body-sm font-medium text-green underline underline-offset-4"
          >
            {t('manage')}
          </Link>
        )}
      </div>
    </section>
  );
}
