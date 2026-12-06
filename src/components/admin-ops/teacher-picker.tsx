'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { searchTeachersAction, type TeacherOption } from '@/app/[locale]/admin/catalog/actions';
import { describedBy, Field } from '@/components/onboarding/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';

/** Wait this long after the last keystroke before searching. */
const DEBOUNCE_MS = 300;
/** The directory searches names from 2 characters. */
const MIN_QUERY = 2;

/**
 * Ustad picker backed by the staff directory (GET /admin/teacher-directory),
 * which includes unpublished Ustads. Typing narrows the list by name; the
 * chosen Ustad stays selectable while other results come and go.
 */
export function TeacherPicker({
  id,
  label,
  initial,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  /** The first page of the directory, loaded with the page. */
  initial: TeacherOption[];
  value: string;
  onChange: (teacherId: string) => void;
  error?: string;
}) {
  const t = useTranslations('adminOps.teacherPicker');
  const tCommon = useTranslations('adminOps.common');
  const tStatus = useTranslations('enums.teacherStatus');
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState(initial);
  const [state, setState] = useState<'idle' | 'searching' | 'failed'>('idle');
  const [chosen, setChosen] = useState(() => initial.find((option) => option.id === value));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Only the newest search may update the list. */
  const latest = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  function search(next: string) {
    setQuery(next);
    clearTimeout(timer.current);
    latest.current += 1;
    const q = next.trim();
    if (q.length < MIN_QUERY) {
      setOptions(initial);
      setState('idle');
      return;
    }
    setState('searching');
    const ticket = latest.current;
    timer.current = setTimeout(async () => {
      const result = await searchTeachersAction({ q });
      if (ticket !== latest.current) return;
      if (result.ok) {
        setOptions(result.data);
        setState('idle');
      } else {
        setState('failed');
      }
    }, DEBOUNCE_MS);
  }

  const shown =
    chosen && !options.some((option) => option.id === chosen.id) ? [chosen, ...options] : options;
  const optionLabel = (option: TeacherOption) =>
    option.status === 'ACTIVE' || !tStatus.has(option.status as 'ACTIVE')
      ? option.displayName
      : `${option.displayName} (${tStatus(option.status as 'ACTIVE')})`;
  const searched = query.trim().length >= MIN_QUERY;

  return (
    <Field id={id} label={label} error={error}>
      <div className="grid gap-xs">
        <Input
          type="search"
          id={`${id}-search`}
          aria-label={t('searchLabel')}
          aria-controls={id}
          placeholder={t('placeholder')}
          autoComplete="off"
          dir="auto"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <NativeSelect
          id={id}
          value={value}
          onChange={(e) => {
            setChosen(shown.find((option) => option.id === e.target.value));
            onChange(e.target.value);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={[describedBy(id, { error }), `${id}-status`].filter(Boolean).join(' ')}
        >
          <option value="">{tCommon('choose')}</option>
          {shown.map((option) => (
            <option key={option.id} value={option.id}>
              {optionLabel(option)}
            </option>
          ))}
        </NativeSelect>
        <p id={`${id}-status`} aria-live="polite" className="min-h-5 text-body-sm text-ink-3">
          {state === 'searching'
            ? t('searching')
            : state === 'failed'
              ? t('failed')
              : searched
                ? t('results', { count: options.length })
                : t('typeToSearch')}
        </p>
      </div>
    </Field>
  );
}
