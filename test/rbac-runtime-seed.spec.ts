import { describe, expect, it, vi } from 'vitest'

const permissionUpsert = vi.fn().mockResolvedValue({})
const roleUpsert = vi.fn().mockResolvedValue({})
vi.mock('~~/server/utils/prisma', () => ({ prisma: {
  permission: { upsert: permissionUpsert },
  role: { upsert: roleUpsert },
} }))

describe('runtime RBAC initialization', () => {
  it('sets defaults only when roles are created, preserving edited permissions', async () => {
    const { ensureRbacSeeded } = await import('~~/server/utils/rbac')
    await ensureRbacSeeded()
    expect(roleUpsert).toHaveBeenCalledTimes(4)
    for (const [input] of roleUpsert.mock.calls) {
      expect(input.update).not.toHaveProperty('permissions')
      expect(input.create.permissions.create.length).toBeGreaterThan(0)
    }
  })
})
