// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref, watch } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import ContactImportModal from '~/components/backoffice/ContactImportModal.vue'

const request = vi.fn()
const stubs = {
  'dd-modal': { props: ['open', 'title'], template: '<div v-if="open"><h2>{{ title }}</h2><slot /><footer><slot name="footer" /></footer></div>' },
  'dd-stack': { template: '<div><slot /></div>' },
  'dd-cluster': { template: '<div><slot /></div>' },
  'dd-card': { template: '<div><slot /></div>' },
  'dd-button': { inheritAttrs: false, template: '<button v-bind="$attrs"><slot /></button>' },
  'dd-alert': { props: ['title'], template: '<div role="alert"><strong>{{ title }}</strong><slot /></div>' },
  'dd-badge': { template: '<span><slot /></span>' },
  'dd-loading': { template: '<div><slot /></div>' },
  'icon': { template: '<span />' },
}

function mountModal() {
  return mount(ContactImportModal, { props: { open: true }, global: { stubs } })
}

async function loadFile(wrapper: ReturnType<typeof mountModal>) {
  const input = wrapper.get('input[type="file"]')
  Object.defineProperty(input.element, 'files', { configurable: true, value: [{ name: 'contatos.json', size: 30, text: async () => '{"version":1,"contacts":[]}' }] })
  await input.trigger('change')
  await flushPromises()
}

describe('prévia da importação de contatos', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('ref', ref)
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('watch', watch)
    vi.stubGlobal('$fetch', request)
    vi.stubGlobal('useBackofficeApiFeedback', () => ({ getErrorMessage: () => 'Arquivo inválido.' }))
  })

  it('destaca as pendências e informa quantos contatos serão importados', async () => {
    request.mockResolvedValue({ items: [
      { index: 1, name: 'Contato válido', pending: [], duplicate: false },
      { index: 2, name: 'Contato incompleto', pending: ['Informe o e-mail.'], duplicate: false },
    ] })
    const wrapper = mountModal()
    await loadFile(wrapper)
    expect(wrapper.text()).toContain('contatos.json')
    expect(wrapper.text()).toContain('Somente 1 contato sem pendências será importado')
    expect(wrapper.text()).toContain('Contato incompleto')
    expect(wrapper.text()).toContain('Informe o e-mail.')
    expect(wrapper.text()).not.toContain('Contato válido')
    expect(wrapper.findAll('button').find(button => button.text() === 'Importar contatos')?.attributes('disabled')).toBeUndefined()
  })

  it('bloqueia a importação quando todos têm pendências ou há duplicidade', async () => {
    request.mockResolvedValueOnce({ items: [{ index: 1, name: 'Pendente', pending: ['Informe o e-mail.'], duplicate: false }] })
    const wrapper = mountModal()
    await loadFile(wrapper)
    expect(wrapper.text()).toContain('Nenhum contato pronto para importar')
    expect(wrapper.findAll('button').find(button => button.text() === 'Importar contatos')?.attributes('disabled')).toBeDefined()
    request.mockResolvedValueOnce({ items: [{ index: 1, name: 'Duplicado', pending: [], duplicate: true }] })
    await loadFile(wrapper)
    expect(wrapper.text()).toContain('Possíveis contatos duplicados')
    expect(wrapper.findAll('button').find(button => button.text() === 'Importar contatos')?.attributes('disabled')).toBeDefined()
  })
})
