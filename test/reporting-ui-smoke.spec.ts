// @vitest-environment happy-dom

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, onMounted, reactive, ref, Suspense, watch } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import FluxoCaixaPage from '~/pages/relatorios/fluxo-caixa.vue'
import DrePage from '~/pages/relatorios/dre.vue'

const showToast = vi.fn()
const updatePreferences = vi.fn().mockResolvedValue(undefined)
const fetchCashFlow = vi.fn()
const fetchDre = vi.fn()

function createReportsStore() {
  return reactive({
    currentView: 'fluxo-caixa',
    filters: {
      period: '2026-07',
      regime: 'COMPETENCE',
      search: '',
    },
    cashFlow: {
      totals: {
        realizedIncome: 1000,
        realizedExpense: 300,
        realizedNet: 700,
        projectedIncome: 500,
        projectedExpense: 100,
        projectedNet: 400,
      },
      buckets: [
        {
          label: 'Julho 2026',
          realizedIncome: 1000,
          realizedExpense: 300,
          realizedNet: 700,
          projectedIncome: 500,
          projectedExpense: 100,
          projectedNet: 400,
        },
      ],
    },
    dre: {
      totals: {
        income: 5000,
        expense: 1200,
        net: 3800,
      },
      groups: [
        {
          key: 'operacional',
          label: 'Operacional',
          amount: 3800,
          categories: [
            {
              categoryId: 'cat-1',
              categoryName: 'Mensalidades',
              amount: 3800,
            },
          ],
        },
      ],
    },
    delinquency: null,
    contracts: null,
    loading: false,
    error: null,
    setView(nextView: 'fluxo-caixa' | 'dre') {
      this.currentView = nextView
    },
    setFilters(nextFilters: Partial<{ period: string, regime: 'CASH' | 'COMPETENCE', search: string }>) {
      Object.assign(this.filters, nextFilters)
    },
    resetFilters() {},
    async fetchCashFlow(payload: { dateFrom: string, dateTo: string }) {
      fetchCashFlow(payload)
      return this.cashFlow
    },
    async fetchDre(payload: { dateFrom: string, dateTo: string }) {
      fetchDre(payload)
      return this.dre
    },
    async fetchDelinquency() {},
    async fetchContracts() {},
    hydratePreferences() {},
  })
}

function createPreferencesStore() {
  return reactive({
    hydrated: true,
    async updatePreferences(payload: unknown) {
      updatePreferences(payload)
    },
  })
}

let reportsStore = createReportsStore()
let preferencesStore = createPreferencesStore()

vi.mock('~~/stores/useReportsStore', () => ({
  useReportsStore: () => reportsStore,
}))

vi.mock('~~/stores/useUserPreferencesStore', () => ({
  useUserPreferencesStore: () => preferencesStore,
}))

const globalStubs = {
  'reporting-date-range-toolbar': {
    props: ['label'],
    emits: ['previous', 'next', 'confirm', 'reset'],
    template: '<div>{{ label }}<button class="previous" @click="$emit(\'previous\')">Anterior</button><button class="next" @click="$emit(\'next\')">Próximo</button><slot name="start" /><slot name="end" /></div>',
  },
  'reporting-export-actions': { props: ['dateFrom', 'dateTo', 'regime'], template: '<div />' },
  'backoffice-page-header': {
    props: ['title', 'description'],
    template: '<header><h1>{{ title }}</h1><p>{{ description }}</p><slot /></header>',
  },
  'backoffice-empty-state': {
    props: ['title', 'message'],
    template: '<div>{{ title }} {{ message }}</div>',
  },
  'dd-stack': { template: '<div><slot /></div>' },
  'dd-card': { template: '<section><slot /></section>' },
  'dd-cluster': { template: '<div><slot /></div>' },
  'dd-grid': { template: '<div><slot /></div>' },
  'dd-alert': {
    props: { modelValue: { default: true }, title: String },
    emits: ['update:modelValue'],
    template: '<div v-if="modelValue"><strong>{{ title }}</strong><slot /><button @click="$emit(\'update:modelValue\', false)">Fechar</button></div>',
  },
  'dd-badge': { template: '<span><slot /></span>' },
  'dd-accordion-group': { template: '<div><slot /></div>' },
  'dd-accordion': {
    props: ['title'],
    template: '<section><h3>{{ title }}</h3><slot /></section>',
  },
  'dd-select': {
    props: ['modelValue', 'options', 'placeholder'],
    emits: ['update:modelValue'],
    template: '<select :value="modelValue" @change="$emit(\'update:modelValue\', $event.target.value)"><option v-if="placeholder" value="">{{ placeholder }}</option><option v-for="item in options" :key="item.value" :value="item.value">{{ item.label }}</option></select>',
  },
  'dd-button': {
    props: ['to', 'primary', 'outline', 'icon', 'iconOnly', 'ariaLabel'],
    emits: ['click'],
    template: '<button :aria-label="ariaLabel" @click="$emit(\'click\', $event)"><slot /></button>',
  },
  'dd-table': {
    props: ['columns', 'data'],
    template: '<table><tbody><tr v-for="row in data" :key="row.label ?? row.key"><td>{{ row.label ?? row.key }}</td></tr></tbody></table>',
  },
}

