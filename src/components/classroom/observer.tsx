'use client';

import { EyeIcon, OctagonXIcon, ShieldAlertIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type FormEvent,
} from 'react';
import { toast } from 'sonner';
import {
  endObservationAction,
  escalateAction,
  observeAction,
  saveNotesAction,
  terminateAction,
} from '@/app/[locale]/admin/monitoring/[id]/actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { describedBy, Field } from '@/components/onboarding/field';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import type { PeerRole } from './controller';
import { useClassroom } from './hooks';
import { LiveRoom } from './live-room';

export interface ObservedClass {
  id: string;
  startsAt: string;
  endsAt: string;
  teacherName: string;
  studentName: string;
  statusLabel: string;
}

const subscribeNothing = () => () => undefined;

/** A reason-asking confirm step for escalation and emergency termination. */
function ReasonStep({
  open,
  onOpenChange,
  title,
  description,
  label,
  confirm,
  destructive,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  label: string;
  confirm: string;
  destructive?: boolean;
  onConfirm: (text: string) => Promise<string | null>;
}) {
  const t = useTranslations('observe');
  const tCommon = useTranslations('common');
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (text.trim().length < 10) {
      setError(t('reasonTooShort'));
      return;
    }
    startTransition(async () => {
      const failure = await onConfirm(text.trim());
      if (failure) {
        setError(failure);
        return;
      }
      setText('');
      onOpenChange(false);
    });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={tCommon('close')} className="sm:max-w-lg">
        <form onSubmit={onSubmit} noValidate className="space-y-md">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <Field id="observe-step-text" label={label} error={error}>
            <Textarea
              id="observe-step-text"
              dir="auto"
              rows={4}
              maxLength={4000}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setError(undefined);
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy('observe-step-text', { error })}
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {tCommon('cancel')}
            </Button>
            <Button
              type="submit"
              variant={destructive ? 'destructive' : 'default'}
              disabled={pending}
            >
              {pending ? t('working') : confirm}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Notes, escalation and emergency end, beside the observed class. */
