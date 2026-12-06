'use client';

import { PlusIcon, RotateCcwIcon, XIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { saveSettingAction } from '@/app/[locale]/admin/settings/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import type { InterviewScoring, SystemSetting } from '@/lib/api/types';
import { cn } from '@/lib/utils';
import type { SettingKind } from './meta';
import { ScoringEditor, scoringSummary } from './scoring-editor';

interface SettingEditorProps {
  setting: SystemSetting;
  kind: SettingKind | null;
  label: string;
  description: string;
}

/** Turns a value into the text an input holds. */
function toDraft(value: unknown, kind: SettingKind | null): string {
  if (!kind) return JSON.stringify(value, null, 2);
  switch (kind.kind) {
    case 'percentBp':
      return String(Number(value) / 100);
    case 'money':
      return String(Number(value) / 100);
    case 'int':
    case 'version':
    case 'enum':
      return String(value);
    default:
      return '';
  }
}

/** One setting: current value, an editor fitted to its type, save and reset to default. */
export function SettingEditor({ setting, kind, label, description }: SettingEditorProps) {
  const t = useTranslations('settings');
  const format = useFormatter();
  const problem = useProblemMessage();
  const [draft, setDraft] = useState(() => toDraft(setting.value, kind));
  const [list, setList] = useState<number[]>(() =>
    Array.isArray(setting.value) ? (setting.value as number[]) : [],
  );
  const [adding, setAdding] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const id = `setting-${setting.key.replaceAll('.', '-')}`;

  const display = (value: unknown): string => {
    if (!kind) return JSON.stringify(value);
    switch (kind.kind) {
      case 'int':
        return t(`unit.${kind.unit}`, { count: Number(value) });
      case 'percentBp':
        return format.number(Number(value) / 10_000, {
          style: 'percent',
          maximumFractionDigits: 2,
        });
      case 'money':
        return format.number(Number(value) / 100, {
          style: 'currency',
          currency: 'PKR',
          maximumFractionDigits: 0,
        });
      case 'boolean':
        return value ? t('on') : t('off');
      case 'enum':
        return value === 'WEEKLY' || value === 'MONTHLY' ? t(`option.${value}`) : String(value);
      case 'intList':
        return Array.isArray(value) && value.length > 0
          ? value.map((item) => t('unit.minutes', { count: Number(item) })).join(', ')
          : t('none');
      case 'version':
        return String(value);
      case 'scoring':
        return scoringSummary(value as InterviewScoring);
    }
  };

  const save = (value: unknown, done = t('saved', { label })) => {
    setError(undefined);
    startTransition(async () => {
      const result = await saveSettingAction({ key: setting.key, value });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(done);
    });
  };

  /** The value the editor holds now, or an error message. */
  const parse = (): { value: unknown } | { error: string } => {
    if (!kind) {
      try {
        return { value: JSON.parse(draft) as unknown };
      } catch {
        return { error: t('errorJson') };
      }
    }
    switch (kind.kind) {
      case 'int': {
        const value = Number(draft);
        return Number.isInteger(value) && value >= kind.min && value <= kind.max
          ? { value }
          : { error: t('errorRange', { min: kind.min, max: kind.max }) };
      }
      case 'percentBp': {
        const value = Math.round(Number(draft) * 100);
        return Number.isFinite(value) && value >= kind.min && value <= kind.max
          ? { value }
          : { error: t('errorRange', { min: kind.min / 100, max: kind.max / 100 }) };
      }
      case 'money': {
        const value = Math.round(Number(draft.replace(/,/g, '')) * 100);
        return Number.isFinite(value) && value >= kind.min && value <= kind.max
          ? { value }
          : { error: t('errorRange', { min: kind.min / 100, max: kind.max / 100 }) };
      }
      case 'intList':
        return list.length >= kind.minItems ? { value: list } : { error: t('errorListEmpty') };
      case 'version':
        return draft.trim() ? { value: draft.trim() } : { error: t('errorVersion') };
      default:
        return { value: draft };
    }
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = parse();
    if ('error' in parsed) {
      setError(parsed.error);
      return;
    }
    save(parsed.value);
  };

  const reset = () => {
    setDraft(toDraft(setting.defaultValue, kind));
    if (Array.isArray(setting.defaultValue)) setList(setting.defaultValue as number[]);
    save(setting.defaultValue, t('resetDone', { label }));
  };

  const addItem = () => {
    if (!kind || kind.kind !== 'intList') return;
    const value = Number(adding);
    if (!Number.isInteger(value) || value < kind.min || value > kind.max) {
      setError(t('errorRange', { min: kind.min, max: kind.max }));
      return;
    }
    if (list.length >= kind.maxItems) {
      setError(t('errorListFull', { max: kind.maxItems }));
      return;
    }
    setError(undefined);
    setList((current) => [...new Set([...current, value])].sort((a, b) => b - a));
    setAdding('');
  };

  const current = (() => {
    const parsed = parse();
    return 'value' in parsed ? JSON.stringify(parsed.value) : null;
  })();
  const dirty =
    kind?.kind !== 'boolean' &&
    kind?.kind !== 'scoring' &&
    current !== JSON.stringify(setting.value);
  const errorId = `${id}-error`;

  let editor: ReactNode;
  if (!kind) {
    editor = (
      <Textarea
        id={id}
        dir="ltr"
        rows={4}
        className="font-mono text-sm"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        aria-describedby={error ? errorId : undefined}
      />
    );
  } else if (kind.kind === 'boolean') {
    editor = (
      <Switch
        id={id}
        checked={Boolean(setting.value)}
        disabled={pending}
        onCheckedChange={(checked) => save(checked)}
        aria-label={label}
      />
    );
  } else if (kind.kind === 'enum') {
    editor = (
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-xs">
        {kind.options.map((option) => (
          <label
            key={option}
            className={cn(
              'inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-body-sm transition-colors',
              'has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
              draft === option
                ? 'border-green bg-green-tint text-green-strong'
                : 'border-rule-strong text-ink-2',
            )}
          >
            <input
              type="radio"
              name={id}
              value={option}
              checked={draft === option}
              onChange={() => setDraft(option)}
              className="sr-only"
            />
            {t(`option.${option}`)}
          </label>
        ))}
      </div>
    );
  } else if (kind.kind === 'intList') {
    editor = (
      <div className="space-y-xs">
        <ul className="flex flex-wrap gap-xs" aria-label={label}>
          {list.map((item) => (
            <li
              key={item}
              className="inline-flex min-h-9 items-center gap-1 rounded-full bg-green-tint ps-3 pe-1 text-body-sm text-green-strong"
            >
              {t('unit.minutes', { count: item })}
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="relative size-7 rounded-full after:absolute after:-inset-2 after:content-['']"
                onClick={() => setList((values) => values.filter((value) => value !== item))}
                aria-label={t('removeItem', { item: t('unit.minutes', { count: item }) })}
              >
                <XIcon aria-hidden="true" className="size-3.5" />
              </Button>
            </li>
          ))}
        </ul>
        {list.length < kind.maxItems && (
          <div className="flex gap-xs">
            <label htmlFor={id} className="sr-only">
              {t('addItemLabel')}
            </label>
            <Input
              id={id}
              inputMode="numeric"
              className="w-32 tabular"
              placeholder={t('minutesPlaceholder')}
              value={adding}
              onChange={(e) => setAdding(e.target.value.replace(/\D/g, ''))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addItem();
                }
              }}
              aria-describedby={error ? errorId : undefined}
            />
            <Button type="button" variant="outline" onClick={addItem}>
              <PlusIcon aria-hidden="true" />
              {t('add')}
            </Button>
          </div>
        )}
      </div>
    );
  } else if (kind.kind === 'scoring') {
    editor = (
      <ScoringEditor
        value={setting.value as InterviewScoring}
        pending={pending}
        onSave={(value) => save(value)}
      />
    );
  } else {
    const affix =
      kind.kind === 'money'
        ? 'PKR'
        : kind.kind === 'percentBp'
          ? '%'
          : kind.kind === 'int'
            ? t(`unitShort.${kind.unit}`)
            : null;
    editor = (
      <div dir={kind.kind === 'version' ? undefined : 'ltr'} className="relative w-full max-w-56">
        <Input
          id={id}
          inputMode={kind.kind === 'version' ? 'text' : 'decimal'}
          className={cn('tabular', affix && 'pe-16')}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-describedby={error ? errorId : undefined}
          aria-invalid={error ? true : undefined}
        />
        {affix && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-body-sm text-ink-3"
          >
            {affix}
          </span>
        )}
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid gap-sm py-md md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-lg"
    >
      <div className="space-y-0.5">
        <label
          htmlFor={kind?.kind === 'enum' || kind?.kind === 'scoring' ? undefined : id}
          className="text-body-sm font-medium text-ink-1"
        >
          {label}
        </label>
        <p className="text-body-sm text-ink-3">{description}</p>
        <p className="text-body-sm text-ink-3">
          {setting.isDefault ? (
            <span className="text-ink-3">{t('isDefault')}</span>
          ) : (
            <span className="text-gold-ink">
              {t('changedFrom', { value: display(setting.defaultValue) })}
            </span>
          )}
        </p>
      </div>
      <div className="space-y-xs">
        {editor}
        {error && (
          <p id={errorId} role="alert" className="text-body-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-xs">
          {dirty && (
            <Button type="submit" disabled={pending}>
              {pending ? t('saving') : t('save')}
            </Button>
          )}
          {!setting.isDefault && (
            <Button type="button" variant="ghost" onClick={reset} disabled={pending}>
              <RotateCcwIcon aria-hidden="true" />
              {t('reset')}
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
