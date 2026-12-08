'use client';

import { BellOffIcon, BellRingIcon } from 'lucide-react';
import { useEffect, useState, useTransition } from 'react';
import { toast } from 'sonner';
import {
  subscribePushAction,
  unsubscribePushAction,
} from '@/app/[locale]/app/(account)/settings/notifications/push-actions';
import { Button } from '@/components/ui/button';

type State = 'checking' | 'unsupported' | 'blocked' | 'off' | 'on';

export interface PushToggleLabels {
  title: string;
  on: string;
  off: string;
  enable: string;
  disable: string;
  blocked: string;
  unsupported: string;
  enabled: string;
  disabled: string;
  failed: string;
}

/** The VAPID key arrives base64url-encoded; PushManager wants the raw bytes. */
function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4))
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
}

function supported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

/** Whether this browser can take push, and whether it already has a subscription. */
async function detect(): Promise<State> {
  if (!supported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  try {
    const registration = await navigator.serviceWorker.getRegistration('/');
    return (await registration?.pushManager.getSubscription()) ? 'on' : 'off';
  } catch {
    return 'off';
  }
}

/**
 * Turns Web Push on or off for this browser (PRD §19). The channel switch
 * above decides whether push is used at all; this decides which browsers
 * receive it. iOS shows push only for a site added to the Home Screen.
 */
export function PushDeviceToggle({
  publicKey,
  labels,
}: {
  publicKey: string;
  labels: PushToggleLabels;
}) {
  const [state, setState] = useState<State>('checking');
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    void detect().then((found) => {
      if (!cancelled) setState(found);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const enable = () =>
    startTransition(async () => {
      try {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
          setState(permission === 'denied' ? 'blocked' : 'off');
          return;
        }
        const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
        await navigator.serviceWorker.ready;
        const subscription =
          (await registration.pushManager.getSubscription()) ??
          (await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: keyBytes(publicKey),
          }));
        const json = subscription.toJSON();
        const result = await subscribePushAction({
          endpoint: subscription.endpoint,
          keys: { p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' },
          expirationTime: subscription.expirationTime ?? null,
          userAgent: navigator.userAgent.slice(0, 300),
        });
        if (!result.ok) {
          await subscription.unsubscribe().catch(() => undefined);
          toast.error(labels.failed);
          return;
        }
        setState('on');
        toast.success(labels.enabled);
      } catch {
        toast.error(labels.failed);
      }
    });

  const disable = () =>
    startTransition(async () => {
      try {
        const registration = await navigator.serviceWorker.getRegistration('/');
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription) {
          await unsubscribePushAction({ endpoint: subscription.endpoint });
          await subscription.unsubscribe();
        }
        setState('off');
        toast.success(labels.disabled);
      } catch {
        toast.error(labels.failed);
      }
    });

  const text =
    state === 'unsupported'
      ? labels.unsupported
      : state === 'blocked'
        ? labels.blocked
        : state === 'on'
          ? labels.on
          : labels.off;

  return (
    <div className="flex flex-wrap items-center justify-between gap-md rounded-xl border border-rule bg-paper-raised p-md">
      <div className="min-w-0 space-y-0.5">
        <p className="text-body font-medium text-ink-1">{labels.title}</p>
        <p className="text-body-sm text-ink-3" aria-live="polite">
          {state === 'checking' ? ' ' : text}
        </p>
      </div>
      {state === 'on' ? (
        <Button variant="outline" disabled={pending} onClick={disable}>
          <BellOffIcon aria-hidden="true" />
          {labels.disable}
        </Button>
      ) : state === 'off' ? (
        <Button disabled={pending} onClick={enable}>
          <BellRingIcon aria-hidden="true" />
          {labels.enable}
        </Button>
      ) : null}
    </div>
  );
}
