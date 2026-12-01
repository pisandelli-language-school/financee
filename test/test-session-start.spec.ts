import { beforeEach, describe, expect, it, vi } from 'vitest'

const requireTestProfileAdmin = vi.fn()
const findProfile = vi.fn()
const createSession = vi.fn()
const createAuditLog = vi.fn()
vi.mock('~~/server/utils/test-profile', () => ({ requireTestProfileAdmin }))
vi.mock('~~/server/utils/prisma', () => ({ prisma: { testProfile: { findUnique: findProfile }, testSession: { create: createSession } } }))
vi.mock('~~/server/utils/audit', () => ({ createAuditLog }))
vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('readBody', (event: { body: unknown }) => event.body)
vi.stubGlobal('setCookie', vi.fn())
vi.stubGlobal('createError', (input: { message: string, statusCode: number }) => Object.assign(new Error(input.message), input))

describe('start test session', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireTestProfileAdmin.mockResolvedValue({ user: { id: 'admin', email: 'admin@example.com' } })
  })

  it('rejects a real user ID or inactive profile', async () => {
    const handler = (await import('~~/server/api/auth/test-session/start.post')).default
    findProfile.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'profile', isActive: false })
    await expect(handler({ body: { profileId: 'real-user' } } as never)).rejects.toMatchObject({ statusCode: 404 })
    await expect(handler({ body: { profileId: 'profile' } } as never)).rejects.toMatchObject({ statusCode: 404 })
    expect(createSession).not.toHaveBeenCalled()
  })

  it('records the administrator and issues a protected cookie for an active profile', async () => {
    const handler = (await import('~~/server/api/auth/test-session/start.post')).default
    findProfile.mockResolvedValue({ id: 'profile', name: 'Teste', isActive: true })
    createSession.mockResolvedValue({ id: 'session' })
    await handler({ body: { profileId: 'profile' } } as never)
    expect(createSession).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ actorId: 'admin', profileId: 'profile' }) }))
    expect(createAuditLog).toHaveBeenCalledWith(expect.objectContaining({ eventType: 'TEST_SESSION_STARTED' }))
    expect(setCookie).toHaveBeenCalledWith(expect.anything(), 'financee-test-session', expect.any(String), expect.objectContaining({ httpOnly: true, sameSite: 'lax' }))
  })
  it('starts a no-role simulation without looking up a test profile', async () => {
    const handler = (await import('~~/server/api/auth/test-session/start.post')).default
    createSession.mockResolvedValue({ id: 'session' })
    await handler({ body: { withoutRole: true } } as never)
    expect(findProfile).not.toHaveBeenCalled()
    expect(createSession).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ actorId: 'admin', profileId: '__no_internal_role__' }) }))
    expect(createAuditLog).toHaveBeenCalledWith(expect.objectContaining({ entityLabel: 'Sem perfil' }))
  })

})
