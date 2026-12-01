import { describe, expect, it, vi } from 'vitest'

const requireDashboardView = vi.fn()
const generateFinancialDashboard = vi.fn()
const generateOperationalDashboard = vi.fn()
vi.mock('~~/server/utils/auth', () => ({ requireDashboardView }))
vi.mock('~~/server/utils/reporting', () => ({
  generateFinancialDashboard,
  generateOperationalDashboard,
  parseReportingFilters: () => ({}),
  parseDateRangeFilters: () => ({}),
}))
vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)

describe('dashboard endpoints', () => {
  it.each([
    ['financeiro', 'financial', generateFinancialDashboard],
    ['operacional', 'operational', generateOperationalDashboard],
  ] as const)('checks %s access before returning data', async (route, view, generate) => {
    const handler = route === 'financeiro'
      ? (await import('~~/server/api/dashboard/financeiro.get')).default
      : (await import('~~/server/api/dashboard/operacional.get')).default
    requireDashboardView.mockReset().mockRejectedValueOnce(new Error('Acesso negado'))
    generate.mockClear()
    await expect(handler({} as never)).rejects.toThrow('Acesso negado')
    expect(requireDashboardView).toHaveBeenCalledWith(expect.anything(), view)
    expect(generate).not.toHaveBeenCalled()
  })
})
