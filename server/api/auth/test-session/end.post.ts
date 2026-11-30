import { createHash } from 'node:crypto'
import { requireSupabaseUser } from '~~/server/utils/auth'
import { prisma } from '~~/server/utils/prisma'
import { createAuditLog } from '~~/server/utils/audit'

export default defineEventHandler(async (event) => {
  const identity = await requireSupabaseUser(event)
  const token = getCookie(event, 'financee-test-session')
  if (token) {
    const session = await prisma.testSession.findUnique({ where: { tokenHash: createHash('sha256').update(token).digest('hex') } })
    const actor = await prisma.user.findUnique({ where: { email: identity.email } })
    if (session && actor && session.actorId === actor.id && !session.endedAt) {
      await prisma.testSession.update({ where: { id: session.id }, data: { endedAt: new Date() } })
      await createAuditLog({ eventType: 'TEST_SESSION_ENDED', entityType: 'TestProfile', entityId: session.profileId, action: 'end', actor, metadata: { sessionId: session.id } })
    }
  }
  deleteCookie(event, 'financee-test-session', { path: '/' })
  return { ok: true }
})
