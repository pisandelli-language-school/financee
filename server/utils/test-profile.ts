import type { H3Event } from 'h3'
import { resolveAuthenticatedFinanceeUser } from '~~/server/utils/auth'

export async function requireTestProfileAdmin(event: H3Event) {
  if (getCookie(event, 'financee-test-session')) {
    throw createError({ statusCode: 403, message: 'Encerre o modo de teste primeiro.' })
  }
  const resolved = await resolveAuthenticatedFinanceeUser(event)
  if (resolved.user.internalRole?.name !== 'Admin') {
    throw createError({ statusCode: 403, message: 'Acesso permitido somente a administradores.' })
  }
  return resolved
}
