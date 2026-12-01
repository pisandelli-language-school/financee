import { describe, expect, it, vi } from 'vitest'

const requireFinanceeUser = vi.fn()
const queryCollection = vi.fn()
const queryCollectionSearchSections = vi.fn()

vi.mock('~~/server/utils/auth', () => ({ requireFinanceeUser }))
vi.mock('@nuxt/content/server', () => ({ queryCollection, queryCollectionSearchSections }))
vi.stubGlobal('defineEventHandler', <T>(handler: T) => handler)
vi.stubGlobal('getRequestURL', (event: { path: string }) => new URL(event.path, 'http://localhost'))
vi.stubGlobal('setResponseHeader', vi.fn())

describe('acesso à central de ajuda', () => {
  it('exige autenticação antes de consultar artigos ou busca', async () => {
    const handler = (await import('~~/server/api/help.get')).default
    requireFinanceeUser.mockReset().mockRejectedValueOnce(new Error('Não autorizado'))
    queryCollection.mockClear()
    queryCollectionSearchSections.mockClear()

    await expect(handler({} as never)).rejects.toThrow('Não autorizado')
    expect(queryCollection).not.toHaveBeenCalled()
    expect(queryCollectionSearchSections).not.toHaveBeenCalled()
  })

  it('retorna artigos e seções após autorizar o usuário', async () => {
    const handler = (await import('~~/server/api/help.get')).default
    const event = {} as never
    const pages = [{ path: '/help', title: 'Início' }]
    const sections = [{ id: '/help', title: 'Início', titles: [], content: 'Ajuda' }]
    const all = vi.fn().mockResolvedValue(pages)
    const order = vi.fn().mockReturnValue({ all })
    requireFinanceeUser.mockReset().mockResolvedValueOnce({})
    queryCollection.mockReset().mockReturnValue({ order })
    queryCollectionSearchSections.mockReset().mockResolvedValue(sections)

    await expect(handler(event)).resolves.toEqual({ pages, sections })
    expect(requireFinanceeUser).toHaveBeenCalledWith(event)
    expect(queryCollection).toHaveBeenCalledWith(event, 'help')
    expect(queryCollectionSearchSections).toHaveBeenCalledWith(event, 'help')
  })

  it.each(['/help', '/help/contratos', '/__nuxt_content/help/query', '/__nuxt_content/help/sql_dump.txt'])(
    'protege %s',
    async (path) => {
      const handler = (await import('~~/server/middleware/help-auth')).default
      requireFinanceeUser.mockReset().mockRejectedValueOnce(new Error('Não autorizado'))
      await expect(handler({ path } as never)).rejects.toThrow('Não autorizado')
    },
  )
})
