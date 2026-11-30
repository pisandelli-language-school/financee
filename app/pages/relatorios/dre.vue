<script setup lang="ts">
import { useReportsStore } from '~~/stores/useReportsStore'
import { useUserPreferencesStore } from '~~/stores/useUserPreferencesStore'
import {
  formatDateRangeLabel,
  getMonthDateRange,
  parseMonthKey,
  shiftMonth,
  startOfMonth,
  toMonthKey,
} from '~/utils/report-period'
import type { DateRangeValue } from '~/utils/report-period'

const reportsStore = useReportsStore()
const preferencesStore = useUserPreferencesStore()
const { showToast } = useToaster()
const finCurrency = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const breadcrumb = {
  routes: [
    { label: 'Relatórios', to: '/relatorios' },
    { label: 'DRE' },
  ],
}

const regimeOptions = [
  { label: 'Regime caixa', value: 'CASH' },
  { label: 'Regime competência', value: 'COMPETENCE' },
]
const periodOptions = [
  { label: 'Mensal', value: 'month' },
  { label: 'Anual', value: 'year' },
]

const isPersisting = ref(false)
const requestError = ref('')
const requestErrorVisible = ref(true)
const classificationAlertVisible = ref(true)
const dreRangeStorageKey = 'financee:dre:date-range'

reportsStore.setView('dre')

if (!reportsStore.filters.period) {
  reportsStore.setFilters({
    period: toMonthKey(startOfMonth(new Date())),
  })
}

function getVisibleMonth() {
  return parseMonthKey(reportsStore.filters.period) ?? startOfMonth(new Date())
}

const selectedRange = computed(() => ({
  start: reportsStore.filters.dateFrom || getMonthDateRange(getVisibleMonth()).start,
  end: reportsStore.filters.dateTo || getMonthDateRange(getVisibleMonth()).end,
}))
const periodMode = ref<'month' | 'year'>(
  selectedRange.value.start.endsWith('-01-01')
    && selectedRange.value.end === `${selectedRange.value.start.slice(0, 4)}-12-31`
    ? 'year'
    : 'month',
)
const periodLabel = computed(() => formatDateRangeLabel(selectedRange.value))
const groups = computed(() => reportsStore.dre?.groups ?? [])
const isEmpty = computed(() => !reportsStore.loading && !groups.value.length)

await loadDre()

onMounted(() => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(dreRangeStorageKey) || 'null')
    if (saved && isValidStoredRange(saved)) {
      applyDateRange(saved)
    }
  } catch {
    // Storage may be unavailable or contain an invalid value.
  }
})

watch(() => [reportsStore.filters.dateFrom, reportsStore.filters.dateTo, reportsStore.filters.regime] as const, async (current, previous) => {
  if (current[0] === previous?.[0] && current[1] === previous?.[1] && current[2] === previous?.[2]) {
    return
  }

  try {
    sessionStorage.setItem(dreRangeStorageKey, JSON.stringify(selectedRange.value))
  } catch {
    // Reporting remains usable when browser storage is unavailable.
  }
  await loadDre()
  void persistPreferences()
})

const summaryCards = computed(() => {
  const totals = reportsStore.dre?.totals ?? {
    income: 0,
    expense: 0,
    net: 0,
  }

  return [
    {
      key: 'income',
      label: 'Receitas',
      value: totals.income,
      description: 'Entradas classificadas no período selecionado.',
      tone: 'success',
    },
    {
      key: 'expense',
      label: 'Despesas',
      value: totals.expense,
      description: 'Saídas classificadas no período selecionado.',
      tone: 'danger',
    },
    {
      key: 'net',
      label: 'Resultado',
      value: totals.net,
      description: 'Receitas menos despesas conforme o regime atual.',
      tone: totals.net >= 0 ? 'info' : 'warning',
    },
  ] as const
})

async function loadDre() {
  requestError.value = ''
  requestErrorVisible.value = true

  try {
    await reportsStore.fetchDre({
      dateFrom: selectedRange.value.start,
      dateTo: selectedRange.value.end,
    })
  } catch (error) {
    requestError.value = error instanceof Error ? error.message : 'Não foi possível carregar o DRE.'
  }
}

