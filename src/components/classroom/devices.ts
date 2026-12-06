'use client';

/** Device choices, remembered per browser so the next class is one tap (ARCHITECTURE §5.7). */
export interface DevicePrefs {
  mic?: string;
  camera?: string;
  speaker?: string;
  micOn: boolean;
  cameraOn: boolean;
  /** Noise suppression and auto gain off, for melodic recitation. */
  recitation: boolean;
  mirror: boolean;
  /** Set once a device check has passed on this browser. */
  checked?: boolean;
}

const KEY = 'qc.classroom.devices.v1';

export const DEFAULT_PREFS: DevicePrefs = {
  micOn: true,
  cameraOn: true,
  recitation: true,
  mirror: true,
};

export function loadPrefs(): DevicePrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<DevicePrefs>) } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(prefs: DevicePrefs): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // Private mode or storage full: choices just are not remembered.
  }
}

export type MediaProblem = 'denied' | 'missing' | 'busy' | 'unknown';

/** Maps getUserMedia failures to what the person can do about them. */
export function mediaProblem(error: unknown): MediaProblem {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'missing';
  if (name === 'NotReadableError' || name === 'AbortError') return 'busy';
  return 'unknown';
}

/** Capture constraints for the microphone in or out of recitation mode. */
export function micConstraints(recitation: boolean, deviceId?: string) {
  return {
    ...(deviceId ? { deviceId } : {}),
    echoCancellation: true,
    noiseSuppression: !recitation,
    autoGainControl: !recitation,
    channelCount: 1,
  };
}
