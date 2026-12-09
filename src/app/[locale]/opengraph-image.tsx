import { ImageResponse } from 'next/og';

/**
 * The default share image for every page (Open Graph and X). Brand mark and
 * name only: the bundled font is Latin, so no translated copy is drawn here;
 * the page's own title travels in og:title and <title>.
 */
export const alt = 'Quran Class';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const GREEN = '#174B36';
const GOLD = '#C7A35B';
const PAPER = '#F7F8F5';

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 56,
        background: GREEN,
        color: PAPER,
      }}
    >
      <svg width="220" height="220" viewBox="0 0 64 64">
        <g fill="none" stroke={GOLD} strokeWidth="2" strokeLinejoin="round">
          <rect x="18" y="18" width="28" height="28" />
          <rect x="18" y="18" width="28" height="28" transform="rotate(45 32 32)" />
        </g>
        <circle cx="32" cy="32" r="3.5" fill={GOLD} />
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontSize: 96, fontWeight: 700, letterSpacing: -2 }}>Quran Class</div>
        <div style={{ width: 120, height: 4, background: GOLD }} />
      </div>
    </div>,
    size,
  );
}
