import { createHash, randomBytes } from 'node:crypto'
import { requireTestProfileAdmin } from '~~/server/utils/test-profile'
import { prisma } from '~~/server/utils/prisma'
import { createAuditLog } from '~~/server/utils/audit'
import { NO_ROLE_TEST_PROFILE_ID } from '~~/server/utils/test-session'

export default defineEventHandler(async (event) => {
  const { user } = await requireTestProfileAdmin(event)
  const body = await readBody<{ profileId?: unknown; withoutRole?: unknown }>(event)
  const withoutRole = body?.withoutRole === true
  const profileId = withoutRole ? NO_ROLE_TEST_PROFILE_ID : typeof body?.profileId === 'string' ? body.profileId : ''
  const profile = withoutRole ? null : await prisma.testProfile.findUnique({ where: { id: profileId } })
  if (!withoutRole && (!profile || !profile.isActive)) throw createError({ statusCode: 404, message: 'Perfil de teste não encontrado.' })
  const token = randomBytes(32).toString('hex')
  const session = await prisma.testSession.create({ data: {
    tokenHash: createHash('sha256').update(token).digest('hex'), actorId: user.id, profileId,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  } })
  await createAuditLog({ eventType: 'TEST_SESSION_STARTED', entityType: 'TestProfile', entityId: profileId, entityLabel: profile?.name ?? 'Sem perfil', action: 'start', actor: user, metadata: { sessionId: session.id } })
  setCookie(event, 'financee-test-session', token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' })
  return { ok: true }
})
