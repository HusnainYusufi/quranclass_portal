'use client';

import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface SideTab {
  id: string;
  label: string;
  /** A count shown beside the label, such as unread messages. */
  badge?: number;
  badgeLabel?: string;
  content: ReactNode;
}

/**
 * Tabs for the room's side panel (lesson, chat). Panels stay mounted, so
 * switching keeps scroll positions and drafts. Arrow keys move between tabs.
 */
export function SideTabs({
  tabs,
  value,
  onValueChange,
  label,
}: {
  tabs: SideTab[];
  value: string;
  onValueChange: (id: string) => void;
  label: string;
}) {
  const base = useId();
  const refs = useRef(new Map<string, HTMLButtonElement>());

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = tabs.findIndex((tab) => tab.id === value);
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const back = rtl ? 'ArrowRight' : 'ArrowLeft';
    let next = -1;
    if (event.key === forward) next = (index + 1) % tabs.length;
    else if (event.key === back) next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    if (next < 0) return;
    event.preventDefault();
    const tab = tabs[next];
    if (!tab) return;
    onValueChange(tab.id);
    refs.current.get(tab.id)?.focus();
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="sticky top-0 z-10 flex shrink-0 gap-1 border-b border-rule bg-paper px-sm pt-sm"
      >
        {tabs.map((tab) => {
          const selected = tab.id === value;
          return (
            <button
              key={tab.id}
              ref={(element) => {
                if (element) refs.current.set(tab.id, element);
                else refs.current.delete(tab.id);
              }}
              type="button"
              role="tab"
              id={`${base}-${tab.id}-tab`}
              aria-selected={selected}
              aria-controls={`${base}-${tab.id}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onValueChange(tab.id)}
              className={cn(
                'relative -mb-px flex min-h-11 items-center gap-1.5 border-b-2 px-sm text-body-sm transition-colors duration-[250ms] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 motion-reduce:transition-none',
                selected
                  ? 'border-gold font-medium text-ink-1'
                  : 'border-transparent text-ink-3 hover:text-ink-1',
              )}
            >
              {tab.label}
              {tab.badge ? (
                <span className="min-w-5 rounded-full bg-green px-1.5 text-center tabular text-label text-on-green">
                  <span aria-hidden="true">{tab.badge}</span>
                  <span className="sr-only">{tab.badgeLabel}</span>
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${base}-${tab.id}-panel`}
          aria-labelledby={`${base}-${tab.id}-tab`}
          hidden={tab.id !== value}
          className="min-h-0 flex-1"
        >
          {tab.content}
        </div>
      ))}
    </div>
  );
}
