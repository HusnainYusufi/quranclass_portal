import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { OnboardingFlow } from '@/components/onboarding/onboarding-flow';
import { Skeleton } from '@/components/ui/skeleton';
import { redirect } from '@/i18n/navigation';
import type { AccountType } from '@/lib/api/types';
import { homeFor, requireViewer } from '@/lib/auth/viewer';
import { getLocale } from 'next-intl/server';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Only guardian links may be returned to after sign-up (no open redirects). */
const NEXT_PATH = /^\/guardian-consent\/[0-9a-f-]{36}\.[0-9a-f]{64}$/;

const PRESELECT: Record<string, AccountType> = {
  student: 'STUDENT',
  parent: 'PARENT',
  ustad: 'USTAD_APPLICANT',
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('onboarding');
  return { title: t('metaTitle'), robots: { index: false } };
}

async function Gate({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await requireViewer();
  if (viewer.me.onboarded) {
    return redirect({ href: homeFor(viewer), locale: await getLocale() });
  }
  const params = await searchParams;
  const as = params.as;
  const preselected = typeof as === 'string' ? PRESELECT[as] : undefined;
  const next =
    typeof params.next === 'string' && NEXT_PATH.test(params.next) ? params.next : undefined;
  return (
    <OnboardingFlow
      name={viewer.me.fullName || null}
      phoneVerified={viewer.me.phoneVerified}
      phone={viewer.me.phone}
      initialAccountType={preselected}
      next={next}
    />
  );
}

/** First-run setup (PRD §5): phone, account type, profile, learning, agreements. */
export default function OnboardingPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense
        fallback={
          <div className="space-y-md pt-lg">
            <Skeleton className="block h-10 w-72" />
            <Skeleton className="block h-80 w-full rounded-xl" />
          </div>
        }
      >
        <Gate searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
