'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';
import {
  acceptConsentsAction,
  withdrawConsentAction,
} from '@/app/[locale]/app/(account)/settings/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import type { ConsentOverview } from '@/lib/api/account-shared';

/** Legal pages each policy is published at, when the portal has one. */
const POLICY_LINK: Partial<Record<string, string>> = {
  TERMS: '/legal/terms',
  PRIVACY: '/legal/privacy',
};

/**
 * What the person agreed to and when (PRD §28): accept a policy's new
 * version, or withdraw the class monitoring notice (which stops joining
 * classes until accepted again).
 */
export function ConsentsPanel({
  overview,
  timeZone,
  readOnly = false,
}: {
  overview: ConsentOverview;
  timeZone: string;
  /** Staff view of someone else's consents. */
  readOnly?: boolean;
}) {
  const t = useTranslations('account.consents');
  const format = useFormatter();
  const problem = useProblemMessage();
  const [pending, startTransition] = useTransition();
  const label = (type: string) =>
    t.has(`type.${type}` as never) ? t(`type.${type}` as never) : type;
  const when = (iso: string) => format.dateTime(new Date(iso), { dateStyle: 'medium', timeZone });

  const accept = () =>
    startTransition(async () => {
      const result = await acceptConsentsAction(overview.required.map((r) => r.type));
      if (result.ok) toast.success(t('accepted'));
      else toast.error(problem(result.error));
    });
  const withdraw = (id: string) =>
    startTransition(async () => {
      const result = await withdrawConsentAction(id);
      if (result.ok) toast.success(t('withdrawn'));
      else toast.error(problem(result.error));
    });

  return (
    <div className="space-y-md">
      {overview.required.length > 0 && (
        <div className="space-y-sm rounded-lg border border-gold/50 bg-gold-tint p-md">
          <p className="font-medium text-ink-1">{t('requiredTitle')}</p>
          <ul className="list-inside list-disc text-body-sm text-ink-2">
            {overview.required.map((item) => (
              <li key={item.type}>
                {POLICY_LINK[item.type] ? (
                  <Link
                    href={POLICY_LINK[item.type]!}
                    className="text-green underline underline-offset-4"
                  >
                    {label(item.type)}
                  </Link>
                ) : (
                  label(item.type)
                )}{' '}
                <span dir="ltr" className="text-ink-3">
                  ({item.version})
                </span>
              </li>
            ))}
          </ul>
          {!readOnly && (
            <Button size="sm" disabled={pending} onClick={accept}>
              {t('accept')}
            </Button>
          )}
        </div>
      )}
      {overview.items.length === 0 ? (
        <p className="text-body-sm text-ink-3">{t('empty')}</p>
      ) : (
        <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-paper-raised">
          {overview.items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-sm p-md">
              <div className="min-w-0 space-y-0.5">
                <p className="text-body font-medium text-ink-1">
                  {label(item.type)}{' '}
                  <span dir="ltr" className="text-body-sm font-normal text-ink-3">
                    {item.version}
                  </span>
                </p>
                <p className="text-body-sm text-ink-3">
                  {item.aboutMe ? t('aboutYou') : t('aboutChild', { name: item.subjectName })} ·{' '}
                  {item.revokedAt
                    ? t('withdrawnOn', { date: when(item.revokedAt) })
                    : t('givenOn', { date: when(item.createdAt) })}
                  {!item.revokedAt && !item.current && ` · ${t('outdated')}`}
                </p>
              </div>
              {!readOnly && item.withdrawable && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={pending}
                  onClick={() => withdraw(item.id)}
                >
                  {t('withdraw')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!readOnly && <p className="text-body-sm text-ink-3">{t('monitoringNote')}</p>}
    </div>
  );
}
