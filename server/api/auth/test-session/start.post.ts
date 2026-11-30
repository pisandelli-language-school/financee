import { createHash, randomBytes } from 'node:crypto'
import { requireTestProfileAdmin } from '~~/server/utils/test-profile'
import { prisma } from '~~/server/utils/prisma'
import { createAuditLog } from '~~/server/utils/audit'

export default defineEventHandler(async (event) => {
  const { user } = await requireTestProfileAdmin(event)
  const body = await readBody<{ profileId?: unknown }>(event)
  const profileId = typeof body?.profileId === 'string' ? body.profileId : ''
  const profile = await prisma.testProfile.findUnique({ where: { id: profileId } })
  if (!profile || !profile.isActive) throw createError({ statusCode: 404, message: 'Perfil de teste não encontrado.' })
  const token = randomBytes(32).toString('hex')
  const session = await prisma.testSession.create({ data: {
    tokenHash: createHash('sha256').update(token).digest('hex'), actorId: user.id, profileId,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  } })
  await createAuditLog({ eventType: 'TEST_SESSION_STARTED', entityType: 'TestProfile', entityId: profile.id, entityLabel: profile.name, action: 'start', actor: user, metadata: { sessionId: session.id } })
  setCookie(event, 'financee-test-session', token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' })
  return { ok: true }
})
