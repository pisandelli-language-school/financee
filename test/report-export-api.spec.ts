import { beforeEach, describe, expect, it, vi } from 'vitest'

const requirePermission = vi.fn()
const generateDre = vi.fn()
const parseReportingFilters = vi.fn()
vi.mock('~~/server/utils/auth', () => ({ requirePermission }))
vi.mock('~~/server/utils/reporting', () => ({ generateDre, parseReportingFilters }))
vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('getRouterParam', vi.fn())
vi.stubGlobal('createError', (input: { message?: string; statusCode?: number }) => Object.assign(new Error(input.message), input))

describe('report export API', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('checks both permissions and uses the report filters', async () => {
    vi.mocked(getRouterParam).mockReturnValue('dre')
    const filters = { dateFrom: '2026-01-01', dateTo: '2026-12-31', regime: 'CASH' }
    parseReportingFilters.mockReturnValue(filters)
    generateDre.mockResolvedValue({ groups: [] })
    const handler = (await import('~~/server/api/relatorios/export/[report].get')).default
    await expect(handler({})).resolves.toEqual({ groups: [] })
    expect(requirePermission.mock.calls.map(call => call[1])).toEqual(['relatorios.view', 'relatorios.export'])
    expect(generateDre).toHaveBeenCalledWith(filters)
  })

  it('does not generate data when export permission is denied', async () => {
    requirePermission.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('Acesso negado'))
    vi.mocked(getRouterParam).mockReturnValue('dre')
    const handler = (await import('~~/server/api/relatorios/export/[report].get')).default
    await expect(handler({})).rejects.toThrow('Acesso negado')
    expect(generateDre).not.toHaveBeenCalled()
  })
})
