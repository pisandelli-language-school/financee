import { describe, expect, it } from 'vitest'
import { authFailureDestination, getAuthErrorCode } from '~/utils/auth-errors'

describe('auth failure routing', () => {
  it('sends only authenticated users awaiting a profile to the welcome page', () => {
    expect(authFailureDestination({ statusCode: 403, data: { data: { code: 'INTERNAL_ROLE_REQUIRED' } } })).toBe('/boas-vindas')
    expect(authFailureDestination({ statusCode: 403, data: { code: 'USER_INACTIVE' } })).toBe('/acesso-negado')
    expect(authFailureDestination({ statusCode: 403, data: { code: 'TEACHER_BLOCKED' } })).toBe('/acesso-negado')
    expect(authFailureDestination({ statusCode: 401, data: { code: 'INTERNAL_ROLE_REQUIRED' } })).toBe('/acesso-negado')
    expect(getAuthErrorCode({})).toBe('')
  })
})
