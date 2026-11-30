/** Fixed colors keep tag contrast independent of the active theme. */
export const tagPalette = [
  { name: 'Rosa', background: '#FCE7F3' },
  { name: 'Roxo', background: '#F3E8FF' },
  { name: 'Violeta', background: '#EDE9FE' },
  { name: 'Índigo', background: '#E0E7FF' },
  { name: 'Azul', background: '#DBEAFE' },
  { name: 'Ciano', background: '#CFFAFE' },
  { name: 'Turquesa', background: '#CCFBF1' },
  { name: 'Verde', background: '#DCFCE7' },
  { name: 'Lima', background: '#ECFCCB' },
  { name: 'Amarelo', background: '#FEF9C3' },
  { name: 'Laranja', background: '#FFEDD5' },
  { name: 'Vermelho', background: '#FEE2E2' },
] as const

export const tagTextColor = '#172033'
export const defaultTagBackground = '#F1F5F9'

// Older records used theme tokens. Resolve them to stable, accessible palette colors.
const legacyFamilies: Record<string, string> = {
  secondary: '#F3E8FF',
  primary: '#DBEAFE',
  info: '#CFFAFE',
  accent: '#CCFBF1',
  warning: '#FFEDD5',
  danger: '#FEE2E2',
}

export function tagBackground(value: string | null | undefined): string {
  const color = value?.trim() ?? ''
  const known = tagPalette.find(option => option.background.toLowerCase() === color.toLowerCase())
  if (known) return known.background
  const legacy = color.match(/^var\(--[\w-]+-color-(secondary|primary|info|accent|warning|danger)-(?:200|300)\)$/)
  return legacy ? legacyFamilies[legacy[1]!]! : defaultTagBackground
}
