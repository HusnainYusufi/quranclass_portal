interface StarMarkProps {
  className?: string;
  title?: string;
}

/** The eight-pointed star (two squares), drawn in gold leaf. Pure geometry. */
export function StarMark({ className, title }: StarMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
        <rect x="8.5" y="8.5" width="15" height="15" />
        <rect x="8.5" y="8.5" width="15" height="15" transform="rotate(45 16 16)" />
      </g>
      <circle cx="16" cy="16" r="1.9" fill="currentColor" />
    </svg>
  );
}
