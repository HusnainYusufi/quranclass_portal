'use client';

import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { DOCUMENT_TYPES, type DocumentType } from '@/lib/api/types';
import { DocumentRow, DocumentUploader } from './document-uploader';
import { MAX_DOCUMENTS, UPLOAD_RULES } from './rules';
import { StepFooter, StepFrame, useWizard } from './wizard-context';

const REQUIRED: readonly DocumentType[] = ['PHOTO', 'CNIC_FRONT', 'CNIC_BACK'];

/** Step 4: identity documents, certificates and an optional introduction video. */
export function DocumentsStep() {
  const t = useTranslations('application.documents');
  const { app } = useWizard();
  const full = app.documents.length >= MAX_DOCUMENTS;

  return (
    <StepFrame
      title={t('title')}
      description={t('description')}
      footer={<StepFooter pending={false} />}
    >
      {full && <p className="text-body-sm text-warn">{t('full', { max: MAX_DOCUMENTS })}</p>}
      <div className="grid gap-md lg:grid-cols-2">
        {DOCUMENT_TYPES.map((type) => {
          const documents = app.documents.filter((document) => document.type === type);
          const rule = UPLOAD_RULES[type];
          const replace = rule.single && documents.length > 0;
          const locked =
            rule.single && documents.some((document) => document.status === 'ACCEPTED');
          return (
            <section
              key={type}
              aria-labelledby={`doc-${type}`}
              className="flex flex-col gap-sm rounded-xl border border-rule p-md"
            >
              <div className="flex flex-wrap items-center gap-xs">
                <h3 id={`doc-${type}`} className="text-body font-medium text-ink-1">
                  {t(`type.${type}`)}
                </h3>
                {REQUIRED.includes(type) ? (
                  <Badge variant="outline">{t('required')}</Badge>
                ) : (
                  <Badge variant="ghost" className="text-ink-3">
                    {t('optional')}
                  </Badge>
                )}
              </div>
              <p className="text-body-sm text-ink-3">{t(`about.${type}`)}</p>
              {documents.length > 0 && (
                <ul className="space-y-xs">
                  {documents.map((document) => (
                    <DocumentRow key={document.id} document={document} />
                  ))}
                </ul>
              )}
              {!locked && (
                <div className="mt-auto">
                  <DocumentUploader
                    type={type}
                    label={replace ? t('replace') : rule.single ? t('upload') : t('add')}
                    disabled={full && !replace}
                  />
                </div>
              )}
            </section>
          );
        })}
      </div>
    </StepFrame>
  );
}
