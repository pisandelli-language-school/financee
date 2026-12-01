import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  sessionUser: vi.fn(), google: vi.fn(), identity: vi.fn(), access: vi.fn(),
  findUser: vi.fn(), findSession: vi.fn(), findProfile: vi.fn(),
}))
vi.mock('#supabase/server', () => ({ serverSupabaseUser: mocks.sessionUser }))
vi.mock('~~/server/utils/google', () => ({ getGoogleWorkspaceUser: mocks.google }))
vi.mock('~~/server/utils/auth-workspace', () => ({ resolveWorkspaceIdentity: mocks.identity, evaluateWorkspaceAccess: mocks.access }))
vi.mock('~~/server/utils/rbac', () => ({ ensureRbacSeeded: vi.fn() }))
vi.mock('~~/server/utils/prisma', () => ({ prisma: { user: { findUnique: mocks.findUser }, testSession: { findUnique: mocks.findSession }, testProfile: { findUnique: mocks.findProfile } } }))
vi.stubGlobal('getCookie', () => 'token')
vi.stubGlobal('createError', (input: { message: string; statusCode: number }) => Object.assign(new Error(input.message), input))

describe('no-role test session', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.sessionUser.mockResolvedValue({ id: 'auth', email: 'admin@example.com' })
    mocks.google.mockResolvedValue({})
    mocks.identity.mockReturnValue({})
    mocks.access.mockReturnValue({ allowed: true })
    mocks.findUser.mockResolvedValue({ id: 'admin', isActive: true, deletedAt: null, internalRole: { name: 'Admin', permissions: [] }, preferences: null })
    mocks.findSession.mockResolvedValue({ actorId: 'admin', profileId: '__no_internal_role__', expiresAt: new Date(Date.now() + 60000), endedAt: null })
  })

  it('denies protected resources with the same pending-profile code', async () => {
    const { requirePermission } = await import('~~/server/utils/auth')
    await expect(requirePermission({} as never, 'contas.view')).rejects.toMatchObject({ statusCode: 403, data: { code: 'INTERNAL_ROLE_REQUIRED', testSession: true } })
    expect(mocks.findProfile).not.toHaveBeenCalled()
  })

  it('rejects an expired or foreign session before simulating the profile', async () => {
    const { requireFinanceeUser } = await import('~~/server/utils/auth')
    mocks.findSession.mockResolvedValueOnce({ actorId: 'other', profileId: '__no_internal_role__', expiresAt: new Date(Date.now() + 60000), endedAt: null })
    await expect(requireFinanceeUser({} as never)).rejects.toMatchObject({ data: { code: 'TEST_SESSION_INVALID' } })
  })
})
