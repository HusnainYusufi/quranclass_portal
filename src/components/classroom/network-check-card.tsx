'use client';

import { GaugeIcon, RadioIcon, RotateCwIcon } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { networkTestAction } from '@/app/[locale]/classroom/live-actions';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { runNetworkCheck, type NetworkResult } from './network-check';

type CheckState = { status: 'running' } | { status: 'done'; result: NetworkResult };

const TONE: Record<NetworkResult['verdict'], string> = {
  good: 'bg-ok/15 text-ok',
  fair: 'bg-gold-tint text-gold-ink',
  weak: 'bg-warn/15 text-warn',
  failed: 'bg-danger/10 text-danger',
};

/**
 * The network check beside the device check: it runs once on its own, never
 * blocks joining, and on a weak link offers to start in audio only.
 */
export function NetworkCheckCard({
  sessionId,
  audioOnly,
  onAudioOnly,
  onResult,
}: {
  sessionId: string;
  audioOnly: boolean;
  onAudioOnly: (on: boolean) => void;
  onResult: (result: NetworkResult) => void;
}) {
  const t = useTranslations('classroom.network');
  const format = useFormatter();
  const [state, setState] = useState<CheckState>({ status: 'running' });
  const running = useRef(false);
  const reported = useRef(onResult);
  useEffect(() => {
    reported.current = onResult;
  }, [onResult]);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setState({ status: 'running' });
    const grant = await networkTestAction({ sessionId });
    const result: NetworkResult = grant.ok
      ? await runNetworkCheck(grant.data)
      : {
          rttMs: null,
          jitterMs: null,
          lossPercent: null,
          uplinkKbps: null,
          candidateType: undefined,
          protocol: undefined,
          verdict: 'failed',
          relayReachable: null,
        };
    running.current = false;
    setState({ status: 'done', result });
    reported.current(result);
  }, [sessionId]);

  useEffect(() => {
    const timer = setTimeout(() => void run(), 0);
    return () => clearTimeout(timer);
  }, [run]);

  const result = state.status === 'done' ? state.result : null;
  const path = result
    ? result.candidateType === 'relay'
      ? t('pathRelay', { protocol: (result.protocol ?? 'udp').toUpperCase() })
      : result.protocol === 'tcp'
        ? t('pathTcp')
        : result.candidateType
          ? t('pathUdp')
          : null
    : null;
  const ms = (value: number | null) => (value === null ? '—' : t('ms', { value }));

  return (
    <section
      aria-labelledby="network-title"
      aria-busy={state.status === 'running'}
      className="space-y-sm rounded-xl border border-rule bg-paper-raised p-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <h2 id="network-title" className="flex items-center gap-2 text-body-sm font-medium">
          <GaugeIcon aria-hidden="true" className="size-4 text-ink-3" />
          {t('title')}
        </h2>
        <span role="status" aria-live="polite" className="flex items-center gap-sm">
          {result ? (
            <span className={cn('rounded-full px-2.5 py-0.5 text-label', TONE[result.verdict])}>
              {t(`verdict.${result.verdict}`)}
            </span>
          ) : (
            <span className="flex items-center gap-2 text-label text-ink-3">
              <span
                aria-hidden="true"
                className="size-1.5 rotate-45 bg-gold motion-safe:animate-[breathe_1.4s_ease-in-out_infinite]"
              />
              {t('running')}
            </span>
          )}
        </span>
      </div>

      {result && result.verdict !== 'failed' && (
        <dl className="grid grid-cols-2 gap-x-md gap-y-1 text-body-sm sm:grid-cols-4">
          <div>
            <dt className="text-label text-ink-3">{t('rtt')}</dt>
            <dd className="tabular">{ms(result.rttMs)}</dd>
          </div>
          <div>
            <dt className="text-label text-ink-3">{t('jitter')}</dt>
            <dd className="tabular">{ms(result.jitterMs)}</dd>
          </div>
          <div>
            <dt className="text-label text-ink-3">{t('loss')}</dt>
            <dd className="tabular">
              {result.lossPercent === null
                ? '—'
                : format.number(result.lossPercent / 100, {
                    style: 'percent',
                    maximumFractionDigits: 1,
                  })}
            </dd>
          </div>
          <div>
            <dt className="text-label text-ink-3">{t('upload')}</dt>
            <dd className="tabular">
              {result.uplinkKbps === null
                ? '—'
                : t('mbps', {
                    value: format.number(result.uplinkKbps / 1000, { maximumFractionDigits: 1 }),
                  })}
            </dd>
          </div>
        </dl>
      )}

      {result && (
        <p className="text-body-sm text-ink-2">
          {t(`advice.${result.verdict}`)}
          {path && <span className="text-ink-3"> {t('path', { path })}</span>}
          {result.verdict === 'failed' && result.relayReachable === true && (
            <span className="block text-ink-3">{t('relayOk')}</span>
          )}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-sm">
        {result && (result.verdict === 'weak' || result.verdict === 'failed') ? (
          <label className="flex items-center gap-sm text-body-sm">
            <Switch checked={audioOnly} onCheckedChange={onAudioOnly} />
            <span className="flex items-center gap-1.5">
              <RadioIcon aria-hidden="true" className="size-4 text-gold" />
              {t('startAudioOnly')}
            </span>
          </label>
        ) : (
          <span />
        )}
        <Button
          size="sm"
          variant="ghost"
          onClick={() => void run()}
          disabled={state.status === 'running'}
        >
          <RotateCwIcon aria-hidden="true" />
          {t('again')}
        </Button>
      </div>
    </section>
  );
}
