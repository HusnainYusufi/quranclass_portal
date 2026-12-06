import type { ReactNode } from 'react';

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  actions?: ReactNode;
}

export function PageHeader({ eyebrow, title, actions }: PageHeaderProps) {
  return (
    <header className="mb-xl flex flex-wrap items-end justify-between gap-md">
      <div className="space-y-xs">
        <p className="label-caps text-gold-ink">{eyebrow}</p>
        <h1 className="headline text-h2">{title}</h1>
      </div>
      {actions}
    </header>
  );
}
