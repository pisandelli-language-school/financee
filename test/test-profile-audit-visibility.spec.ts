import { beforeEach, describe, expect, it, vi } from 'vitest'

const requirePermission = vi.fn()
const findUnique = vi.fn()
vi.mock('~~/server/utils/auth', () => ({ requirePermission }))
vi.mock('~~/server/utils/prisma', () => ({ prisma: { auditLog: { findUnique } } }))
vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('getRouterParam', () => 'audit-id')
vi.stubGlobal('createError', (input: { message: string, statusCode: number }) => Object.assign(new Error(input.message), input))

describe('test profile audit visibility', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    findUnique.mockResolvedValue({ entityType: 'TestProfile', createdAt: new Date() })
  })

  it('hides profile audit details from non-admin users and simulated admins', async () => {
    const handler = (await import('~~/server/api/auth/audit/[id].get')).default
    requirePermission.mockResolvedValueOnce({ current: { user: { internalRoleName: 'Gestor' } } })
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 404 })
    requirePermission.mockResolvedValueOnce({ current: { user: { internalRoleName: 'Admin' }, testSession: { profileName: 'Teste' } } })
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 404 })
    requirePermission.mockResolvedValueOnce({ current: { user: { internalRoleName: 'Admin' } } })
    await expect(handler({} as never)).resolves.toMatchObject({ entityType: 'TestProfile' })
  })
})