function ModerationPanel({
  logId,
  sessionId,
  info,
  canTerminate,
}: {
  logId: string;
  sessionId: string;
  info: ObservedClass;
  canTerminate: boolean;
}) {
  const t = useTranslations('observe');
  const problem = useProblemMessage();
  const [notes, setNotes] = useState('');
  const [savedNotes, setSavedNotes] = useState('');
  const [saving, startSaving] = useTransition();
  const [escalating, setEscalating] = useState(false);
  const [terminating, setTerminating] = useState(false);

  const saveNotes = () => {
    if (!notes.trim()) return;
    startSaving(async () => {
      const result = await saveNotesAction({ logId, notes: notes.trim() });
      if (!result.ok) {
        toast.error(problem(result.error));
        return;
      }
      setSavedNotes(notes.trim());
      toast.success(t('notesSaved'));
    });
  };

  return (
    <div className="space-y-md p-md sm:p-lg">
      <header className="space-y-1">
        <p className="label-caps text-gold-ink">{t('panelEyebrow')}</p>
        <h2 className="headline text-h3">{t('panelTitle')}</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-sm gap-y-0.5 text-body-sm">
          <dt className="text-ink-3">{t('ustad')}</dt>
          <dd dir="auto">{info.teacherName}</dd>
          <dt className="text-ink-3">{t('student')}</dt>
          <dd dir="auto">{info.studentName}</dd>
          <dt className="text-ink-3">{t('status')}</dt>
          <dd>{info.statusLabel}</dd>
        </dl>
      </header>
      <p className="flex gap-2 rounded-xl border border-gold/50 bg-gold-tint p-sm text-body-sm text-ink-1">
        <EyeIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold-ink" />
        {t('hiddenNotice')}
      </p>
      <section className="space-y-sm" aria-labelledby="notes-title">
        <h3 id="notes-title" className="text-body font-medium">
          {t('notes')}
        </h3>
        <Textarea
          dir="auto"
          rows={6}
          maxLength={4000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          aria-labelledby="notes-title"
          placeholder={t('notesPlaceholder')}
        />
        <div className="flex items-center justify-between gap-sm">
          <span className="text-label text-ink-3">
            {savedNotes && savedNotes === notes.trim() ? t('notesUpToDate') : ''}
          </span>
          <Button size="sm" onClick={saveNotes} disabled={saving || !notes.trim()}>
            {saving ? t('working') : t('saveNotes')}
          </Button>
        </div>
      </section>
      <section className="space-y-sm border-t border-rule pt-md" aria-labelledby="actions-title">
        <h3 id="actions-title" className="text-body font-medium">
          {t('actions')}
        </h3>
        <Button
          variant="outline"
          className="w-full justify-start"
          onClick={() => setEscalating(true)}
        >
          <ShieldAlertIcon aria-hidden="true" />
          {t('escalate')}
        </Button>
        {canTerminate && (
          <Button
            variant="destructive"
            className="w-full justify-start"
            onClick={() => setTerminating(true)}
          >
            <OctagonXIcon aria-hidden="true" />
            {t('terminate')}
          </Button>
        )}
      </section>
      <ReasonStep
        open={escalating}
        onOpenChange={setEscalating}
        title={t('escalateTitle')}
        description={t('escalateBody')}
        label={t('escalateLabel')}
        confirm={t('escalate')}
        onConfirm={async (summary) => {
          const result = await escalateAction({ logId, summary });
          if (!result.ok) return problem(result.error);
          toast.success(t('escalated', { number: result.data.number }));
          return null;
        }}
      />
      <ReasonStep
        open={terminating}
        onOpenChange={setTerminating}
        title={t('terminateTitle')}
        description={t('terminateBody')}
        label={t('terminateLabel')}
        confirm={t('terminate')}
        destructive
        onConfirm={async (reason) => {
          const result = await terminateAction({ sessionId, reason });
          if (!result.ok) return problem(result.error);
          toast.success(t('terminated'));
          return null;
        }}
      />
    </div>
  );
}

/**
 * Staff observation (PRD §11, ARCHITECTURE §5.9): a reason first, logged and
 * audited by the API before a hidden, listen-only token is issued; then the
 * same live room participants use, with moderation tools beside it.
 */
export function ObserveClass({
  info,
  canTerminate,
}: {
  info: ObservedClass;
  canTerminate: boolean;
}) {
  const mounted = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  if (!mounted) return null;
  return <ObserveClient info={info} canTerminate={canTerminate} />;
}

function ObserveClient({ info, canTerminate }: { info: ObservedClass; canTerminate: boolean }) {
  const t = useTranslations('observe');
  const problem = useProblemMessage();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [logId, setLogId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const closed = useRef(new Set<string>());
  // Observers cannot silently re-join: a new observation needs a new reason.
  const { controller, snapshot } = useClassroom({
    mode: 'observer',
    refreshToken: async () => null,
  });

  const start = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (reason.trim().length < 10) {
      setError(t('reasonTooShort'));
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const result = await observeAction({ sessionId: info.id, reason: reason.trim() });
      if (!result.ok) {
        setError(problem(result.error));
        return;
      }
      setLogId(result.data.monitoringLogId);
      try {
        await controller.join({ url: result.data.url, token: result.data.token });
      } catch {
        // Close the log the API just opened, so it doesn't stay open with no observer.
        closed.current.add(result.data.monitoringLogId);
        await endObservationAction({ logId: result.data.monitoringLogId });
        setError(t('joinFailed'));
        setLogId(null);
      }
    });
  };

  const stop = async () => {
    if (logId && !closed.current.has(logId)) {
      closed.current.add(logId);
      await endObservationAction({ logId });
    }
    await controller.leave();
  };

  // The room can end under the observer (class over, emergency end): close the log then too.
  useEffect(() => {
    const over =
      snapshot.phase === 'ended' || snapshot.phase === 'removed' || snapshot.phase === 'replaced';
    if (!logId || !over || closed.current.has(logId)) return;
    closed.current.add(logId);
    void endObservationAction({ logId });
  }, [logId, snapshot.phase]);

  const observing =
    logId &&
    (snapshot.phase === 'connecting' ||
      snapshot.phase === 'connected' ||
      snapshot.phase === 'reconnecting' ||
      snapshot.phase === 'lost');

  if (observing) {
    const expected: { name: string; role: PeerRole }[] = [
      { name: info.teacherName, role: 'USTAD' },
      { name: info.studentName, role: 'STUDENT' },
    ];
    return (
      <LiveRoom
        controller={controller}
        snapshot={snapshot}
        mode="observer"
        heading={t('roomHeading')}
        subheading={`${info.teacherName} · ${info.studentName}`}
        startsAt={info.startsAt}
        endsAt={info.endsAt}
        selfName=""
        expected={expected}
        sideTitle={t('panelTitle')}
        onLeave={() => void stop()}
        side={
          <ModerationPanel
            logId={logId}
            sessionId={info.id}
            info={info}
            canTerminate={canTerminate}
          />
        }
      />
    );
  }

  const finished = logId && snapshot.phase !== 'idle';
  return (
    <div className="grid gap-lg lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      {finished ? (
        <section className="space-y-md rounded-2xl border border-rule bg-paper-raised p-lg">
          <h2 className="headline text-h3">
            {snapshot.phase === 'ended' ? t('endedTitle') : t('stoppedTitle')}
          </h2>
          <p className="text-body text-ink-2">
            {snapshot.phase === 'ended' ? t('endedBody') : t('stoppedBody')}
          </p>
          <div className="flex flex-wrap gap-sm">
            <ButtonLink href="/admin/monitoring">{t('backToBoard')}</ButtonLink>
            <Button
              variant="outline"
              onClick={() => {
                setLogId(null);
                setReason('');
              }}
            >
              {t('observeAgain')}
            </Button>
          </div>
        </section>
      ) : (
        <form
          onSubmit={start}
          noValidate
          className="space-y-md rounded-2xl border border-rule bg-paper-raised p-lg"
          aria-labelledby="observe-title"
        >
          <div className="space-y-xs">
            <h2 id="observe-title" className="headline text-h3">
              {t('reasonTitle')}
            </h2>
            <p className="text-body-sm text-ink-2">{t('reasonBody')}</p>
          </div>
          <Field id="observe-reason" label={t('reasonLabel')} error={error} hint={t('reasonHint')}>
            <Textarea
              id="observe-reason"
              dir="auto"
              rows={4}
              maxLength={1000}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError(undefined);
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy('observe-reason', { error, hint: 'hint' })}
            />
          </Field>
          <Button type="submit" size="lg" disabled={pending}>
            <EyeIcon aria-hidden="true" />
            {pending ? t('starting') : t('start')}
          </Button>
        </form>
      )}
      <aside className="space-y-sm rounded-2xl border border-gold/50 bg-gold-tint p-md text-body-sm text-ink-1">
        <p className="font-medium">{t('rulesTitle')}</p>
        <ul className="list-disc space-y-1 ps-5 text-ink-2">
          <li>{t('rules.hidden')}</li>
          <li>{t('rules.logged')}</li>
          <li>{t('rules.noMedia')}</li>
          <li>{t('rules.disclosed')}</li>
        </ul>
      </aside>
    </div>
  );
}
