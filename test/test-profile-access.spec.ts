import { beforeEach, describe, expect, it, vi } from 'vitest'

const resolveAuthenticatedFinanceeUser = vi.fn()
vi.mock('~~/server/utils/auth', () => ({ resolveAuthenticatedFinanceeUser }))
vi.stubGlobal('getCookie', (event: { cookie?: string }) => event.cookie)
vi.stubGlobal('createError', (input: { message: string, statusCode: number }) => Object.assign(new Error(input.message), input))

describe('test profile administration', () => {
  beforeEach(() => vi.clearAllMocks())

  it('requires the real Admin role and refuses access from a test session', async () => {
    const { requireTestProfileAdmin } = await import('~~/server/utils/test-profile')
    resolveAuthenticatedFinanceeUser.mockResolvedValue({ user: { internalRole: { name: 'Gestor' } } })
    await expect(requireTestProfileAdmin({} as never)).rejects.toMatchObject({ statusCode: 403 })
    resolveAuthenticatedFinanceeUser.mockResolvedValue({ user: { internalRole: { name: 'Admin' } } })
    await expect(requireTestProfileAdmin({ cookie: 'test' } as never)).rejects.toMatchObject({ statusCode: 403 })
    await expect(requireTestProfileAdmin({} as never)).resolves.toMatchObject({ user: { internalRole: { name: 'Admin' } } })
  })
})
