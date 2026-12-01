import { beforeEach, describe, expect, it, vi } from 'vitest'

const { requirePermission, query, listJobs, count, findFirst, findMany } = vi.hoisted(() => ({
  requirePermission: vi.fn(), query: vi.fn(), listJobs: vi.fn(), count: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(),
}))
vi.mock('~~/server/utils/auth', () => ({ requirePermission }))
vi.mock('~~/server/utils/jobs', () => ({ listJobs }))
vi.mock('~~/server/utils/prisma', () => ({ prisma: { $queryRaw: query, integrationLog: { count, findFirst, findMany } } }))
vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('setResponseHeader', vi.fn())

const { default: handler } = await import('~~/server/api/status-sistema/index.get')

describe('status do sistema', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requirePermission.mockResolvedValue({})
    query.mockResolvedValue([])
    listJobs.mockResolvedValue([{ title: 'Job', isEnabled: true, mode: 'BOTH', scheduleLabel: 'Diariamente', lastExecution: { status: 'FAILED', startedAt: '2026-12-01T00:00:00.000Z', errorMessage: 'sensível' } }])
    count.mockResolvedValue(1)
    findFirst.mockResolvedValue({ createdAt: new Date('2026-12-01T00:00:00Z') })
    findMany.mockResolvedValue([{ createdAt: new Date('2026-12-01T00:00:00Z') }])
  })

  it('exige permissão antes de consultar os dados', async () => {
    requirePermission.mockRejectedValueOnce(new Error('Acesso negado'))
    await expect(handler({} as never)).rejects.toThrow('Acesso negado')
    expect(requirePermission).toHaveBeenCalledWith({}, 'status-sistema.view')
    expect(query).not.toHaveBeenCalled()
    expect(listJobs).not.toHaveBeenCalled()
  })

  it('retorna somente o resumo operacional sem detalhes sensíveis', async () => {
    const result = await handler({} as never)
    expect(result.jobs[0]?.lastExecution).toEqual({ status: 'FAILED', startedAt: '2026-12-01T00:00:00.000Z' })
    expect(result.integrations.failures24h).toBe(1)
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ select: { createdAt: true }, take: 5 }))
  })
})
