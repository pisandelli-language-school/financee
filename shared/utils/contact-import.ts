import { z } from 'zod'
import { contactSchema } from '~~/app/validators/contact'
import type { ContactFormValues } from '~~/app/types/backoffice'

const optionalText = z.string().trim().max(191).nullable().optional().transform(value => value || null)
const financialResponsibleSchema = z.object({ name: optionalText, email: optionalText, phone: optionalText, role: optionalText }).strict()
const addressSchema = z.object({
  country: optionalText, state: optionalText, city: optionalText, postalCode: optionalText,
  street: optionalText, number: optionalText, complement: optionalText, district: optionalText,
}).strict()

export const contactImportSchema = z.object({
  version: z.literal(1),
  contacts: z.array(z.object({
    name: z.string().trim().max(191).nullable().optional().transform(value => value || ''), tradeName: optionalText,
    nature: z.enum(['INDIVIDUAL', 'COMPANY', 'FOREIGN', 'UNKNOWN']).nullable().optional().transform(value => value ?? 'UNKNOWN'),
    document: optionalText, documentType: z.enum(['CPF', 'CNPJ', 'FOREIGN_DOCUMENT']).nullable().optional(),
    roles: z.array(z.enum(['CLIENT', 'SUPPLIER', 'OTHER'])).max(3).refine(roles => new Set(roles).size === roles.length).nullable().optional().transform(value => value ?? []),
    email: optionalText, phone: optionalText, birthDate: optionalText, financialResponsible: financialResponsibleSchema.nullable().optional(), municipalRegistration: optionalText, notes: z.string().trim().refine(value => new TextEncoder().encode(value).length <= 65535, 'Observações excedem o limite de 65.535 bytes.').nullable().optional().transform(value => value || null),
    address: addressSchema.nullable().optional(),
  }).strict()).min(1).max(1000),
}).strict()

export type ImportContact = z.output<typeof contactImportSchema>['contacts'][number]

export function importedContactToForm(contact: ImportContact): ContactFormValues {
  return {
    name: contact.name, tradeName: contact.tradeName ?? '', document: contact.document ?? '',
    documentType: contact.documentType ?? '', nature: contact.nature, roles: contact.roles,
    birthDate: contact.birthDate ?? '', municipalRegistration: contact.municipalRegistration ?? '',
    email: contact.email ?? '', phone: contact.phone ?? '', notes: contact.notes ?? '', isActive: true,
    address: {
      country: contact.address?.country ?? 'BRASIL', state: contact.address?.state ?? '',
      city: contact.address?.city ?? '', postalCode: contact.address?.postalCode ?? '',
      street: contact.address?.street ?? '', number: contact.address?.number ?? '',
      complement: contact.address?.complement ?? '', district: contact.address?.district ?? '',
    },
    financialResponsible: {
      name: contact.financialResponsible?.name ?? '', email: contact.financialResponsible?.email ?? '',
      phone: contact.financialResponsible?.phone ?? '', role: contact.financialResponsible?.role ?? '',
    },
  }
}

export function validateImportedContact(contact: ImportContact): string[] {
  const form = importedContactToForm(contact)
  const result = contactSchema.safeParse(form)
  const issues = result.success ? [] : result.error.issues.map(issue => {
    if (issue.path[0] === 'nature') return 'Selecione a natureza do contato.'
    return issue.message
  })
  if (!form.name) issues.push('Nome do contato é obrigatório.')
  if (!form.roles.length) issues.push('Selecione ao menos uma classificação.')
  if (contact.nature === 'UNKNOWN') issues.push(...contactPendingFields(contact).map(field => `${field}: precisa de revisão.`))
  if (form.birthDate) {
    const date = new Date(`${form.birthDate}T00:00:00.000Z`)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.birthDate) || Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== form.birthDate) issues.push('Data de nascimento inválida.')
  }
  const responsible = form.financialResponsible
  if (form.nature !== 'COMPANY' && Object.values(responsible).some(value => value.trim()) && (!responsible.name.trim() || !responsible.email.trim())) {
    issues.push('Responsável financeiro precisa de nome e e-mail.')
  }
  if (form.nature === 'FOREIGN' && form.documentType === 'CPF') issues.push('Contato estrangeiro não pode usar CPF.')
  return [...new Set(issues)]
}

export function contactPendingFields(contact: {
  nature: string, document: string | null, email: string | null, phone: string | null,
  birthDate?: Date | string | null, financialResponsible?: { name: string | null, email: string | null } | null,
  notes?: string | null,
}) {
  const pending: string[] = []
  if (contact.notes?.includes('IMPORTAÇÃO CONTROLLE — REVISAR:')) pending.push('Dados provisórios')
  if (contact.nature === 'UNKNOWN') pending.push('Natureza')
  if (contact.nature === 'INDIVIDUAL' && !contact.document && !contact.birthDate) pending.push('CPF ou data de nascimento')
  if (contact.nature === 'COMPANY' && !contact.document) pending.push('CNPJ')
  if (contact.nature === 'UNKNOWN' && !contact.document) pending.push('Documento')
  if (contact.nature === 'INDIVIDUAL' && contact.document && contact.document.replace(/\D/g, '').length !== 11) pending.push('CPF inválido')
  if (contact.nature === 'COMPANY' && contact.document && contact.document.replace(/[^0-9a-z]/gi, '').length !== 14) pending.push('CNPJ inválido')
  if ((contact.nature === 'INDIVIDUAL' || contact.nature === 'COMPANY' || contact.nature === 'UNKNOWN') && !contact.email) pending.push('E-mail')
  else if (contact.email && !z.string().email().safeParse(contact.email).success) pending.push('E-mail inválido')
  if ((contact.nature === 'INDIVIDUAL' || contact.nature === 'COMPANY' || contact.nature === 'UNKNOWN') && !contact.phone) pending.push('Telefone')
  else if (contact.phone && ![10, 11].includes(contact.phone.replace(/\D/g, '').length)) pending.push('Telefone inválido')
  if (contact.nature === 'COMPANY' && (!contact.financialResponsible?.name || !contact.financialResponsible?.email)) pending.push('Responsável financeiro')
  return pending
}

export function documentKey(value: string | null | undefined) {
  return value?.replace(/[^\p{L}\p{N}]/gu, '').toUpperCase() || ''
}
export function nameKey(value: string) {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR')
}
