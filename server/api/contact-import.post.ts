import { contactImportSchema, documentKey, importedContactToForm, nameKey, validateImportedContact } from '~~/shared/utils/contact-import'
import { requirePermission } from '~~/server/utils/auth'
import { normalizeContactPayload } from '~~/server/utils/backoffice'
import { prisma } from '~~/server/utils/prisma'

export default defineEventHandler(async (event) => {
  const { user: actor } = await requirePermission(event, 'contatos.create')
  const body = await readBody(event)
  const parsed = contactImportSchema.safeParse(body?.file)
  if (!parsed.success || typeof body?.confirm !== 'boolean') {
    const issue = parsed.success ? null : parsed.error.issues[0]
    const location = issue?.path.join('.')
    throw createError({ statusCode: 400, statusMessage: location ? `Arquivo inválido no campo ${location}: ${issue?.message}` : 'Arquivo de contatos inválido.' })
  }
  const contacts = parsed.data.contacts
  const inspect = async (db: Pick<typeof prisma, 'contact'>) => {
    const existing = await db.contact.findMany({ where: { deletedAt: null }, select: { name: true, document: true } })
    const documents = new Set(existing.map(item => documentKey(item.document)).filter(Boolean))
    const names = new Set(existing.map(item => nameKey(item.name)))
    return contacts.map((contact, index) => {
      const pending = validateImportedContact(contact)
      if (!pending.length) {
        try {
          normalizeContactPayload(importedContactToForm(contact))
        } catch (error) {
          const validation = error as { statusMessage?: string, data?: { message?: string } }
          pending.push(validation.data?.message || validation.statusMessage || 'Dados inválidos.')
        }
      }
      const doc = documentKey(contact.document)
      const name = nameKey(contact.name)
      const duplicate = !pending.length && Boolean((doc && documents.has(doc)) || names.has(name))
      if (!pending.length) {
        if (doc) documents.add(doc)
        names.add(name)
      }
      return { index: index + 1, name: contact.name, pending, duplicate }
    })
  }
  if (!body.confirm) return { items: await inspect(prisma) }
  return await prisma.$transaction(async (tx) => {
    const items = await inspect(tx as unknown as Pick<typeof prisma, 'contact'>)
    if (items.some(item => item.duplicate)) {
      throw createError({ statusCode: 409, statusMessage: 'Há possíveis contatos duplicados. Revise o arquivo antes de importar.', data: { items } })
    }
    const eligible = contacts.filter((_, index) => !items[index]!.pending.length)
    if (!eligible.length) throw createError({ statusCode: 400, statusMessage: 'Nenhum contato está pronto para importação.' })
    for (const contact of eligible) {
      const payload = normalizeContactPayload(importedContactToForm(contact))
      await tx.contact.create({ data: {
        name: payload.name, tradeName: payload.tradeName, document: payload.document,
        documentType: payload.documentType, nature: payload.nature, birthDate: payload.birthDate,
        municipalRegistration: payload.municipalRegistration, email: payload.email, phone: payload.phone,
        notes: payload.notes, isActive: payload.isActive,
        roleAssignments: { create: payload.roles.map(role => ({ role })) },
        ...(payload.address ? { address: { create: payload.address } } : {}),
        ...(payload.financialResponsible ? { financialResponsible: { create: payload.financialResponsible } } : {}),
      } })
    }
    await tx.auditLog.create({ data: {
      severity: 'INFO', eventType: 'CONTACTS_IMPORTED', entityType: 'Contact', entityId: 'batch', action: 'import',
      userId: actor.id, userEmail: actor.email,
      metadata: { count: eligible.length, skipped: items.length - eligible.length },
    } })
    return { count: eligible.length, skipped: items.length - eligible.length }
  })
})
