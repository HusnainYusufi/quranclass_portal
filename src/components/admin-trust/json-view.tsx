import type { ReactNode } from 'react';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function Value({ value, depth }: { value: Json; depth: number }): ReactNode {
  if (value === null) return <span className="text-ink-3">null</span>;
  if (typeof value === 'string')
    return <span className="break-all text-green">&quot;{value}&quot;</span>;
  if (typeof value === 'number') return <span className="text-gold-ink">{value}</span>;
  if (typeof value === 'boolean') return <span className="text-gold-ink">{String(value)}</span>;
  const entries: [string, Json][] = Array.isArray(value)
    ? value.map((item, index) => [String(index), item])
    : Object.entries(value);
  const [open, close] = Array.isArray(value) ? ['[', ']'] : ['{', '}'];
  if (entries.length === 0) return <span className="text-ink-3">{open + close}</span>;
  return (
    <>
      <span className="text-ink-3">{open}</span>
      <ul className="ps-4">
        {entries.map(([key, item], index) => (
          <li key={key}>
            {!Array.isArray(value) && <span className="text-ink-2">{key}: </span>}
            <Value value={item} depth={depth + 1} />
            {index < entries.length - 1 && <span className="text-ink-3">,</span>}
          </li>
        ))}
      </ul>
      <span className="text-ink-3">{close}</span>
    </>
  );
}

/** Read-only JSON with light colouring. Always left-to-right, since keys and values are code. */
export function JsonView({ value, label }: { value: unknown; label: string }) {
  return (
    <div
      dir="ltr"
      role="group"
      aria-label={label}
      className="font-mono max-h-96 overflow-auto rounded-lg border border-rule bg-paper-sunken/60 p-sm text-start text-[0.8125rem] leading-relaxed"
    >
      <Value value={value as Json} depth={0} />
    </div>
  );
}
