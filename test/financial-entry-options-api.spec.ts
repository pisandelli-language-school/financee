import { beforeEach, describe, expect, it, vi } from 'vitest'

const { requirePermission, account, category, contact, costCenter, paymentMethod, tag } = vi.hoisted(() => ({
  requirePermission: vi.fn(),
  account: { findMany: vi.fn() },
  category: { findMany: vi.fn() },
  contact: { findMany: vi.fn() },
  costCenter: { findMany: vi.fn() },
  paymentMethod: { findMany: vi.fn() },
  tag: { findMany: vi.fn() },
}))

vi.mock('~~/server/utils/auth', () => ({ requirePermission }))
vi.mock('~~/server/utils/prisma', () => ({ prisma: { account, category, contact, costCenter, paymentMethod, tag } }))
vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)

describe('financial entry options', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requirePermission.mockResolvedValue({})
    for (const model of [account, category, contact, costCenter, paymentMethod, tag]) model.findMany.mockResolvedValue([])
  })

  it('rejects requests without entry access before querying', async () => {
    requirePermission.mockRejectedValueOnce(new Error('Acesso negado'))
    const handler = (await import('~~/server/api/lancamentos/options.get')).default
    await expect(handler({} as never)).rejects.toThrow('Acesso negado')
    expect(account.findMany).not.toHaveBeenCalled()
  })

  it('returns only the fields needed to select active records', async () => {
    account.findMany.mockResolvedValueOnce([{ id: 'a', name: 'Conta' }])
    category.findMany.mockResolvedValueOnce([{ id: 'c', name: 'Mensalidade', type: 'INCOME', parentId: null, parent: null }])
    contact.findMany.mockResolvedValueOnce([{ id: 'p', name: 'Pessoa', roleAssignments: [{ role: 'CLIENT' }] }])
    const handler = (await import('~~/server/api/lancamentos/options.get')).default
    const result = await handler({} as never)
    expect(requirePermission).toHaveBeenCalledWith(expect.anything(), 'lancamentos.view')
    expect(account.findMany).toHaveBeenCalledWith({ where: { isActive: true, deletedAt: null }, select: { id: true, name: true }, orderBy: { name: 'asc' } })
    expect(result.accounts).toEqual([{ id: 'a', name: 'Conta' }])
    expect(result.contacts).toEqual([{ id: 'p', name: 'Pessoa', roles: ['CLIENT'] }])
    expect(result.categories[0]).toMatchObject({ parentName: null })
  })
})