async function mountPage(component: unknown) {
  const wrapper = mount(defineComponent({
    render() {
      return h(Suspense, null, {
        default: () => h(component as never),
      })
    },
  }), {
    global: { stubs: globalStubs },
  })

  await flushPromises()
  return wrapper
}

describe('report pages smoke', () => {
  beforeEach(() => {
    sessionStorage.clear()
    reportsStore = createReportsStore()
    preferencesStore = createPreferencesStore()
    fetchCashFlow.mockClear()
    fetchDre.mockClear()
    updatePreferences.mockClear()
    showToast.mockClear()
    vi.stubGlobal('ref', ref)
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('watch', watch)
    vi.stubGlobal('onMounted', onMounted)
    vi.stubGlobal('useToaster', () => ({ showToast }))
  })

  it('renders cash flow with persisted period/regime filters', async () => {
    const wrapper = await mountPage(FluxoCaixaPage)

    expect(wrapper.text()).toContain('Fluxo de caixa')
    expect(wrapper.text()).toContain('Julho de 2026')
    expect(fetchCashFlow).toHaveBeenCalledWith({
      dateFrom: '2026-07-01',
      dateTo: '2026-07-31',
    })
  })

  it('renders DRE with the stored month and grouped content', async () => {
    const wrapper = await mountPage(DrePage)

    expect(wrapper.text()).toContain('DRE')
    expect(wrapper.text()).toContain('Operacional')
    expect(fetchDre).toHaveBeenCalledWith({
      dateFrom: '2026-07-01',
      dateTo: '2026-07-31',
    })
  })

  it('navigates annual DRE periods and returns to monthly mode', async () => {
    const wrapper = await mountPage(DrePage)
    await wrapper.findAll('select')[0]!.setValue('year')
    await flushPromises()
    expect(fetchDre).toHaveBeenLastCalledWith({ dateFrom: '2026-01-01', dateTo: '2026-12-31' })
    expect(wrapper.findComponent(globalStubs['reporting-export-actions']).props()).toMatchObject({ dateFrom: '2026-01-01', dateTo: '2026-12-31', regime: 'COMPETENCE' })

    await wrapper.find('.previous').trigger('click')
    await flushPromises()
    expect(fetchDre).toHaveBeenLastCalledWith({ dateFrom: '2025-01-01', dateTo: '2025-12-31' })
    await wrapper.findAll('select')[1]!.setValue('CASH')
    await flushPromises()
    expect(reportsStore.filters.regime).toBe('CASH')
    expect(fetchDre).toHaveBeenLastCalledWith({ dateFrom: '2025-01-01', dateTo: '2025-12-31' })

    await wrapper.findAll('select')[0]!.setValue('month')
    await flushPromises()
    expect(fetchDre).toHaveBeenLastCalledWith({ dateFrom: '2025-01-01', dateTo: '2025-01-31' })
    await wrapper.find('.next').trigger('click')
    await flushPromises()
    expect(fetchDre).toHaveBeenLastCalledWith({ dateFrom: '2025-02-01', dateTo: '2025-02-28' })
  })

  it('dismisses the cash flow notice', async () => {
    const wrapper = await mountPage(FluxoCaixaPage)
    expect(wrapper.text()).toContain('Leitura do previsto firme')
    await wrapper.findAll('button').find(button => button.text() === 'Fechar')!.trigger('click')
    expect(wrapper.text()).not.toContain('Leitura do previsto firme')
  })

  it('dismisses the DRE classification notice', async () => {
    const wrapper = await mountPage(DrePage)
    expect(wrapper.text()).toContain('Classificação residual visível')
    await wrapper.findAll('button').find(button => button.text() === 'Fechar')!.trigger('click')
    expect(wrapper.text()).not.toContain('Classificação residual visível')
  })

  it('restores the selected annual range after a page reload', async () => {
    const first = await mountPage(DrePage)
    await first.findAll('select')[0]!.setValue('year')
    await first.find('.previous').trigger('click')
    await flushPromises()
    first.unmount()

    reportsStore = createReportsStore()
    fetchDre.mockClear()
    const reloaded = await mountPage(DrePage)
    expect((reloaded.findAll('select')[0]!.element as HTMLSelectElement).value).toBe('year')
    expect(fetchDre).toHaveBeenLastCalledWith({ dateFrom: '2025-01-01', dateTo: '2025-12-31' })
    expect(reloaded.text()).toContain('Operacional')
    expect(reloaded.findComponent(globalStubs['reporting-export-actions']).props()).toMatchObject({ dateFrom: '2025-01-01', dateTo: '2025-12-31' })
  })
})
