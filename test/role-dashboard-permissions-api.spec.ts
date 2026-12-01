import { beforeEach, describe, expect, it, vi } from 'vitest'

const roleUpdate = vi.fn()
const deleteMany = vi.fn()
const createMany = vi.fn()
const audit = vi.fn()
const role = { id: 'role', name: 'Equipe', dashboardFinancialEnabled: true, dashboardOperationalEnabled: true }
vi.mock('~~/server/utils/auth', () => ({ requirePermission: vi.fn().mockResolvedValue({ user: { id: 'admin' } }) }))
vi.mock('~~/server/utils/audit', () => ({ createAuditLog: audit }))
vi.mock('~~/server/utils/prisma', () => ({ prisma: {
  role: { findUnique: vi.fn().mockResolvedValue(role), findUniqueOrThrow: vi.fn().mockResolvedValue({ ...role, dashboardFinancialEnabled: false, permissions: [], _count: { users: 0 }, createdAt: new Date(), updatedAt: new Date() }) },
  rolePermission: { findMany: vi.fn().mockResolvedValue([]) },
  permission: { findMany: vi.fn().mockResolvedValue([]) },
  $transaction: (fn: (tx: unknown) => unknown) => fn({ role: { update: roleUpdate }, rolePermission: { deleteMany, createMany } }),
} }))
vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('getRouterParam', () => 'role')
vi.stubGlobal('readBody', (event: { body: unknown }) => event.body)
vi.stubGlobal('createError', (input: { message: string, statusCode: number }) => Object.assign(new Error(input.message), input))

describe('role dashboard settings', () => {
  beforeEach(() => vi.clearAllMocks())

  it('persists and audits the selected views', async () => {
    const handler = (await import('~~/server/api/auth/roles/[id]/permissions.patch')).default
    const response = await handler({ body: { permissionKeys: [], dashboardViews: { financial: false, operational: true } } } as never)
    expect(roleUpdate).toHaveBeenCalledWith({ where: { id: 'role' }, data: { dashboardFinancialEnabled: false, dashboardOperationalEnabled: true } })
    expect(response.dashboardViews).toEqual({ financial: false, operational: true })
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ before: expect.objectContaining({ dashboardViews: { financial: true, operational: true } }), after: expect.objectContaining({ dashboardViews: { financial: false, operational: true } }) }))
  })

  it('rejects malformed view settings before changing permissions', async () => {
    const handler = (await import('~~/server/api/auth/roles/[id]/permissions.patch')).default
    await expect(handler({ body: { permissionKeys: [], dashboardViews: { financial: 'false', operational: true } } } as never)).rejects.toMatchObject({ statusCode: 400 })
    expect(deleteMany).not.toHaveBeenCalled()
  })
})
