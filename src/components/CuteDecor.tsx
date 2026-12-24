import type { CSSProperties } from 'react'
import { cn } from '@/lib/utils'

/* ───────────────────────────────────────────
   Quiet background shapes: mochi, coin, star. Static, one color
   (currentColor) and always behind content — never put them under lists,
   charts or plain cards, where they would compete with the data.
   ─────────────────────────────────────────── */

type ShapeName = 'mochi' | 'coin' | 'star' | 'cloud'

interface Shape {
  name: ShapeName
  size: number
  rotate?: number
  opacity: number
  pos: CSSProperties
}

const SCENES = {
  /** Accent band above pushed screens and tabs */
  band: [
    { name: 'coin', size: 30, rotate: -14, opacity: 0.16, pos: { left: '9%', bottom: -8 } },
    { name: 'star', size: 14, rotate: 12, opacity: 0.24, pos: { left: '27%', bottom: 10 } },
    { name: 'mochi', size: 44, rotate: 6, opacity: 0.14, pos: { right: '20%', bottom: -14 } },
    { name: 'star', size: 11, rotate: -10, opacity: 0.22, pos: { right: '9%', bottom: 14 } },
  ],
  /** Accent hero cards: peeks in at the right, clear of the headline number */
  card: [
    { name: 'mochi', size: 148, rotate: -10, opacity: 0.1, pos: { right: -34, bottom: -34 } },
  ],
  /** Night sky around a sleeping Mochi */
  sky: [
    { name: 'cloud', size: 58, opacity: 0.14, pos: { left: -62, top: 8 } },
    { name: 'cloud', size: 42, opacity: 0.12, pos: { right: -66, bottom: 24 } },
    { name: 'star', size: 18, rotate: 12, opacity: 0.4, pos: { left: -14, top: -20 } },
    { name: 'star', size: 11, rotate: -8, opacity: 0.3, pos: { left: -44, bottom: 14 } },
    { name: 'star', size: 13, rotate: -12, opacity: 0.34, pos: { right: -52, top: 26 } },
  ],
} satisfies Record<string, Shape[]>

const VIEW_BOX: Record<ShapeName, string> = {
  mochi: '116 164 280 240',
  coin: '0 0 24 24',
  star: '0 0 24 24',
  cloud: '0 0 48 30',
}

function ShapePath({ name }: { name: ShapeName }) {
  switch (name) {
    case 'mochi': // Same silhouette as MochiMascot, with the eyes cut out
      return <path fillRule="evenodd" d="M120 322 C120 232 182 168 256 168 C330 168 392 232 392 322 C392 378 342 400 256 400 C170 400 120 378 120 322 Z M206 292 a12 16 0 1 0 24 0 a12 16 0 1 0 -24 0 Z M282 292 a12 16 0 1 0 24 0 a12 16 0 1 0 -24 0 Z" />
    case 'coin':
      return <path fillRule="evenodd" d="M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22Zm0 3.5a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15Zm0 2.5a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z" />
    case 'star': // Thick round stroke softens the points
      return (
        <path
          d="M12 4.5l2.2 4.7 5.1.7-3.7 3.6.9 5.1L12 16.1l-4.5 2.5.9-5.1-3.7-3.6 5.1-.7Z"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      )
    case 'cloud':
      return <path d="M13 28a10 10 0 0 1-1-19.9A13 13 0 0 1 36.6 11 8.6 8.6 0 0 1 38 28Z" />
  }
}

/** Parent needs `relative isolate` (plus `overflow-hidden` for band / card). */
export function CuteDecor({ scene, className }: { scene: keyof typeof SCENES; className?: string }) {
  const shapes: Shape[] = SCENES[scene]
  return (
    <div className={cn('pointer-events-none absolute inset-0 -z-10', scene === 'sky' ? 'text-accent' : 'text-white', className)} aria-hidden>
      {shapes.map((s, i) => (
        <svg
          key={i}
          viewBox={VIEW_BOX[s.name]}
          width={s.size}
          fill="currentColor"
          className="absolute"
          style={{ ...s.pos, opacity: s.opacity, rotate: `${s.rotate ?? 0}deg` }}
        >
          <ShapePath name={s.name} />
        </svg>
      ))}
    </div>
  )
}
