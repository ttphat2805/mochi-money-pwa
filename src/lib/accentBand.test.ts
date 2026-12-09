import { describe, expect, it } from 'vitest'
import { accentBandColors } from './personalization'
import { contrastRatio, parseHex } from './color'

const WHITE = parseHex('#FFFFFF')!

describe('accentBandColors', () => {
  it.each(['#5BB8D6', '#F59E0B', '#06B6D4', '#3A6DF0', '#8B5CF6', '#EC4899'])(
    'keeps white text readable on the band for %s',
    (accent) => {
      const band = accentBandColors(accent)!
      expect(contrastRatio(parseHex(band.from)!, WHITE)).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(parseHex(band.to)!, WHITE)).toBeGreaterThanOrEqual(3.4)
    },
  )

  it('returns null for an invalid color', () => {
    expect(accentBandColors('nope')).toBeNull()
  })
})
