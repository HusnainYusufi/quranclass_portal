import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { unstable_rethrow } from 'next/navigation';
import { Suspense } from 'react';
import { ApplicationWizard } from '@/components/application/application-wizard';
import { EDITABLE_STATUSES } from '@/components/application/rules';
import { StartApplication } from '@/components/application/start-application';
import { StatusTracker } from '@/components/application/status-tracker';
import { PageHeader } from '@/components/app/page-header';
import { Badge } from '@/components/ui/badge';
import { getMyApplication } from '@/lib/api/applications';
import { isNotFound } from '@/lib/api/errors';
import type { Application } from '@/lib/api/types';
import { requireArea } from '@/lib/auth/viewer';
import { AreaSkeleton } from '../area-skeleton';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('application');
  return { title: t('metaTitle') };
}

async function loadApplication(): Promise<Application | null> {
  try {
    return await getMyApplication();
  } catch (error) {
    unstable_rethrow(error);
    if (isNotFound(error)) return null;
    throw error;
  }
}

/** The applicant home (PRD §6): start, fill in and follow the Ustad application. */
async function ApplicationHome() {
  const viewer = await requireArea('application');
  const t = await getTranslations('application');
  const tStatus = await getTranslations('enums.applicationStatus');
  const app = await loadApplication();

  if (!app) {
    return (
      <>
        <PageHeader eyebrow={t('eyebrow')} title={t('startTitle')} />
        <StartApplication defaultName={viewer.me.fullName} />
      </>
    );
  }

  const editable = EDITABLE_STATUSES.includes(app.status);
  return (
    <>
      <PageHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        actions={
          <Badge
            variant={app.status === 'REJECTED' ? 'destructive' : 'outline'}
            className="h-8 px-3 text-body-sm"
          >
            {tStatus(app.status)}
          </Badge>
        }
      />
      {app.status === 'DOCUMENTS_REQUIRED' && (
        <section
          role="alert"
          aria-labelledby="documents-required"
          className="mb-lg rounded-2xl border border-gold/50 bg-gold-tint p-lg"
        >
          <h2 id="documents-required" className="headline text-h3">
            {t('documentsRequired.title')}
          </h2>
          {app.documentsRequestNote && (
            <blockquote
              dir="auto"
              className="mt-sm border-s-2 border-gold ps-md text-body text-ink-1"
            >
              {app.documentsRequestNote}
            </blockquote>
          )}
          <p className="mt-sm text-body-sm text-ink-2">{t('documentsRequired.body')}</p>
        </section>
      )}
      {editable ? (
        <ApplicationWizard initial={app} phoneVerified={viewer.me.phoneVerified} />
      ) : (
        <StatusTracker app={app} timeZone={viewer.me.timezone} />
      )}
    </>
  );
}

export default function ApplicationPage() {
  return (
    <Suspense fallback={<AreaSkeleton />}>
      <ApplicationHome />
    </Suspense>
  );
}
