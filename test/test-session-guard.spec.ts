import { describe, expect, it, vi } from 'vitest'

vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('getCookie', (event: { cookie?: string }) => event.cookie)
vi.stubGlobal('getRequestURL', (event: { url: string }) => new URL(event.url, 'http://localhost'))
vi.stubGlobal('createError', (input: { message: string, statusCode: number }) => Object.assign(new Error(input.message), input))

describe('test session read-only guard', () => {
  it('blocks mutations and side-effecting GET routes while allowing the exit', async () => {
    const guard = (await import('~~/server/middleware/test-session')).default as unknown as (event: object) => void
    const request = (method: string, url: string) => ({ method, url, cookie: 'test-token' })
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(() => guard(request(method, '/api/lancamentos/123'))).toThrow('bloqueada')
    }
    expect(() => guard(request('GET', '/api/jobs/check-contracts'))).toThrow('bloqueada')
    expect(() => guard(request('GET', '/api/integrations/v1/contacts'))).toThrow('bloqueada')
    expect(() => guard(request('GET', '/api/lancamentos/123'))).not.toThrow()
    expect(() => guard(request('POST', '/api/auth/test-session/end'))).not.toThrow()
    expect(() => guard({ method: 'POST', url: '/api/lancamentos' })).not.toThrow()
  })
})
