import { useId } from 'react'
import { cn } from '@/lib/utils'

interface MochiMascotProps {
  /** Rendered width in px (height follows the 300×250 artwork) */
  size?: number
  /** Gentle bob + blink (disabled under prefers-reduced-motion) */
  animated?: boolean
  /** Hide the "đ" coin, e.g. for non-money empty states */
  withCoin?: boolean
  /** Play the jump + blink reaction once (remount with a new `key` to replay) */
  reacting?: boolean
  className?: string
}

/**
 * Mochi — the app mascot (same artwork as the app icon, without the tile).
 * Master file: design-system/moneyapp/brand/mochi-icon.svg.
 */
export function MochiMascot({ size = 96, animated = true, withCoin = true, reacting = false, className }: MochiMascotProps) {
  // Unique gradient ids — several mascots can be on screen at once
  const uid = useId().replace(/:/g, '')
  const body = `mochi-body-${uid}`
  const coin = `mochi-coin-${uid}`

  return (
    <svg
      viewBox="110 160 300 255"
      width={size}
      height={(size * 255) / 300}
      className={cn(
        'mochi-mascot overflow-visible',
        animated && 'mochi-mascot--animated',
        reacting && 'mochi-mascot--react',
        className,
      )}
      aria-hidden
    >
      <defs>
        <linearGradient id={body} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E3EAFB" />
        </linearGradient>
        <linearGradient id={coin} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFE08A" />
          <stop offset="1" stopColor="#F2A516" />
        </linearGradient>
      </defs>

      <ellipse className="mochi-shadow" cx="256" cy="402" rx="128" ry="16" fill="rgba(var(--shadow-rgb), 0.22)" />

      <g className="mochi-body">
        <path
          d="M120 322 C120 232 182 168 256 168 C330 168 392 232 392 322 C392 378 342 400 256 400 C170 400 120 378 120 322 Z"
          fill={`url(#${body})`}
          stroke="rgba(var(--shadow-rgb), 0.12)"
          strokeWidth="3"
        />
        <ellipse cx="196" cy="226" rx="38" ry="18" transform="rotate(-28 196 226)" fill="#FFFFFF" opacity="0.95" />

        <g className="mochi-eyes">
          <ellipse cx="218" cy="292" rx="12" ry="16" fill="#1B2547" />
          <ellipse cx="294" cy="292" rx="12" ry="16" fill="#1B2547" />
          <circle cx="222" cy="285" r="4.5" fill="#FFFFFF" />
          <circle cx="298" cy="285" r="4.5" fill="#FFFFFF" />
        </g>

        <ellipse cx="184" cy="326" rx="20" ry="11" fill="#FF8FA8" opacity="0.75" />
        <ellipse cx="328" cy="322" rx="17" ry="10" fill="#FF8FA8" opacity="0.75" />
        <path d="M242 318 Q256 333 270 318" fill="none" stroke="#1B2547" strokeWidth="7" strokeLinecap="round" />

        {withCoin && (
          <>
            <g transform="rotate(-12 352 368)">
              <circle cx="352" cy="368" r="46" fill="#C98309" />
              <circle cx="352" cy="364" r="46" fill={`url(#${coin})`} />
              <circle cx="352" cy="364" r="34" fill="none" stroke="#FFF3C4" strokeWidth="4" opacity="0.8" />
              <g fill="none" stroke="#8A5300" strokeLinecap="round">
                <circle cx="346" cy="372" r="12" strokeWidth="7" />
                <path d="M358 342 V386" strokeWidth="7" />
                <path d="M350 349 H366" strokeWidth="5" />
              </g>
            </g>
            <path d="M300 352 C312 344 328 350 330 362 C331 372 320 380 308 378 C298 376 294 360 300 352 Z" fill="#F3F6FE" stroke="#C9D4EE" strokeWidth="3" />
            <path d="M378 392 C386 386 398 390 398 400 C398 410 388 414 380 410 C373 406 372 397 378 392 Z" fill="#F3F6FE" stroke="#C9D4EE" strokeWidth="3" />
          </>
        )}
      </g>
    </svg>
  )
}
