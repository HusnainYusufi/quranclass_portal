'use client';

import { Room, supportsAudioOutputSelection } from 'livekit-client';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Switch } from '@/components/ui/switch';

export interface DeviceLists {
  mics: MediaDeviceInfo[];
  cameras: MediaDeviceInfo[];
  speakers: MediaDeviceInfo[];
}

const EMPTY: DeviceLists = { mics: [], cameras: [], speakers: [] };

/** Lists devices once permission is granted (`ready`), and again whenever one is plugged in. */
export function useDeviceLists(ready: boolean): DeviceLists {
  const [lists, setLists] = useState<DeviceLists>(EMPTY);
  useEffect(() => {
    if (!ready || typeof navigator === 'undefined' || !navigator.mediaDevices) return;
    let alive = true;
    const load = async () => {
      const [mics, cameras, speakers] = await Promise.all([
        Room.getLocalDevices('audioinput', false).catch(() => []),
        Room.getLocalDevices('videoinput', false).catch(() => []),
        supportsAudioOutputSelection()
          ? Room.getLocalDevices('audiooutput', false).catch(() => [])
          : Promise.resolve([]),
      ]);
      if (alive) setLists({ mics, cameras, speakers });
    };
    void load();
    navigator.mediaDevices.addEventListener('devicechange', load);
    return () => {
      alive = false;
      navigator.mediaDevices.removeEventListener('devicechange', load);
    };
  }, [ready]);
  return lists;
}

function DeviceSelect({
  id,
  label,
  devices,
  value,
  onChange,
  fallback,
}: {
  id: string;
  label: string;
  devices: MediaDeviceInfo[];
  value: string | undefined;
  onChange: (deviceId: string) => void;
  fallback: string;
}) {
  if (devices.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-body-sm text-ink-2">
        {label}
      </Label>
      <NativeSelect id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        {!value && <option value="">{fallback}</option>}
        {devices.map((device, index) => (
          <option key={device.deviceId || index} value={device.deviceId}>
            {device.label || `${fallback} ${index + 1}`}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}

interface DeviceFieldsProps {
  lists: DeviceLists;
  mic?: string;
  camera?: string;
  speaker?: string;
  recitation: boolean;
  mirror: boolean;
  onMic: (id: string) => void;
  onCamera: (id: string) => void;
  onSpeaker: (id: string) => void;
  onRecitation: (on: boolean) => void;
  onMirror: (on: boolean) => void;
}

/** Device pickers and the two sound/picture preferences, used before and during class. */
export function DeviceFields(props: DeviceFieldsProps) {
  const t = useTranslations('classroom.devices');
  return (
    <div className="space-y-md">
      <div className="grid gap-sm sm:grid-cols-2">
        <DeviceSelect
          id="device-mic"
          label={t('microphone')}
          devices={props.lists.mics}
          value={props.mic}
          onChange={props.onMic}
          fallback={t('defaultDevice')}
        />
        <DeviceSelect
          id="device-camera"
          label={t('camera')}
          devices={props.lists.cameras}
          value={props.camera}
          onChange={props.onCamera}
          fallback={t('defaultDevice')}
        />
        <DeviceSelect
          id="device-speaker"
          label={t('speaker')}
          devices={props.lists.speakers}
          value={props.speaker}
          onChange={props.onSpeaker}
          fallback={t('defaultDevice')}
        />
      </div>
      <div className="flex items-start justify-between gap-md rounded-lg border border-rule bg-paper-sunken p-sm">
        <div className="space-y-0.5">
          <p id="recitation-label" className="text-body-sm font-medium text-ink-1">
            {t('recitation')}
          </p>
          <p id="recitation-hint" className="text-body-sm text-ink-3">
            {t('recitationHint')}
          </p>
        </div>
        <Switch
          checked={props.recitation}
          onCheckedChange={props.onRecitation}
          aria-labelledby="recitation-label"
          aria-describedby="recitation-hint"
          className="mt-1"
        />
      </div>
      <div className="flex items-center justify-between gap-md px-sm">
        <p id="mirror-label" className="text-body-sm text-ink-2">
          {t('mirror')}
        </p>
        <Switch
          checked={props.mirror}
          onCheckedChange={props.onMirror}
          aria-labelledby="mirror-label"
        />
      </div>
    </div>
  );
}