async function persistPreferences() {
  if (!import.meta.client || !preferencesStore.hydrated || isPersisting.value) {
    return
  }

  isPersisting.value = true

  try {
    await preferencesStore.updatePreferences({
      lastReportView: 'dre',
      lastReportPeriod: reportsStore.filters.period,
      lastReportRegime: reportsStore.filters.regime,
    })
  } catch {
    showToast('Não foi possível salvar suas preferências de relatório.', {
      title: 'Relatórios',
      type: 'error',
    })
  } finally {
    isPersisting.value = false
  }
}

function setRegime(value: unknown) {
  reportsStore.setFilters({
    regime: String(value) as 'CASH' | 'COMPETENCE',
  })
}

function movePeriod(amount: number) {
  const month = getVisibleMonth()
  if (periodMode.value === 'year') {
    setYearRange(month.getUTCFullYear() + amount)
    return
  }
  setMonthRange(shiftMonth(month, amount))
}

function setPeriodMode(value: unknown) {
  if (value !== 'month' && value !== 'year') return
  periodMode.value = value
  if (value === 'year') {
    setYearRange(getVisibleMonth().getUTCFullYear())
  } else {
    setMonthRange(getVisibleMonth())
  }
}

function setYearRange(year: number) {
  const yearKey = String(year).padStart(4, '0')
  reportsStore.setFilters({ period: `${yearKey}-01`, dateFrom: `${yearKey}-01-01`, dateTo: `${yearKey}-12-31` })
}

function setMonthRange(month: Date) {
  const range = getMonthDateRange(month)
  reportsStore.setFilters({ period: toMonthKey(month), dateFrom: range.start, dateTo: range.end })
}

function applyDateRange(range: DateRangeValue) {
  periodMode.value = range.start.endsWith('-01-01') && range.end === `${range.start.slice(0, 4)}-12-31` ? 'year' : 'month'
  reportsStore.setFilters({ period: range.start.slice(0, 7), dateFrom: range.start, dateTo: range.end })
}

function isValidStoredRange(value: unknown): value is DateRangeValue {
  if (!value || typeof value !== 'object' || !('start' in value) || !('end' in value)) return false
  const { start, end } = value
  const validDate = (date: unknown): date is string => {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
    const parsed = new Date(`${date}T00:00:00.000Z`)
    return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === date
  }
  return validDate(start) && validDate(end) && start <= end
}

function resetDateRange() {
  const now = new Date()
  if (periodMode.value === 'year') {
    setYearRange(now.getUTCFullYear())
  } else {
    setMonthRange(startOfMonth(now))
  }
}

function formatCurrency(value: number) {
  return finCurrency.format(value)
}
</script>

