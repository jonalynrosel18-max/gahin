import type { CSSProperties } from 'react'

const line = { stroke: 'var(--color-primary)', strokeWidth: 2.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const

/** A line envelope that opens and lifts a peso note. `delay` is in seconds. */
export function Envelope({ delay = 0, className = '' }: { delay?: number; className?: string }) {
  return (
    <svg
      viewBox="0 -16 160 140"
      aria-hidden
      className={className}
      style={{ '--delay': `${delay}s` } as CSSProperties}
    >
      <path className="env-flap-back" d="M10 40 L80 92 L150 40 Z" fill="var(--color-paper)" {...line} />
      <g className="env-card">
        <rect x="34" y="52" width="92" height="56" rx="4" fill="var(--color-paper)" {...line} />
        <text x="80" y="70" textAnchor="middle" fontSize="18" fontWeight="500" fill="var(--color-primary)">
          ₱
        </text>
      </g>
      <rect x="10" y="40" width="140" height="80" rx="8" fill="var(--color-paper)" {...line} />
      <g className="env-flap-front">
        <path d="M10 44 L80 92 L150 44" fill="none" {...line} />
        <circle cx="80" cy="92" r="5" fill="var(--color-sage)" />
      </g>
    </svg>
  )
}
