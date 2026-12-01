// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { onMounted, ref } from 'vue'
import WelcomePage from '~/pages/boas-vindas.vue'

const { getCurrentUser, navigateTo, signOut } = vi.hoisted(() => ({
  getCurrentUser: vi.fn(), navigateTo: vi.fn(), signOut: vi.fn(),
}))
vi.mock('~/api/auth', () => ({ AuthModule: { getCurrentUser } }))

const stubs = {
  'dd-card': { template: '<div><slot /></div>' },
  'dd-stack': { template: '<div><slot /></div>' },
  'dd-alert': { template: '<div><slot /></div>' },
  'dd-button': { template: '<button @click="$emit(\'click\')"><slot /></button>' },
  icon: true,
}

describe('welcome page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('definePageMeta', () => {})
    vi.stubGlobal('ref', ref)
    vi.stubGlobal('onMounted', onMounted)
    vi.stubGlobal('navigateTo', navigateTo)
    vi.stubGlobal('useSupabaseUser', () => ref({ email: 'pessoa@example.com' }))
    vi.stubGlobal('useSupabaseClient', () => ({ auth: { signOut } }))
  })

  it('explains the wait and checks again after access is granted', async () => {
    getCurrentUser.mockRejectedValueOnce({ statusCode: 403, data: { data: { code: 'INTERNAL_ROLE_REQUIRED' } } }).mockResolvedValueOnce({})
    const wrapper = mount(WelcomePage, { global: { stubs } })
    await flushPromises()
    expect(wrapper.text()).toContain('Seu login foi realizado com sucesso')
    expect(wrapper.text()).toContain('pessoa@example.com')
    await wrapper.find('button').trigger('click')
    await flushPromises()
    expect(navigateTo).toHaveBeenCalledWith('/dashboard', { replace: true })
  })

  it('keeps other denied users out of the waiting room', async () => {
    getCurrentUser.mockRejectedValueOnce({ statusCode: 403, data: { code: 'USER_INACTIVE' } })
    mount(WelcomePage, { global: { stubs } })
    await flushPromises()
    expect(navigateTo).toHaveBeenCalledWith('/acesso-negado', { replace: true })
  })
  it('offers an exit from a no-role test session', async () => {
    getCurrentUser.mockRejectedValue({ statusCode: 403, data: { data: { code: 'INTERNAL_ROLE_REQUIRED', testSession: true } } })
    const wrapper = mount(WelcomePage, { global: { stubs } })
    await flushPromises()
    expect(wrapper.text()).toContain('Você está simulando um usuário sem perfil')
    expect(wrapper.text()).toContain('Encerrar modo de teste')
    expect(wrapper.text()).not.toContain('Sair')
  })

})
