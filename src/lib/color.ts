// ── Color math for runtime theming (accent shades, contrast) ──────
// Pure helpers — no DOM — so they are unit-tested (color.test.ts).

export type RGB = [number, number, number]

/** '#3A6DF0' / '3a6df0' → [58, 109, 240]. Invalid input → null. */
export function parseHex(hex: string): RGB | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function toHex([r, g, b]: RGB): string {
  return '#' + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('').toUpperCase()
}

/** WCAG relative luminance. */
function luminance([r, g, b]: RGB): number {
  const lin = (c: number) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/** WCAG contrast ratio between two colors (1–21). */
export function contrastRatio(a: RGB, b: RGB): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Linear mix: amount 0 → a, 1 → b. */
export function mix(a: RGB, b: RGB, amount: number): RGB {
  return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * amount) as RGB
}

const WHITE: RGB = [255, 255, 255]
const BLACK: RGB = [0, 0, 0]

/**
 * Shade of `color` readable as text on `background` (WCAG AA, 4.5:1 by
 * default): mixes toward white (dark backgrounds) or black (light
 * backgrounds) in small steps until the target contrast is met, keeping as
 * much of the original hue as possible.
 */
export function readableShade(color: RGB, background: RGB, target = 4.5): RGB {
  const toward = luminance(background) < 0.5 ? WHITE : BLACK
  for (let step = 0; step <= 20; step++) {
    const candidate = mix(color, toward, step * 0.05)
    if (contrastRatio(candidate, background) >= target) return candidate
  }
  return toward
}
