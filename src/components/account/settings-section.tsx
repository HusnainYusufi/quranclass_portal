import type { ReactNode } from 'react';

/** One titled block of the Settings page, with an anchor for deep links. */
export function SettingsSection({
  id,
  title,
  description,
  tone = 'default',
  children,
}: {
  id: string;
  title: string;
  description?: string;
  tone?: 'default' | 'danger';
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`grid scroll-mt-24 gap-md border-t py-lg md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] md:gap-xl ${
        tone === 'danger' ? 'border-danger/30' : 'border-rule'
      }`}
    >
      <div className="space-y-xs">
        <h2
          id={`${id}-title`}
          className={`text-body font-medium ${tone === 'danger' ? 'text-danger' : 'text-ink-1'}`}
        >
          {title}
        </h2>
        {description && <p className="text-body-sm text-ink-3">{description}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
