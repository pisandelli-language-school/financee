import { requireTestProfileAdmin } from '~~/server/utils/test-profile'
import { prisma } from '~~/server/utils/prisma'
import { createAuditLog } from '~~/server/utils/audit'

export default defineEventHandler(async (event) => {
  const { user } = await requireTestProfileAdmin(event)
  const id = getRouterParam(event, 'id') ?? ''
  const body = await readBody<{ name?: unknown, roleId?: unknown, isActive?: unknown }>(event)
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  const roleId = typeof body?.roleId === 'string' ? body.roleId : ''
  if (!name || name.length > 100 || !roleId || typeof body.isActive !== 'boolean' || !await prisma.role.findUnique({ where: { id: roleId } })) {
    throw createError({ statusCode: 400, message: 'Informe um nome, papel e status válidos.' })
  }
  const before = await prisma.testProfile.findUnique({ where: { id } })
  if (!before) throw createError({ statusCode: 404, message: 'Perfil de teste não encontrado.' })
  const profile = await prisma.testProfile.update({ where: { id }, data: { name, roleId, isActive: body.isActive } })
  await createAuditLog({ eventType: 'TEST_PROFILE_UPDATED', entityType: 'TestProfile', entityId: id, entityLabel: name, action: 'update', actor: user, before, after: profile })
  return profile
})
