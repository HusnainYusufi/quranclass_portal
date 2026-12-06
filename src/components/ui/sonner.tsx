'use client';

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

/**
 * Toasts, themed through CSS variables so they follow data-theme (light,
 * dark) without a theme provider. Direction follows the document (RTL in Urdu).
 */
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      dir="auto"
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4 text-ok" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4 text-warn" />,
        error: <OctagonXIcon className="size-4 text-danger" />,
        loading: <Loader2Icon className="size-4 motion-safe:animate-spin" />,
      }}
      style={
        {
          '--normal-bg': 'var(--paper-raised)',
          '--normal-text': 'var(--ink-1)',
          '--normal-border': 'var(--rule-strong)',
          '--border-radius': 'var(--radius-lg)',
        } as CSSProperties
      }
      {...props}
    />
  );
}

export { Toaster };
