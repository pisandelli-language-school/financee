import { beforeEach, describe, expect, it, vi } from 'vitest'
import { contactImportSchema, contactPendingFields } from '../shared/utils/contact-import'

const { findMany, create, auditCreate, requirePermission, readBody } = vi.hoisted(() => ({
  findMany: vi.fn(), create: vi.fn(), auditCreate: vi.fn(), requirePermission: vi.fn(), readBody: vi.fn(),
}))
vi.mock('~~/server/utils/auth', () => ({ requirePermission }))
vi.mock('~~/server/utils/prisma', () => {
  const db = { contact: { findMany, create }, auditLog: { create: auditCreate } }
  return { prisma: { ...db, $transaction: (callback: (tx: typeof db) => unknown) => callback(db) } }
})
vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
vi.stubGlobal('readBody', readBody)
vi.stubGlobal('createError', (error: unknown) => error)
const { default: handler } = await import('../server/api/contact-import.post')

const legacy = { name: 'Contato legado', nature: 'UNKNOWN', roles: ['CLIENT'], document: null, email: null, phone: null }
const company = { name: 'Empresa', nature: 'COMPANY', roles: ['SUPPLIER'], document: '12.345.678/0001-90', email: 'empresa@example.com', phone: '85999990000', financialResponsible: { name: 'Responsável', email: 'responsavel@example.com' } }
const valid = { name: 'Contato completo', nature: 'INDIVIDUAL', roles: ['CLIENT'], document: '123.456.789-00', email: 'contato@example.com', phone: '85999990000' }

describe('importação de contatos', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    findMany.mockResolvedValue([])
    requirePermission.mockResolvedValue({ user: { id: 'user', email: 'user@example.com' } })
  })
  it('mantém os dados ausentes e sinaliza pendências', () => {
    const result = contactImportSchema.parse({ version: 1, contacts: [legacy, company] })
    expect(contactPendingFields(result.contacts[0]!)).toEqual(['Natureza', 'Documento', 'E-mail', 'Telefone'])
    expect(contactPendingFields(result.contacts[1]!)).not.toContain('Responsável financeiro')
    expect(result.contacts[0]?.document).toBeNull()
  })
  it('aceita observações longas e rejeita textos maiores que o limite do banco em bytes', () => {
    expect(contactImportSchema.safeParse({ version: 1, contacts: [{ ...legacy, notes: 'á'.repeat(300) }] }).success).toBe(true)
    expect(contactImportSchema.safeParse({ version: 1, contacts: [{ ...legacy, notes: 'á'.repeat(32768) }] }).success).toBe(false)
  })
  it('sinaliza dados provisórios até a observação de revisão ser removida', () => {
    expect(contactPendingFields({ ...valid, notes: 'IMPORTAÇÃO CONTROLLE — REVISAR: telefone provisório' })).toContain('Dados provisórios')
    expect(contactPendingFields({ ...valid, notes: 'Dados corrigidos' })).not.toContain('Dados provisórios')
  })
  it('rejeita campos não reconhecidos e versão incompatível', () => {
    expect(contactImportSchema.safeParse({ version: 2, contacts: [legacy] }).success).toBe(false)
    expect(contactImportSchema.safeParse({ version: 1, contacts: [{ ...legacy, id: 'injetado' }] }).success).toBe(false)
  })
  it('exige permissão e não grava na prévia', async () => {
    readBody.mockResolvedValue({ confirm: false, file: { version: 1, contacts: [legacy] } })
    const result = await handler({} as never)
    expect(requirePermission).toHaveBeenCalledWith(expect.anything(), 'contatos.import')
    expect(result).toMatchObject({ items: [{ pending: expect.arrayContaining(['Selecione a natureza do contato.']) }] })
    expect(create).not.toHaveBeenCalled()
  })
  it('bloqueia importação antes de ler os dados quando a permissão é negada', async () => {
    requirePermission.mockRejectedValueOnce({ statusCode: 403 })
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 403 })
    expect(readBody).not.toHaveBeenCalled()
    expect(create).not.toHaveBeenCalled()
  })
  it('bloqueia duplicidade de documento mesmo com pontuação diferente', async () => {
    findMany.mockResolvedValue([{ name: 'Outra empresa', document: '12345678000190' }])
    readBody.mockResolvedValue({ confirm: true, file: { version: 1, contacts: [company] } })
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 409 })
    expect(create).not.toHaveBeenCalled()
  })
  it('permite reimportar contatos excluídos sem ignorar cadastros não excluídos', async () => {
    const stored = [
      { name: valid.name, document: valid.document, deletedAt: new Date('2026-01-01') },
      { name: 'Empresa ativa', document: company.document, deletedAt: null },
    ]
    findMany.mockImplementation(async (query: { where?: { deletedAt?: null } }) => (
      query.where?.deletedAt === null ? stored.filter(item => item.deletedAt === null) : stored
    ))
    readBody.mockResolvedValue({ confirm: false, file: { version: 1, contacts: [valid, company] } })
    await expect(handler({} as never)).resolves.toMatchObject({ items: [{ duplicate: false }, { duplicate: true }] })
  })
  it('continua detectando duplicidades dentro do arquivo', async () => {
    readBody.mockResolvedValue({ confirm: false, file: { version: 1, contacts: [valid, { ...valid, name: 'Outro nome' }] } })
    await expect(handler({} as never)).resolves.toMatchObject({ items: [{ duplicate: false }, { duplicate: true }] })
  })
  it('grava apenas contatos válidos e registra o total ignorado', async () => {
    readBody.mockResolvedValue({ confirm: true, file: { version: 1, contacts: [legacy, valid] } })
    await expect(handler({} as never)).resolves.toEqual({ count: 1, skipped: 1 })
    expect(create).toHaveBeenCalledOnce()
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ nature: 'INDIVIDUAL', email: 'contato@example.com' }) }))
    expect(auditCreate).toHaveBeenCalledOnce()
  })
  it('bloqueia uma tentativa direta de importar somente contatos incompletos', async () => {
    readBody.mockResolvedValue({ confirm: true, file: { version: 1, contacts: [legacy] } })
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400 })
    expect(create).not.toHaveBeenCalled()
  })
  it('identifica nome, natureza e papéis ausentes sem rejeitar o arquivo inteiro', async () => {
    readBody.mockResolvedValue({ confirm: false, file: { version: 1, contacts: [{}] } })
    const result = await handler({} as never)
    expect(result).toMatchObject({ items: [{ pending: expect.arrayContaining(['Nome do contato é obrigatório.', 'Selecione a natureza do contato.', 'Selecione ao menos uma classificação.']) }] })
  })
  it('identifica campos obrigatórios, e-mails inválidos e responsável financeiro ausente', async () => {
    const incomplete = { ...valid, email: '', phone: '' }
    const invalidEmail = { ...valid, name: 'Inválido', email: 'não é email' }
    const noResponsible = { ...company, financialResponsible: null }
    readBody.mockResolvedValue({ confirm: false, file: { version: 1, contacts: [incomplete, invalidEmail, noResponsible] } })
    const result = await handler({} as never)
    expect(result).toMatchObject({ items: [
      { pending: expect.arrayContaining(['Informe o e-mail.', 'Informe o telefone.']) },
      { pending: expect.arrayContaining(['Informe um e-mail válido.']) },
      { pending: expect.arrayContaining(['Informe o nome do responsável financeiro.', 'Informe o e-mail do responsável financeiro.']) },
    ] })
  })
})
