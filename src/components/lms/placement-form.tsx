'use client';

import { CompassIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useState, useTransition, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  createPlacementAction,
  listCurriculaAction,
} from '@/app/[locale]/app/ustad/learning-actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import {
  LEARNER_LEVELS,
  QAIDA_MAX_LESSON,
  SPECIALIZATIONS,
  type CurriculumOption,
  type Placement,
} from '@/lib/api/lms-shared';
import type { LearnerLevel, Specialization } from '@/lib/api/types';

const toInt = (value: string) => (value.trim() ? Number(value) : null);

/**
 * The initial placement (PRD §13): where the learner starts and at what
 * level, with a recommended program. Saving updates the learner's objective
 * and level, and every placement stays in the history below.
 */
export function PlacementForm({
  studentId,
  placements,
  surahs,
  initial,
}: {
  studentId: string;
  placements: Placement[];
  surahs: { number: number; transliteration: string; ayahCount: number }[];
  initial: { specialization: Specialization; level: LearnerLevel } | null;
}) {
  const t = useTranslations('lms.placement');
  const tSpec = useTranslations('enums.specialization');
  const tLevel = useTranslations('enums.level');
  const format = useFormatter();
  const problem = useProblemMessage();
  const [open, setOpen] = useState(placements.length === 0);
  const [specialization, setSpecialization] = useState<Specialization>(
    initial?.specialization ?? 'QAIDA',
  );
  const [level, setLevel] = useState<LearnerLevel>(initial?.level ?? 'BEGINNER');
  const [startingPoint, setStartingPoint] = useState('');
  const [qaidaLesson, setQaidaLesson] = useState('');
  const [surah, setSurah] = useState('');
  const [fromAyah, setFromAyah] = useState('');
  const [curriculumId, setCurriculumId] = useState('');
  const [notes, setNotes] = useState('');
  const [curricula, setCurricula] = useState<CurriculumOption[]>([]);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const chosenSurah = surahs.find((s) => String(s.number) === surah);

  useEffect(() => {
    if (!open) return;
    let live = true;
    void listCurriculaAction().then((result) => {
      if (live && result.ok) setCurricula(result.data);
    });
    return () => {
      live = false;
    };
  }, [open]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const lesson = toInt(qaidaLesson);
    const ayah = toInt(fromAyah);
    if (lesson !== null && (!Number.isInteger(lesson) || lesson < 1 || lesson > QAIDA_MAX_LESSON)) {
      setError(t('qaidaInvalid', { max: QAIDA_MAX_LESSON }));
      return;
    }
    if (
      ayah !== null &&
      (!chosenSurah || !Number.isInteger(ayah) || ayah < 1 || ayah > chosenSurah.ayahCount)
    ) {
      setError(t('ayahInvalid', { max: chosenSurah?.ayahCount ?? 286 }));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await createPlacementAction({
        studentId,
        specialization,
        level,
        startingPoint: startingPoint.trim() || null,
        qaidaLesson: lesson,
        surahNumber: chosenSurah?.number ?? null,
        fromAyah: ayah,
        recommendedCurriculumId: curriculumId || null,
        notes: notes.trim() || null,
      });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      toast.success(t('saved'));
      setOpen(false);
    });
  };

  return (
    <section
      aria-labelledby="placement-title"
      className="rounded-2xl border border-rule bg-paper-raised p-md sm:p-lg"
    >
      <div className="mb-sm flex flex-wrap items-center justify-between gap-sm">
        <h2 id="placement-title" className="headline text-h3">
          {t('title')}
        </h2>
        {!open && (
          <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
            <CompassIcon aria-hidden="true" />
            {t('again')}
          </Button>
        )}
      </div>
      {placements.length > 0 && (
        <ol className="mb-md divide-y divide-rule text-body-sm">
          {placements.map((p) => (
            <li key={p.id} className="py-xs">
              <p className="text-ink-1">
                {tSpec(p.specialization)} · {tLevel(p.level)}
                <span className="text-ink-3">
                  {' '}
                  · {format.dateTime(new Date(p.createdAt), { dateStyle: 'medium' })}
                </span>
              </p>
              <p className="text-ink-2" dir="auto">
                {[
                  p.startingPoint,
                  p.qaidaLesson ? t('qaidaLessonN', { n: p.qaidaLesson }) : null,
                  p.surahNumber
                    ? t('startsAt', {
                        surah:
                          surahs.find((s) => s.number === p.surahNumber)?.transliteration ??
                          String(p.surahNumber),
                        ayah: p.fromAyah ?? 1,
                      })
                    : null,
                  p.recommendedCurriculumTitle
                    ? t('recommended', { title: p.recommendedCurriculumTitle })
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {p.assessedByName && (
                <p className="text-ink-3">{t('by', { name: p.assessedByName })}</p>
              )}
            </li>
          ))}
        </ol>
      )}
      {open && (
        <form onSubmit={submit} noValidate className="space-y-sm">
          <p className="text-body-sm text-ink-3">{t('hint')}</p>
          <div className="grid gap-sm sm:grid-cols-2">
            <Field id="pl-spec" label={t('specialization')}>
              <NativeSelect
                id="pl-spec"
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value as Specialization)}
              >
                {SPECIALIZATIONS.map((value) => (
                  <option key={value} value={value}>
                    {tSpec(value)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field id="pl-level" label={t('level')}>
              <NativeSelect
                id="pl-level"
                value={level}
                onChange={(e) => setLevel(e.target.value as LearnerLevel)}
              >
                {LEARNER_LEVELS.map((value) => (
                  <option key={value} value={value}>
                    {tLevel(value)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            {specialization === 'QAIDA' ? (
              <Field id="pl-qaida" label={t('qaidaLesson')}>
                <Input
                  id="pl-qaida"
                  inputMode="numeric"
                  dir="ltr"
                  value={qaidaLesson}
                  onChange={(e) => setQaidaLesson(e.target.value)}
                />
              </Field>
            ) : (
              <>
                <Field id="pl-surah" label={t('surah')}>
                  <NativeSelect
                    id="pl-surah"
                    value={surah}
                    onChange={(e) => setSurah(e.target.value)}
                  >
                    <option value="">{t('noSurah')}</option>
                    {surahs.map((s) => (
                      <option key={s.number} value={s.number}>
                        {s.number}. {s.transliteration}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field id="pl-ayah" label={t('fromAyah')}>
                  <Input
                    id="pl-ayah"
                    inputMode="numeric"
                    dir="ltr"
                    value={fromAyah}
                    disabled={!surah}
                    onChange={(e) => setFromAyah(e.target.value)}
                  />
                </Field>
              </>
            )}
            <Field id="pl-start" label={t('startingPoint')}>
              <Input
                id="pl-start"
                dir="auto"
                maxLength={200}
                value={startingPoint}
                onChange={(e) => setStartingPoint(e.target.value)}
              />
            </Field>
            <Field id="pl-curriculum" label={t('curriculum')}>
              <NativeSelect
                id="pl-curriculum"
                value={curriculumId}
                onChange={(e) => setCurriculumId(e.target.value)}
              >
                <option value="">{t('noCurriculum')}</option>
                {curricula.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <Field id="pl-notes" label={t('notes')}>
            <Textarea
              id="pl-notes"
              dir="auto"
              rows={3}
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
          {error && (
            <p role="alert" className="text-body-sm text-danger">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-sm">
            {placements.length > 0 && (
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                {t('close')}
              </Button>
            )}
            <Button type="submit" disabled={pending}>
              {pending ? t('saving') : t('save')}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
