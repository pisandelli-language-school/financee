import { requirePermission } from '~~/server/utils/auth'
import { prisma } from '~~/server/utils/prisma'

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'lancamentos.view')

  const where = { isActive: true, deletedAt: null }
  const [accounts, categories, contacts, costCenters, paymentMethods, tags] = await Promise.all([
    prisma.account.findMany({ where, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.category.findMany({ where, select: { id: true, name: true, type: true, parentId: true, parent: { select: { name: true } } }, orderBy: { name: 'asc' } }),
    prisma.contact.findMany({ where, select: { id: true, name: true, roleAssignments: { select: { role: true } } }, orderBy: { name: 'asc' } }),
    prisma.costCenter.findMany({ where, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.paymentMethod.findMany({ where, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.tag.findMany({ where, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
  ])

  return {
    accounts,
    categories: categories.map(({ parent, ...category }) => ({ ...category, parentName: parent?.name ?? null })),
    contacts: contacts.map(({ roleAssignments, ...contact }) => ({ ...contact, roles: roleAssignments.map(item => item.role) })),
    costCenters,
    paymentMethods,
    tags,
  }
})
