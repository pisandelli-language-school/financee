import { describe, expect, it } from 'vitest'
import { defaultTagBackground, tagBackground, tagPalette, tagTextColor } from '../app/utils/tagColors'

function luminance(hex: string) {
  const channels = [1, 3, 5].map((index) => {
    const channel = Number.parseInt(hex.slice(index, index + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!
}

describe('tag colors', () => {
  it('provides twelve distinct colors with at least 4.5:1 text contrast', () => {
    expect(new Set(tagPalette.map(option => option.background)).size).toBe(12)
    for (const background of [...tagPalette.map(option => option.background), defaultTagBackground]) {
      expect((luminance(background) + 0.05) / (luminance(tagTextColor) + 0.05)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('maps legacy tokens and falls back safely for unknown colors', () => {
    expect(tagBackground('var(--dd-color-danger-300)')).toBe('#FEE2E2')
    expect(tagBackground('var(--dd-color-info-200)')).toBe('#CFFAFE')
    expect(tagBackground('#000000')).toBe(defaultTagBackground)
    expect(tagBackground(null)).toBe(defaultTagBackground)
  })
})