<template lang="pug">
dd-stack
  backoffice-page-header(
    :breadcrumb="breadcrumb"
    title="DRE"
    description="Acompanhe receitas, despesas e resultado gerencial por grupo e categoria."
  )

  reporting-export-actions(report="dre" :date-from="selectedRange.start" :date-to="selectedRange.end" :regime="reportsStore.filters.regime" :disabled="reportsStore.loading || Boolean(requestError)")

  dd-card
    dd-stack
      reporting-date-range-toolbar(
        :label="periodLabel"
        :model-value="selectedRange"
        @previous="movePeriod(-1)"
        @next="movePeriod(1)"
        @confirm="applyDateRange"
        @reset="resetDateRange"
      )
        template(#end)
          dd-cluster(end narrow)
            dd-select(
              id="dre-period-mode"
              small
              :model-value="periodMode"
              :options="periodOptions"
              aria-label="Visão do período"
              placeholder="Selecione a visão"
              no-message
              @update:model-value="setPeriodMode"
            )
            dd-select(
              id="dre-regime"
              small
              :model-value="reportsStore.filters.regime"
              :options="regimeOptions"
              aria-label="Regime"
              placeholder="Selecione o regime"
              no-message
              @update:model-value="setRegime"
            )

      dd-grid(:class="fin.summaryGrid")
        button(
          v-for="card in summaryCards"
          :key="card.key"
          type="button"
          :class="[fin.summaryCard, { [fin.summarySuccess]: card.tone === 'success', [fin.summaryDanger]: card.tone === 'danger', [fin.summaryWarning]: card.tone === 'warning', [fin.summaryInfo]: card.tone === 'info' }]"
        )
          dd-stack(compact nogap)
            span(:class="fin.summaryLabel") {{ card.label }}
            strong(
              :class="[fin.amount, { [fin.amountPositive]: card.key === 'income' || (card.key === 'net' && card.value > 0), [fin.amountNegative]: card.key === 'expense' || (card.key === 'net' && card.value < 0) }]"
            ) {{ formatCurrency(card.value) }}
            span(:class="fin.summaryDescription") {{ card.description }}

      dd-alert(v-model="classificationAlertVisible" info title="Classificação residual visível")
        | Tudo o que estiver sem grupo DRE, ou sem categoria, aparece em "Não classificado". Transferências ficam fora do DRE por não comporem resultado.

      dd-alert(
        v-if="requestError"
        v-model="requestErrorVisible"
        danger
        title="DRE"
      ) {{ requestError }}

      backoffice-empty-state(
        v-if="isEmpty"
        icon="lucide:chart-no-axes-column"
        title="Nenhum dado encontrado"
        message="Ainda não há lançamentos suficientes neste período para montar o DRE."
      )

      dd-accordion-group(v-else :class="fin.accordionGroup")
        dd-accordion(
          v-for="group in groups"
          :key="group.key"
          :class="fin.accordionItem"
          :title="`${group.label} · ${formatCurrency(group.amount)}`"
        )
          dd-stack(compact)
            dd-cluster(
              v-for="category in group.categories"
              :key="category.categoryId ?? category.categoryName"
              between
              :class="fin.categoryRow"
            )
              span(:class="fin.categoryName") {{ category.categoryName }}
              strong(
                :class="[fin.categoryAmount, { [fin.amountPositive]: category.amount > 0, [fin.amountNegative]: category.amount < 0 }]"
              ) {{ formatCurrency(category.amount) }}
</template>

<style module="fin">
/* Workaround for Daredash issue #68: the group omits the border width. */
.accordionGroup {
  border-width: v('accordion.border-width');
}

.accordionGroup > .accordionItem:not(:last-child) {
  border-block-end-width: v('accordion.border-width');
}

.summaryGrid {
  --dd-grid-column-min-width: 16rem;
  --dd-grid-gap: v('space.md');
}

.summaryCard {
  --dd-card-border-color: v('color.border.default');
  background: v('color.bg.surface');
  border: v('border-width.sm') solid var(--dd-card-border-color);
  border-radius: v('border-radius.lg');
  padding: v('space.md');
  text-align: start;
}

.summarySuccess {
  --dd-card-border-color: v('color.border.default');
}

.summaryDanger {
  --dd-card-border-color: v('color.border.default');
}

.summaryWarning {
  --dd-card-border-color: v('color.border.default');
}

.summaryInfo {
  --dd-card-border-color: v('color.border.default');
}

.summaryLabel {
  color: v('color.text.muted');
  font-size: v('font-size.sm');
}

.summaryDescription {
  color: v('color.text.muted');
  font-size: v('font-size.sm');
}

.amount {
  font-size: v('font-size.lg');
  line-height: v('line-height.tight');
}

.amountPositive {
  color: v('color.success.700');
}

.amountNegative {
  color: v('color.danger.700');
}

.categoryRow {
  border-bottom: v('border-width.sm') solid v('color.border.default');
  gap: v('space.md');
  padding-block: v('space.xs');
}

.categoryRow:last-child {
  border-bottom: 0;
}

.categoryName {
  color: v('color.text.default');
}

.categoryAmount {
  font-size: v('font-size.sm');
}
</style>
