'use client';

import { FlagIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { joinTokenAction, sendQualityAction } from '@/app/[locale]/classroom/actions';
import {
  getLessonAction,
  getReadingPositionAction,
  joinAttemptAction,
  listChatAction,
  presenceAction,
  sendChatAction,
  setReadingPositionAction,
} from '@/app/[locale]/classroom/live-actions';
import { useProblemMessage } from '@/components/forms/use-problem-message';
import { LessonForm, type SurahOption } from '@/components/teaching/lesson-form';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import type { ActionError } from '@/lib/api/errors';
import type { Assessment, ClassLesson, ClassSession, JoinToken } from '@/lib/api/classes';
import type {
  NetworkVerdict,
  ReadingPosition,
  ReadingPositionInput,
} from '@/lib/api/classroom-live-shared';
import { ChatPanel, useClassChat } from './chat-panel';
import type { ControllerOptions, PeerRole, TokenGrant } from './controller';
import { DeviceFields, useDeviceLists } from './device-fields';
import { loadPrefs, savePrefs, type DevicePrefs } from './devices';
import { EndClassDialog } from './end-class-dialog';
import { Gate, type GateKind } from './gate';
import { useClassroom, useNow } from './hooks';
import { LiveRoom } from './live-room';
import { NetworkCheckCard } from './network-check-card';
import { Prejoin, type JoinTracks } from './prejoin';
import { Reader } from './reader';
import { newerPosition, ReadingPositionPanel } from './reading-position';
import { ReportDialog } from './report-dialog';
import { SideTabs } from './side-tabs';
import { Tally } from './tally';

/** Tokens live 10 minutes; fetch a new one before joining with an old one. */
const TOKEN_FRESH_MS = 8 * 60_000;
const ENDED_CODES = new Set(['class-finished', 'class-too-late', 'class-not-confirmed']);
/** The Ustad's steps through the ayahs are sent once they settle. */
const POSITION_DEBOUNCE_MS = 250;

type RoomHandlers = Required<Pick<ControllerOptions, 'onMessage' | 'onResync' | 'onHeartbeat'>>;

type TokenState =
  | { status: 'loading' }
  | { status: 'ok'; grant: JoinToken; at: number }
  | { status: 'blocked'; kind: GateKind; opensAt?: string }
  | { status: 'error'; error: ActionError };

function gateFor(error: ActionError): GateKind | null {
  switch (error.code) {
    case 'class-too-early':
      return 'too-early';
    case 'class-not-confirmed':
      return 'not-confirmed';
    case 'class-finished':
      return 'finished';
    case 'class-too-late':
      return 'too-late';
    case 'class-not-found':
      return 'unavailable';
    default:
      return null;
  }
}

/** Status-based gate before asking the API, so a closed class never waits on the network. */
function initialGate(session: ClassSession, now: number): TokenState | null {
  if (session.status === 'TENTATIVE') return { status: 'blocked', kind: 'not-confirmed' };
  if (session.status === 'CANCELLED' || session.status === 'RESCHEDULED') {
    return { status: 'blocked', kind: 'cancelled' };
  }
  const live = ['SCHEDULED', 'WAITING_FOR_USTAD', 'WAITING_FOR_STUDENT', 'IN_PROGRESS'];
  if (!live.includes(session.status)) return { status: 'blocked', kind: 'finished' };
  if (now >= new Date(session.joinClosesAt).getTime())
    return { status: 'blocked', kind: 'too-late' };
  if (now < new Date(session.joinOpensAt).getTime()) {
    return { status: 'blocked', kind: 'too-early', opensAt: session.joinOpensAt };
  }
  return null;
}

const subscribeNothing = () => () => undefined;

export interface ClassroomProps {
  session: ClassSession;
  lesson: ClassLesson | null;
  /** The Ustad's draft or submitted assessment, if any. */
  assessment: Assessment | null;
  surahs: SurahOption[];
  selfName: string;
  /** The viewer's area home, for "back". */
  homeHref: string;
  timeZone: string;
}

/**
 * The participant classroom: gate (not open yet, closed), device check, the
 * live room, and what follows leaving. The token is fetched and the
 * connection warmed while the device check runs, so joining is one tap.
 */
export function Classroom(props: ClassroomProps) {
  // Device APIs and remembered choices exist only in the browser.
  const mounted = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  if (!mounted) return <div className="min-h-dvh bg-paper" aria-busy="true" />;
  return <ClassroomClient {...props} />;
}

function ClassroomClient({
  session,
  lesson: initialLesson,
  assessment,
  surahs,
  selfName,
  homeHref,
  timeZone,
}: ClassroomProps) {
  const t = useTranslations('classroom');
  const format = useFormatter();
  const problem = useProblemMessage();
  const isUstad = session.role === 'USTAD';
  const now = useNow(15_000);
  const [token, setToken] = useState<TokenState>(
    () => initialGate(session, Date.now()) ?? { status: 'loading' },
  );
  const [stage, setStage] = useState<'prejoin' | 'room'>('prejoin');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string>();
  const [lesson, setLesson] = useState(initialLesson);
  const [editingLesson, setEditingLesson] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [prefs, setPrefs] = useState<DevicePrefs>(loadPrefs);
  const lists = useDeviceLists(stage === 'room');
  const fetching = useRef(false);
  const [sideTab, setSideTab] = useState<'lesson' | 'chat'>('lesson');
  const [endOpen, setEndOpen] = useState(false);
  const [position, setPosition] = useState<ReadingPosition | null>(null);
  const [network, setNetwork] = useState<NetworkVerdict>();
  const [startAudioOnly, setStartAudioOnly] = useState(false);
  const positionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadChat = useCallback(async () => {
    const result = await listChatAction({ sessionId: session.id });
    return result.ok ? result.data : null;
  }, [session.id]);
  const postChat = useCallback(
    async (input: { clientId: string; body: string }) => {
      const result = await sendChatAction({ sessionId: session.id, ...input });
      return result.ok
        ? ({ ok: true, message: result.data } as const)
        : ({ ok: false, error: problem(result.error) } as const);
    },
    [problem, session.id],
  );
  const chat = useClassChat({ load: loadChat, send: postChat });
  const { setVisible: setChatVisible } = chat;
  useEffect(() => {
    setChatVisible(stage === 'room' && sideTab === 'chat');
  }, [setChatVisible, sideTab, stage]);

  const reloadLesson = useCallback(async () => {
    const result = await getLessonAction({ sessionId: session.id });
    if (result.ok) setLesson(result.data);
  }, [session.id]);
  const reloadPosition = useCallback(async () => {
    const result = await getReadingPositionAction({ sessionId: session.id });
    if (result.ok) setPosition((current) => newerPosition(current, result.data.position));
  }, [session.id]);

  // The controller is made once; it calls the latest handlers through this ref.
  const handlers = useRef<RoomHandlers | null>(null);
  useEffect(() => {
    handlers.current = {
      onMessage: (topic, data, from) => {
        if (topic === 'chat' && !from) chat.receive(data);
        else if (topic === 'reading' && !from) {
          const next = (data as { position?: ReadingPosition } | null)?.position ?? null;
          setPosition((current) => newerPosition(current, next));
        } else if (topic === 'lesson' && from?.role === 'USTAD' && !isUstad) {
          void reloadLesson();
        }
      },
      onResync: () => {
        void chat.resync();
        void reloadPosition();
        if (!isUstad) void reloadLesson();
      },
      onHeartbeat: (participantSid) => {
        void presenceAction({ sessionId: session.id, participantSid });
      },
    };
  });

  const refreshToken = useCallback(async (): Promise<TokenGrant | null> => {
    const result = await joinTokenAction({ sessionId: session.id });
    if (result.ok) return { url: result.data.url, token: result.data.token };
    if (ENDED_CODES.has(result.error.code)) return null;
    throw new Error(result.error.code);
  }, [session.id]);

  const { controller, snapshot } = useClassroom({
    mode: 'participant',
    refreshToken,
    onSamples: (samples) => {
      void sendQualityAction({ sessionId: session.id, samples });
    },
    onMessage: (...args) => handlers.current?.onMessage(...args),
    onResync: () => handlers.current?.onResync(),
    onHeartbeat: (sid) => handlers.current?.onHeartbeat(sid),
  });

  const fetchToken = useCallback(async () => {
    if (fetching.current) return;
    fetching.current = true;
    const result = await joinTokenAction({ sessionId: session.id });
    fetching.current = false;
    if (result.ok) {
      setToken({ status: 'ok', grant: result.data, at: Date.now() });
      controller.prepare({ url: result.data.url, token: result.data.token });
      return result.data;
    }
    const kind = gateFor(result.error);
    const opensAt = result.error.details?.['opensAt'];
    setToken(
      kind
        ? { status: 'blocked', kind, opensAt: typeof opensAt === 'string' ? opensAt : undefined }
        : { status: 'error', error: result.error },
    );
    return null;
  }, [controller, session.id]);

  // Fetch the token now, or when the room opens.
  useEffect(() => {
    if (token.status === 'loading') {
      const timer = setTimeout(() => void fetchToken(), 0);
      return () => clearTimeout(timer);
    }
    if (token.status === 'blocked' && token.kind === 'too-early' && token.opensAt) {
      const wait = Math.max(0, new Date(token.opensAt).getTime() - Date.now()) + 500;
      const timer = setTimeout(() => setToken({ status: 'loading' }), Math.min(wait, 2 ** 31 - 1));
      return () => clearTimeout(timer);
    }
  }, [token, fetchToken]);

  const join = async (tracks: JoinTracks) => {
    setJoining(true);
    setJoinError(undefined);
    setPrefs(tracks.prefs);
    // Join time runs from the tap to connected, for the classes report.
    const tappedAt = new Date();
    const telemetry = (outcome: 'CONNECTED' | 'FAILED', extra: Record<string, unknown> = {}) =>
      void joinAttemptAction({
        sessionId: session.id,
        outcome,
        joinMs: Date.now() - tappedAt.getTime(),
        attemptedAt: tappedAt.toISOString(),
        ...(network ? { networkVerdict: network } : {}),
        ...extra,
      });
    try {
      let grant = token.status === 'ok' ? token.grant : null;
      if (!grant || (token.status === 'ok' && Date.now() - token.at > TOKEN_FRESH_MS)) {
        grant = (await fetchToken()) ?? null;
      }
      if (!grant) {
        tracks.mic?.stop();
        tracks.camera?.stop();
        return;
      }
      setStage('room');
      await controller.join(
        { url: grant.url, token: grant.token },
        { mic: tracks.mic, camera: tracks.camera },
      );
      const path = await controller.path();
      telemetry('CONNECTED', {
        ...(path?.candidateType ? { candidateType: path.candidateType } : {}),
        ...(path?.protocol ? { protocol: path.protocol } : {}),
      });
      if (startAudioOnly) void controller.setAudioOnly(true).catch(() => undefined);
      if (tracks.prefs.speaker) {
        void controller.switchDevice('audiooutput', tracks.prefs.speaker).catch(() => undefined);
      }
      void reloadPosition();
    } catch (error) {
      telemetry('FAILED', {
        errorCode: (error instanceof Error ? error.name || 'Error' : 'unknown').slice(0, 80),
      });
      setStage('prejoin');
      setJoinError(t('joinFailed'));
    } finally {
      setJoining(false);
    }
  };

  /** The Ustad moves the reading position: shown at once, saved and sent once it settles. */
  const leadPosition = (next: ReadingPositionInput) => {
    setPosition((current) => ({
      ...next,
      updatedAt: new Date().toISOString(),
      seq: Math.max(Date.now(), (current?.seq ?? 0) + 1),
    }));
    if (positionTimer.current) clearTimeout(positionTimer.current);
    positionTimer.current = setTimeout(() => {
      void setReadingPositionAction({ sessionId: session.id, ...next }).then((result) => {
        if (result.ok) setPosition((current) => newerPosition(current, result.data));
      });
    }, POSITION_DEBOUNCE_MS);
  };

  const rejoin = () => {
    setStage('prejoin');
    setToken({ status: 'loading' });
  };

  const updatePrefs = (next: Partial<DevicePrefs>) => {
    setPrefs((current) => {
      const merged = { ...current, ...next };
      savePrefs(merged);
      return merged;
    });
  };

  // ── Copy shared by every state ────────────────────────────────────────────
  const other = isUstad ? session.student.fullName : session.teacher.displayName;
  const heading = t(`heading.${session.kind}`);
  const subheading = t('withPerson', { name: other });
  const when = format.dateTimeRange(new Date(session.startsAt), new Date(session.endsAt), {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  });
  const summary = (
    <dl className="grid gap-x-md gap-y-1 sm:grid-cols-[auto_1fr]">
      <dt className="text-ink-3">{t('summary.when')}</dt>
      <dd>{when}</dd>
      <dt className="text-ink-3">{isUstad ? t('summary.student') : t('summary.ustad')}</dt>
      <dd dir="auto">{other}</dd>
      <dt className="text-ink-3">{t('summary.length')}</dt>
      <dd>{t('summary.minutes', { count: session.durationMinutes })}</dd>
    </dl>
  );
  const assessHref = `/app/ustad/classes/${session.id}#assessment`;
  const readerAside = (
    <div className="rounded-2xl border border-rule bg-paper-raised">
      <Reader lesson={lesson} canEdit={false} />
    </div>
  );

  // ── Before the room ───────────────────────────────────────────────────────
  if (token.status === 'blocked') {
    return (
      <Gate
        kind={token.kind}
        heading={heading}
        summary={summary}
        opensAt={token.opensAt}
        homeHref={homeHref}
        aside={token.kind === 'too-early' ? readerAside : undefined}
        actions={
          isUstad && (token.kind === 'finished' || token.kind === 'too-late') ? (
            <ButtonLink href={assessHref} size="lg">
              {t('recordAssessment')}
            </ButtonLink>
          ) : undefined
        }
      />
    );
  }
  if (token.status === 'error') {
    return (
      <Gate
        kind="unavailable"
        heading={heading}
        summary={<p className="text-danger">{problem(token.error)}</p>}
        homeHref={homeHref}
        actions={
          <Button size="lg" onClick={() => setToken({ status: 'loading' })}>
            {t('tryAgain')}
          </Button>
        }
      />
    );
  }

  // ── After the room ────────────────────────────────────────────────────────
  const after = stage === 'room' ? snapshot.phase : null;
  if (after === 'left' || after === 'ended' || after === 'replaced' || after === 'removed') {
    const stillOpen = now < new Date(session.joinClosesAt).getTime();
    return (
      <Gate
        kind={
          after === 'ended' && snapshot.endedBy === 'USTAD' && !isUstad ? 'ended-by-ustad' : after
        }
        heading={heading}
        summary={summary}
        homeHref={homeHref}
        actions={
          <>
            {(after === 'left' || after === 'replaced') && stillOpen && (
              <Button size="lg" onClick={rejoin}>
                {t('rejoin')}
              </Button>
            )}
            {isUstad && (
              <ButtonLink href={assessHref} size="lg" variant={stillOpen ? 'outline' : 'default'}>
                {t('recordAssessment')}
              </ButtonLink>
            )}
          </>
        }
      />
    );
  }

  if (stage === 'prejoin') {
    return (
      <Prejoin
        heading={heading}
        summary={summary}
        ready={token.status === 'ok'}
        joining={joining}
        error={joinError}
        onJoin={(tracks) => void join(tracks)}
        network={
          <NetworkCheckCard
            sessionId={session.id}
            audioOnly={startAudioOnly}
            onAudioOnly={setStartAudioOnly}
            onResult={(result) => {
              setNetwork(result.verdict);
              if (result.verdict === 'weak') setStartAudioOnly(true);
            }}
          />
        }
      />
    );
  }

  // ── The room ──────────────────────────────────────────────────────────────
  const expected: { name: string; role: PeerRole }[] = isUstad
    ? [{ name: session.student.fullName, role: 'STUDENT' }]
    : [{ name: session.teacher.displayName, role: 'USTAD' }];
  const grant = token.status === 'ok' ? token.grant : null;
  const chatEnabled = grant?.chatEnabled ?? false;
  const currentAyah =
    position?.ayah && position.surahNumber === lesson?.surah?.number ? position.ayah : null;
  const lessonPanel = (
    <>
      <Reader
        lesson={lesson}
        canEdit={isUstad}
        onEdit={() => setEditingLesson(true)}
        currentAyah={currentAyah}
        position={
          lesson?.assignment || position ? (
            <ReadingPositionPanel
              lesson={lesson}
              position={position}
              lead={isUstad}
              onLead={isUstad ? leadPosition : undefined}
            />
          ) : null
        }
      />
      {isUstad && (
        <div className="border-t border-rule">
          <Tally sessionId={session.id} initial={assessment} />
        </div>
      )}
    </>
  );

  return (
    <>
      <LiveRoom
        controller={controller}
        snapshot={snapshot}
        mode="participant"
        heading={heading}
        subheading={subheading}
        startsAt={session.startsAt}
        endsAt={session.endsAt}
        selfName={selfName}
        selfMirror={prefs.mirror}
        expected={expected}
        sideTitle={t('sideTitle')}
        onLeave={() => void controller.leave()}
        onOpenSettings={() => setSettingsOpen(true)}
        canShareScreen={grant?.canShareScreen ?? false}
        onEndClass={isUstad ? () => setEndOpen(true) : undefined}
        menu={
          <DropdownMenuItem onSelect={() => setReportOpen(true)}>
            <FlagIcon aria-hidden="true" />
            {t('reportProblem')}
          </DropdownMenuItem>
        }
        side={
          chatEnabled ? (
            <SideTabs
              label={t('sideTitle')}
              value={sideTab}
              onValueChange={(id) => setSideTab(id === 'chat' ? 'chat' : 'lesson')}
              tabs={[
                { id: 'lesson', label: t('tabs.lesson'), content: lessonPanel },
                {
                  id: 'chat',
                  label: t('tabs.chat'),
                  badge: chat.unread,
                  badgeLabel: t('tabs.unread', { count: chat.unread }),
                  content: (
                    <ChatPanel
                      messages={chat.messages}
                      selfId={grant?.identity}
                      onSend={chat.sendMessage}
                    />
                  ),
                },
              ]}
            />
          ) : (
            lessonPanel
          )
        }
      />

      {isUstad && endOpen && (
        <EndClassDialog
          sessionId={session.id}
          endsAt={session.endsAt}
          open={endOpen}
          onOpenChange={setEndOpen}
          onEnded={() => void controller.endLocally()}
        />
      )}

      <Dialog open={editingLesson} onOpenChange={setEditingLesson}>
        <DialogContent
          closeLabel={t('close')}
          className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
        >
          <DialogHeader>
            <DialogTitle>{t('lessonDialogTitle')}</DialogTitle>
            <DialogDescription>{t('lessonDialogBody')}</DialogDescription>
          </DialogHeader>
          <LessonForm
            sessionId={session.id}
            initial={lesson?.assignment ?? null}
            surahs={surahs}
            onCancel={() => setEditingLesson(false)}
            onSaved={(saved) => {
              setLesson(saved);
              setEditingLesson(false);
              // The learner's page reloads the lesson when it hears this.
              void controller.announceLessonChange().catch(() => undefined);
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent closeLabel={t('close')} className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{t('settingsTitle')}</DialogTitle>
            <DialogDescription>{t('settingsBody')}</DialogDescription>
          </DialogHeader>
          <DeviceFields
            lists={lists}
            mic={prefs.mic}
            camera={prefs.camera}
            speaker={prefs.speaker}
            recitation={prefs.recitation}
            mirror={prefs.mirror}
            onMic={(id) => {
              updatePrefs({ mic: id });
              void controller.switchDevice('audioinput', id).catch(() => undefined);
            }}
            onCamera={(id) => {
              updatePrefs({ camera: id });
              void controller.switchDevice('videoinput', id).catch(() => undefined);
            }}
            onSpeaker={(id) => {
              updatePrefs({ speaker: id });
              void controller.switchDevice('audiooutput', id).catch(() => undefined);
            }}
            onRecitation={(on) => {
              updatePrefs({ recitation: on });
              void controller.setRecitationMode(on, prefs.mic).catch(() => undefined);
            }}
            onMirror={(on) => updatePrefs({ mirror: on })}
          />
        </DialogContent>
      </Dialog>

      <ReportDialog sessionId={session.id} open={reportOpen} onOpenChange={setReportOpen} />
    </>
  );
}
