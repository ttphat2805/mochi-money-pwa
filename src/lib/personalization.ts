import { parseHex, readableShade, toHex } from '@/lib/color'

export type ThemePreference = 'system' | 'light' | 'dark'

export interface PersonalizationSettings {
  appName: string
  accentColor: string
  /** Light / dark / follow the OS. Read before first paint by index.html. */
  theme: ThemePreference
}

export const DEFAULT_ACCENT = '#3A6DF0'

/**
 * Former default accents — users who never picked a custom accent still carry
 * one of these, so they are moved onto the current default on read.
 * (#E8A020: light theme era, #059669: dark navy era.)
 */
const LEGACY_DEFAULT_ACCENTS = new Set(['#E8A020', '#059669'])

const DEFAULT: PersonalizationSettings = {
  appName: 'Chi Tiêu',
  accentColor: DEFAULT_ACCENT,
  theme: 'system',
}

const THEMES: readonly ThemePreference[] = ['system', 'light', 'dark']

export function getPersonalization(): PersonalizationSettings {
  if (typeof window === 'undefined') return DEFAULT
  try {
    const raw = localStorage.getItem('personalization')
    const settings: PersonalizationSettings = raw ? { ...DEFAULT, ...JSON.parse(raw) } : DEFAULT
    if (LEGACY_DEFAULT_ACCENTS.has(settings.accentColor?.toUpperCase())) {
      settings.accentColor = DEFAULT_ACCENT
    }
    if (!parseHex(settings.accentColor ?? '')) settings.accentColor = DEFAULT_ACCENT
    if (!THEMES.includes(settings.theme)) settings.theme = DEFAULT.theme
    return settings
  } catch {
    return DEFAULT
  }
}

export function savePersonalization(data: Partial<PersonalizationSettings>) {
  if (typeof window === 'undefined') return
  const current = getPersonalization()
  try {
    localStorage.setItem('personalization', JSON.stringify({ ...current, ...data }))
  } catch {
    // Storage full / private mode — the change still applies for this session
  }
}

// Surfaces the accent-toned text sits on, per theme (must match index.css)
const DARK_TEXT_BG = parseHex('#131B33')! // --color-card (dark)
const LIGHT_TEXT_BG = parseHex('#FFFFFF')! // --color-card (light)

/**
 * Apply the accent color to CSS variables. Theme-agnostic: it sets both the
 * light-on-dark (--accent-lite) and dark-on-light (--accent-deep) text shades,
 * each tuned to WCAG AA contrast, and index.css picks one per theme.
 */
/**
 * Accent band colors (light theme) — the band always carries WHITE text, so
 * light accents (cyan, yellow, …) are darkened until white reads on them:
 * top ≥ 4.5:1 (small text), bottom ≥ 3.4:1 (large numbers on glass cards).
 * Dark-enough accents come back unchanged.
 */
export function accentBandColors(color: string): { from: string; to: string } | null {
  const rgb = parseHex(color)
  if (!rgb) return null
  return {
    from: toHex(readableShade(rgb, LIGHT_TEXT_BG, 4.5)),
    to: toHex(readableShade(rgb, LIGHT_TEXT_BG, 3.4)),
  }
}

export function applyAccentColor(color: string) {
  if (typeof window === 'undefined') return
  const rgb = parseHex(color)
  if (!rgb) return
  const root = document.documentElement
  const [r, g, b] = rgb

  root.style.setProperty('--color-accent', color)
  root.style.setProperty('--color-accent-rgb', `${r}, ${g}, ${b}`)
  root.style.setProperty('--color-accent-bg', `rgba(${r}, ${g}, ${b}, 0.15)`)

  // Calendar heatmap levels
  root.style.setProperty('--color-accent-h1', `rgba(${r}, ${g}, ${b}, 0.16)`)
  root.style.setProperty('--color-accent-h2', `rgba(${r}, ${g}, ${b}, 0.34)`)
  root.style.setProperty('--color-accent-h3', `rgba(${r}, ${g}, ${b}, 0.6)`)
  root.style.setProperty('--color-accent-h4', color)

  root.style.setProperty('--accent-lite', toHex(readableShade(rgb, DARK_TEXT_BG)))
  root.style.setProperty('--accent-deep', toHex(readableShade(rgb, LIGHT_TEXT_BG)))

  const band = accentBandColors(color)
  if (band) {
    root.style.setProperty('--band-from', band.from)
    root.style.setProperty('--band-to', band.to)
  }
}
