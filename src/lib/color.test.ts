import { describe, expect, it } from 'vitest'
import { contrastRatio, mix, parseHex, readableShade, toHex, type RGB } from '@/lib/color'

const WHITE: RGB = [255, 255, 255]
const DARK_CARD = parseHex('#131B33')!

describe('parseHex / toHex', () => {
  it('round-trips 6-digit hex, with or without #', () => {
    expect(parseHex('#3A6DF0')).toEqual([58, 109, 240])
    expect(parseHex('3a6df0')).toEqual([58, 109, 240])
    expect(toHex([58, 109, 240])).toBe('#3A6DF0')
  })

  it('rejects invalid input', () => {
    expect(parseHex('#FFF')).toBeNull()
    expect(parseHex('var(--x)')).toBeNull()
    expect(parseHex('')).toBeNull()
  })
})

describe('contrastRatio', () => {
  it('matches known WCAG values', () => {
    expect(contrastRatio(WHITE, [0, 0, 0])).toBeCloseTo(21, 1)
    expect(contrastRatio(WHITE, WHITE)).toBeCloseTo(1, 5)
    // Default accent was chosen so white button text passes AA
    expect(contrastRatio(WHITE, parseHex('#3A6DF0')!)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('mix', () => {
  it('interpolates channels', () => {
    expect(mix([0, 0, 0], [255, 255, 255], 0.5)).toEqual([127.5, 127.5, 127.5])
    expect(mix([10, 20, 30], [10, 20, 30], 0.7)).toEqual([10, 20, 30])
  })
})

describe('readableShade', () => {
  const presets = ['#3A6DF0', '#059669', '#F59E0B', '#06B6D4', '#EC4899', '#818CF8']

  it.each(presets)('%s reaches 4.5:1 on white (light theme text)', (hex) => {
    const shade = readableShade(parseHex(hex)!, WHITE)
    expect(contrastRatio(shade, WHITE)).toBeGreaterThanOrEqual(4.5)
  })

  it.each(presets)('%s reaches 4.5:1 on the dark card (dark theme text)', (hex) => {
    const shade = readableShade(parseHex(hex)!, DARK_CARD)
    expect(contrastRatio(shade, DARK_CARD)).toBeGreaterThanOrEqual(4.5)
  })

  it('leaves an already-readable color unchanged', () => {
    const navy = parseHex('#1B2540')!
    expect(readableShade(navy, WHITE)).toEqual(navy)
  })

  it('darkens on light backgrounds and lightens on dark ones', () => {
    const amber = parseHex('#F59E0B')!
    const onWhite = readableShade(amber, WHITE)
    const onDark = readableShade(amber, DARK_CARD)
    expect(onWhite.every((c, i) => c <= amber[i])).toBe(true)
    expect(onDark.every((c, i) => c >= amber[i])).toBe(true)
  })
})
