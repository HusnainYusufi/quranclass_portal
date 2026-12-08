'use client';

import { SendHorizontalIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Button } from '@/components/ui/button';
import { CHAT_MAX_LENGTH, type ChatMessage } from '@/lib/api/classroom-live-shared';
import { cn } from '@/lib/utils';

type SendResult = { ok: true; message: ChatMessage } | { ok: false; error: string };

/**
 * The class chat's state: history from the API, live messages from the
 * server through the room, and sends. Messages are kept by id, so a message
 * that arrives both ways shows once.
 */
export function useClassChat({
  load,
  send,
}: {
  /** Loads the stored history (on mount and after a reconnect). */
  load: () => Promise<ChatMessage[] | null>;
  send?: (input: { clientId: string; body: string }) => Promise<SendResult>;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unread, setUnread] = useState(0);
  const visible = useRef(false);

  const merge = useCallback((incoming: ChatMessage[], countUnread: boolean) => {
    setMessages((current) => {
      const byId = new Map(current.map((m) => [m.id, m]));
      let added = 0;
      for (const message of incoming) {
        if (!byId.has(message.id)) added += 1;
        byId.set(message.id, message);
      }
      if (countUnread && added > 0 && !visible.current) setUnread((n) => n + added);
      return [...byId.values()].sort((a, b) => a.sentAt.localeCompare(b.sentAt));
    });
  }, []);

  const resync = useCallback(async () => {
    const history = await load();
    if (history) merge(history, false);
  }, [load, merge]);

  useEffect(() => {
    const timer = setTimeout(() => void resync(), 0);
    return () => clearTimeout(timer);
  }, [resync]);

  /** A server data message on the chat topic. */
  const receive = useCallback(
    (data: unknown) => {
      const message = (data as { type?: string; message?: ChatMessage } | null)?.message;
      if ((data as { type?: string } | null)?.type !== 'chat' || !message?.id) return;
      merge([message], true);
    },
    [merge],
  );

  const sendMessage = useCallback(
    async (body: string): Promise<string | null> => {
      if (!send) return null;
      const result = await send({ clientId: crypto.randomUUID(), body });
      if (!result.ok) return result.error;
      merge([result.message], false);
      return null;
    },
    [merge, send],
  );

  const setVisible = useCallback((on: boolean) => {
    visible.current = on;
    if (on) setUnread(0);
  }, []);

  return {
    messages,
    unread,
    receive,
    resync,
    sendMessage: send ? sendMessage : undefined,
    setVisible,
  };
}

/**
 * In-class chat. Messages are plain text; links from minors are refused by
 * the API, and nothing is ever turned into a link here. Observers read only.
 */
export function ChatPanel({
  messages,
  selfId,
  onSend,
  closed,
}: {
  messages: ChatMessage[];
  /** The viewer's user id, to tell their messages apart. */
  selfId?: string;
  /** Absent for observers: the log is read-only. */
  onSend?: (body: string) => Promise<string | null>;
  /** The class ended or chat is off: show the log, no input. */
  closed?: boolean;
}) {
  const t = useTranslations('classroom.chat');
  const tRole = useTranslations('classroom.role');
  const format = useFormatter();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  const pinned = useRef(true);

  // Stay at the newest message unless the reader scrolled up.
  useLayoutEffect(() => {
    const element = list.current;
    if (element && pinned.current) element.scrollTop = element.scrollHeight;
  }, [messages]);

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    const body = draft.trim();
    if (!body || !onSend || sending) return;
    setSending(true);
    setError(undefined);
    const failure = await onSend(body);
    setSending(false);
    if (failure) {
      setError(failure);
      return;
    }
    setDraft('');
    pinned.current = true;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    }
  };

  const remaining = CHAT_MAX_LENGTH - draft.length;
  const canWrite = Boolean(onSend) && !closed;

  return (
    <div className="flex h-full min-h-64 flex-col">
      <ol
        ref={list}
        aria-label={t('log')}
        aria-live="polite"
        aria-relevant="additions"
        onScroll={(event) => {
          const el = event.currentTarget;
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
        }}
        className="min-h-0 flex-1 space-y-sm overflow-y-auto p-md"
      >
        {messages.length === 0 && (
          <li className="py-lg text-center text-body-sm text-ink-3">{t('empty')}</li>
        )}
        {messages.map((message) => {
          const mine = message.senderId === selfId;
          return (
            <li key={message.id} className={cn('flex flex-col gap-0.5', mine && 'items-end')}>
              <span className="flex items-baseline gap-1.5 text-label text-ink-3">
                <span dir="auto" className="font-medium text-ink-2">
                  {mine ? t('you') : message.senderName}
                </span>
                {!mine && message.senderRole !== 'OBSERVER' && (
                  <span>{tRole(message.senderRole)}</span>
                )}
                <time dateTime={message.sentAt} className="tabular">
                  {format.dateTime(new Date(message.sentAt), { timeStyle: 'short' })}
                </time>
              </span>
              <p
                dir="auto"
                className={cn(
                  'max-w-[85%] rounded-2xl px-sm py-1.5 text-body-sm break-words whitespace-pre-wrap',
                  mine ? 'bg-green text-on-green' : 'bg-paper-sunken text-ink-1',
                )}
              >
                {message.body}
              </p>
            </li>
          );
        })}
      </ol>
      {canWrite ? (
        <form
          onSubmit={(event) => void submit(event)}
          className="space-y-1 border-t border-rule p-sm"
        >
          <div className="flex items-end gap-xs">
            <label htmlFor="class-chat-input" className="sr-only">
              {t('label')}
            </label>
            <textarea
              id="class-chat-input"
              dir="auto"
              rows={1}
              maxLength={CHAT_MAX_LENGTH}
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                setError(undefined);
              }}
              onKeyDown={onKeyDown}
              placeholder={t('placeholder')}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'class-chat-error' : 'class-chat-note'}
              className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-rule-strong bg-paper-raised px-sm py-2 text-body-sm text-ink-1 outline-none placeholder:text-ink-4 focus-visible:border-green focus-visible:ring-[3px] focus-visible:ring-ring/40"
            />
            <Button
              type="submit"
              size="icon"
              disabled={sending || !draft.trim()}
              aria-label={t('send')}
              title={t('send')}
            >
              <SendHorizontalIcon aria-hidden="true" className="rtl:-scale-x-100" />
            </Button>
          </div>
          {error ? (
            <p id="class-chat-error" role="alert" className="text-label text-danger">
              {error}
            </p>
          ) : (
            <p id="class-chat-note" className="flex justify-between gap-sm text-label text-ink-3">
              <span>{t('note')}</span>
              {remaining < 100 && <span className="tabular">{remaining}</span>}
            </p>
          )}
        </form>
      ) : (
        <p className="border-t border-rule p-sm text-label text-ink-3">
          {closed ? t('closed') : t('readOnly')}
        </p>
      )}
    </div>
  );
}
