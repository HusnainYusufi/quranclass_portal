import { useId } from 'react';

interface GirihProps {
  className?: string;
  /** Tile size in px. */
  size?: number;
}

/** Points of an {8/3} star polygon centred in a tile, in drawing order. */
function starPoints(size: number): string {
  const c = size / 2;
  const r = size / 2;
  const order = [0, 3, 6, 1, 4, 7, 2, 5];
  return order
    .map((k) => {
      const a = (k * Math.PI) / 4;
      return `${(c + r * Math.cos(a)).toFixed(2)},${(c + r * Math.sin(a)).toFixed(2)}`;
    })
    .join(' ');
}

/** The {8/2} figure: two squares, inside the star. */
function innerSquares(size: number): string[] {
  const c = size / 2;
  const r = size * 0.27;
  return [0, Math.PI / 4].map((offset) =>
    [0, 1, 2, 3]
      .map((k) => {
        const a = offset + (k * Math.PI) / 2;
        return `${(c + r * Math.cos(a)).toFixed(2)},${(c + r * Math.sin(a)).toFixed(2)}`;
      })
      .join(' '),
  );
}

/**
 * Eight-fold star-and-cross line pattern. Neighbouring stars meet at the tile
 * edges, leaving the crosses between them. Pure geometry, never text.
 * Decorative: hidden from assistive technology.
 */
export function Girih({ className = '', size = 96 }: GirihProps) {
  const id = useId().replace(/:/g, '');
  const patternId = `girih-${id}`;
  return (
    <svg className={`pointer-events-none ${className}`} aria-hidden="true" focusable="false">
      <defs>
        <pattern id={patternId} width={size} height={size} patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1" strokeLinejoin="round">
            <polygon points={starPoints(size)} />
            {innerSquares(size).map((points) => (
              <polygon key={points} points={points} />
            ))}
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}
