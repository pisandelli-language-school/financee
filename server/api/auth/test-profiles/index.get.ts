import { requireTestProfileAdmin } from '~~/server/utils/test-profile'
import { prisma } from '~~/server/utils/prisma'

export default defineEventHandler(async (event) => {
  await requireTestProfileAdmin(event)
  return await prisma.testProfile.findMany({ include: { role: true }, orderBy: { createdAt: 'desc' } })
})
