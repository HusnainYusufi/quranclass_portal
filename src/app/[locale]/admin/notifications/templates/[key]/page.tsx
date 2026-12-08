import type { Metadata } from 'next';
import { getFormatter, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Forbidden } from '@/components/admin/forbidden';
import { TemplateEditor } from '@/components/admin-platform/template-editor';
import { DataTable, THead, Th } from '@/components/admin-trust/listing';
import { PageHeader } from '@/components/app/page-header';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { getTemplate } from '@/lib/api/admin-platform';
import { isNotFound } from '@/lib/api/errors';
import { requireArea } from '@/lib/auth/viewer';

type Params = Promise<{ key: string }>;
const KEY = /^[a-z0-9_.-]{3,100}$/;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { key } = await params;
  const t = await getTranslations('admin');
  return { title: `${decodeURIComponent(key)} · ${t('notifications')}` };
}

/** Both languages of one template, its placeholders and its version history. */
async function Template({ params }: { params: Params }) {
  const key = decodeURIComponent((await params).key);
  if (!KEY.test(key)) notFound();
  const viewer = await requireArea('admin');
  const tAdmin = await getTranslations('admin');
  if (!viewer.can('settings.manage') && !viewer.can('audit.read') && !viewer.can('support.handle'))
    return <Forbidden title={tAdmin('notifications')} />;
  const t = await getTranslations('adminPlatform.notifications.editor');
  const tChannel = await getTranslations('adminPlatform.channel');
  const tLanguage = await getTranslations('adminPlatform.language');
  const format = await getFormatter();
  const template = await getTemplate(key).catch((error: unknown) => {
    if (isNotFound(error)) notFound();
    throw error;
  });
  const canEdit = viewer.can('settings.manage');

  return (
    <>
      <PageHeader
        eyebrow={tAdmin('notifications')}
        title={template.key}
        actions={
          <ButtonLink href="/admin/notifications/templates" variant="ghost">
            {t('back')}
          </ButtonLink>
        }
      />
      <p className="mb-md text-body-sm text-ink-3">
        {template.channels.map((channel) => tChannel(channel)).join(' · ')}
      </p>
      {!canEdit && (
        <div className="mb-md">
          <Notice title={t('readOnly')} />
        </div>
      )}
      <section className="mb-md rounded-xl border border-rule bg-paper-raised p-md">
        <h2 className="text-body font-medium text-ink-1">{t('placeholders')}</h2>
        {template.placeholders.length === 0 ? (
          <p className="mt-xs text-body-sm text-ink-3">{t('noPlaceholders')}</p>
        ) : (
          <>
            <ul className="mt-xs flex flex-wrap gap-xs" dir="ltr">
              {template.placeholders.map((placeholder) => (
                <li
                  key={placeholder}
                  className="font-mono rounded-md border border-rule bg-paper-sunken/50 px-2 py-0.5 text-[0.8125rem] text-ink-2"
                >
                  {placeholder}
                </li>
              ))}
            </ul>
            <p className="mt-xs text-body-sm text-ink-3">{t('placeholdersHint')}</p>
          </>
        )}
      </section>
      <div className="grid gap-lg lg:grid-cols-2 lg:items-start">
        {(['en', 'ur'] as const).map((locale) => (
          <TemplateEditor
            key={`${locale}-${template.current[locale]?.title ?? ''}-${template.history.length}`}
            templateKey={template.key}
            locale={locale}
            builtIn={template.builtIn[locale]}
            current={template.current[locale]}
            canEdit={canEdit}
          />
        ))}
      </div>
      <section className="mt-lg">
        <h2 className="mb-sm text-body font-medium text-ink-1">{t('history')}</h2>
        {template.history.length === 0 ? (
          <p className="text-body-sm text-ink-3">{t('historyEmpty')}</p>
        ) : (
          <DataTable caption={t('historyCaption')}>
            <THead>
              <Th>{t('version')}</Th>
              <Th>{t('change')}</Th>
              <Th className="hidden md:table-cell">{t('changedBy')}</Th>
              <Th>{t('when')}</Th>
            </THead>
            <tbody className="divide-y divide-rule">
              {template.history.map((version) => (
                <tr key={version.id}>
                  <td className="px-md py-sm tabular text-ink-2">
                    {tLanguage(version.locale)} v{version.version}
                  </td>
                  <td className="px-md py-sm">
                    {version.reset ? (
                      <span className="text-ink-3">{t('wasReset')}</span>
                    ) : (
                      <span dir={version.locale === 'ur' ? 'rtl' : 'ltr'} lang={version.locale}>
                        <span className="font-medium text-ink-1">{version.title}</span>
                        <span className="block max-w-xl truncate text-body-sm text-ink-3">
                          {version.body}
                        </span>
                      </span>
                    )}
                  </td>
                  <td className="hidden px-md py-sm text-ink-2 md:table-cell">
                    <span dir="auto">{version.createdBy.name}</span>
                  </td>
                  <td className="px-md py-sm text-ink-3">
                    {format.dateTime(new Date(version.createdAt), {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                      timeZone: viewer.me.timezone,
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </section>
    </>
  );
}

export default function TemplatePage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <Template params={params} />
    </Suspense>
  );
}
