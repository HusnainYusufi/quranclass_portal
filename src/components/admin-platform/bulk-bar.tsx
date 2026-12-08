'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import { bulkTicketsAction } from '@/app/[locale]/admin/support/bulk-actions';
import { resendDeliveriesAction } from '@/app/[locale]/admin/notifications/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import type { BulkResult } from '@/lib/api/admin-platform-shared';
import type { ActionResult } from '@/lib/api/errors';

type Kind = 'tickets' | 'deliveries';

type BulkAction = 'assign_me' | 'resolve' | 'close' | 'resend';

const ACTIONS: Record<Kind, readonly BulkAction[]> = {
  tickets: ['assign_me', 'resolve', 'close'],
  deliveries: ['resend'],
};

function run(kind: Kind, action: string, ids: string[]): Promise<ActionResult<BulkResult>> {
  return kind === 'tickets' ? bulkTicketsAction({ ids, action }) : resendDeliveriesAction({ ids });
}

/** The checkbox a row adds to a bulk selection. */
export function BulkCheckbox({ formId, id, label }: { formId: string; id: string; label: string }) {
  return (
    <input
      type="checkbox"
      name="ids"
      value={id}
      form={formId}
      aria-label={label}
      className="relative z-10 size-4 accent-green"
    />
  );
}

/**
 * Applies one action to the rows ticked with {@link BulkCheckbox}. Each item
 * succeeds or fails on its own; failures are listed with their reason.
 */
export function BulkBar({
  formId,
  kind,
  labels,
}: {
  formId: string;
  kind: Kind;
  /** Item labels by ID, to name failures, for example the ticket number. */
  labels: Record<string, string>;
}) {
  const t = useTranslations('adminPlatform.bulk');
  const problem = useProblemMessage();
  const headingId = useId();
  const [count, setCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [failures, setFailures] = useState<{ id: string; reason: string }[]>([]);
  const [pending, startTransition] = useTransition();

  const boxes = () =>
    Array.from(
      document.querySelectorAll<HTMLInputElement>(
        `input[type=checkbox][name=ids][form="${formId}"]`,
      ),
    );

  useEffect(() => {
    const update = () => {
      const all = boxes();
      setTotal(all.length);
      setCount(all.filter((box) => box.checked).length);
    };
    document.addEventListener('change', update);
    update();
    return () => document.removeEventListener('change', update);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formId]);

  const toggleAll = (checked: boolean) => {
    for (const box of boxes()) box.checked = checked;
    setCount(checked ? boxes().length : 0);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const action = submitter?.value ?? '';
    const ids = boxes()
      .filter((box) => box.checked)
      .map((box) => box.value);
    if (ids.length === 0 || !ACTIONS[kind].some((allowed) => allowed === action)) return;
    setFailures([]);
    startTransition(async () => {
      const result = await run(kind, action, ids);
      if (!result.ok) {
        toast.error(problem(result.error));
        return;
      }
      const failed = result.data.results.filter((item) => !item.ok);
      const done = result.data.results.length - failed.length;
      setFailures(
        failed.map((item) => ({
          id: item.id,
          reason: problem({ code: item.code ?? 'unexpected' }),
        })),
      );
      if (failed.length === 0) toast.success(t('done', { count: done }));
      else toast.warning(t('partial', { done, failed: failed.length }));
      toggleAll(false);
    });
  };

  return (
    <section
      aria-labelledby={headingId}
      className="mb-md rounded-xl border border-rule bg-paper-raised p-sm"
    >
      <form id={formId} onSubmit={submit} className="flex flex-wrap items-center gap-sm">
        <h2 id={headingId} className="sr-only">
          {t('title')}
        </h2>
        <label className="inline-flex min-h-11 items-center gap-xs px-xs text-body-sm text-ink-2">
          <input
            type="checkbox"
            className="size-4 accent-green"
            checked={count > 0 && count === total}
            onChange={(event) => toggleAll(event.target.checked)}
          />
          {t('selectAll')}
        </label>
        <span className="text-body-sm text-ink-3" aria-live="polite">
          {t('selected', { count })}
        </span>
        <div className="ms-auto flex flex-wrap gap-xs">
          {ACTIONS[kind].map((action) => (
            <Button
              key={action}
              type="submit"
              name="action"
              value={action}
              variant="outline"
              size="sm"
              disabled={pending || count === 0}
            >
              {t(`action.${action}`)}
            </Button>
          ))}
        </div>
      </form>
      {failures.length > 0 && (
        <div role="alert" className="mt-sm border-t border-rule pt-sm text-body-sm">
          <p className="font-medium text-danger">{t('failedTitle', { count: failures.length })}</p>
          <ul className="mt-xs space-y-0.5 text-ink-2">
            {failures.map((failure) => (
              <li key={failure.id}>
                <span dir="ltr" className="font-mono text-[0.8125rem]">
                  {labels[failure.id] ?? failure.id.slice(0, 8)}
                </span>
                : {failure.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
