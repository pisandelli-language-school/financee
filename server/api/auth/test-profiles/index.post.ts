import { requireTestProfileAdmin } from '~~/server/utils/test-profile'
import { prisma } from '~~/server/utils/prisma'
import { createAuditLog } from '~~/server/utils/audit'

export default defineEventHandler(async (event) => {
  const { user } = await requireTestProfileAdmin(event)
  const body = await readBody<{ name?: unknown, roleId?: unknown }>(event)
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  const roleId = typeof body?.roleId === 'string' ? body.roleId : ''
  if (!name || name.length > 100 || !roleId || !await prisma.role.findUnique({ where: { id: roleId } })) {
    throw createError({ statusCode: 400, message: 'Informe um nome e um papel válido.' })
  }
  const profile = await prisma.testProfile.create({ data: { name, roleId } })
  await createAuditLog({ eventType: 'TEST_PROFILE_CREATED', entityType: 'TestProfile', entityId: profile.id, entityLabel: name, action: 'create', actor: user, metadata: { roleId } })
  return profile
})
