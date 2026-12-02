// devJourney mark: five loaves and two fishes, dark ink on a cream tile. The same shapes are in public/logo.svg
// (favicon) and scripts/app_icons.py (home screen and notifications). The colours are fixed: the cream tile reads on
// both the light and the dark theme. The wordmark's second half follows the theme's accent.
const INK = '#3B2A1A'
const CREAM = '#F5EAD9'
// x, y, width, height of each loaf; the three scores sit across its middle.
const LOAVES = [
  [73, 64, 134, 52],
  [69, 141, 142, 58],
  [66, 220, 148, 60],
  [69, 301, 142, 58],
  [73, 384, 134, 52],
] as const

function Fish() {
  return (
    <>
      <polygon points="307,156 274,146 294,170 274,194 307,184" fill={INK} />
      <path d="M307,170 Q342,142 397,154 Q417,164 417,170 Q417,176 397,186 Q342,198 307,170 Z" fill={INK} />
      <polygon points="357,152 372,132 387,156" fill={INK} />
      <path d="M390,156 Q396,170 390,184" stroke={CREAM} strokeWidth="4" fill="none" />
      <circle cx="400" cy="166" r="5" fill={CREAM} />
      <path d="M415,172 Q420,174 415,178" stroke={CREAM} strokeWidth="3" fill="none" />
    </>
  )
}

export function LogoMark({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" className={className} aria-hidden="true">
      <rect width="512" height="512" rx="128" fill={CREAM} />
      {LOAVES.map(([x, y, w, h]) => {
        const middle = y + h / 2
        return (
          <g key={y}>
            <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={INK} />
            {[102, 132, 162].map((left) => (
              <line key={left} x1={left} y1={middle - 10} x2={left + 16} y2={middle + 10} stroke={CREAM} strokeWidth="5" strokeLinecap="round" />
            ))}
          </g>
        )
      })}
      <Fish />
      <g transform="translate(0 180)">
        <Fish />
      </g>
    </svg>
  )
}

export function Wordmark({ size = 34 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={size} />
      <span className="text-lg font-extrabold tracking-tight text-ink">
        dev<span className="text-accent">Journey</span>
      </span>
    </span>
  )
}
