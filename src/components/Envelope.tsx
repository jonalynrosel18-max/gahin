import type { CSSProperties } from 'react'

/** An envelope that opens and lifts a peso note. `delay` is in seconds. */
export function Envelope({ delay = 0, className = '' }: { delay?: number; className?: string }) {
  return (
    <svg
      viewBox="0 -16 160 140"
      aria-hidden
      className={className}
      style={{ '--delay': `${delay}s` } as CSSProperties}
    >
      <rect x="10" y="40" width="140" height="80" rx="8" fill="var(--color-primary)" />
      <path className="env-flap-back" d="M10 40 L80 92 L150 40 Z" fill="var(--color-primary)" />
      <g className="env-card">
        <rect x="30" y="56" width="100" height="56" rx="6" fill="var(--color-card)" stroke="var(--color-line)" />
        <text x="80" y="82" textAnchor="middle" fontSize="24" fontWeight="700" fill="var(--color-primary)">
          ₱
        </text>
        <path d="M52 92 H108" stroke="var(--color-moss)" strokeWidth="4" strokeLinecap="round" />
      </g>
      <path d="M10 40 L80 92 L150 40 V112 a8 8 0 0 1 -8 8 H18 a8 8 0 0 1 -8 -8 Z" fill="var(--color-tan)" />
      <g className="env-flap-front">
        <path d="M10 40 L80 92 L150 40 Z" fill="var(--color-primary)" />
        <circle cx="80" cy="82" r="8" fill="var(--color-sage)" />
      </g>
    </svg>
  )
}
