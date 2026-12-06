import type { CSSProperties } from 'react';
import { heroWord } from './hero-word-paths';

/**
 * The word اقرأ ("Read"), drawn stroke by stroke once, then filled (CSS only,
 * see `.hero-word` in globals.css). With reduced motion it renders finished.
 * Never split, scrambled or animated beyond this single draw.
 */
export function HeroWord({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox={heroWord.viewBox}
      className={`hero-word overflow-visible ${className}`}
      role="img"
      aria-labelledby="hero-word-title"
    >
      <title id="hero-word-title" lang="ar">
        اقرأ
      </title>
      {heroWord.glyphs.map((glyph, index) => (
        <path
          key={glyph.name}
          d={glyph.d}
          pathLength={1}
          style={{ '--i': index } as CSSProperties}
        />
      ))}
    </svg>
  );
}
