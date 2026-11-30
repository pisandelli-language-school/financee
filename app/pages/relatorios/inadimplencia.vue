<script setup lang="ts">
import type { AppTableColumn } from '~/types/backoffice'
import { useReportsStore } from '~~/stores/useReportsStore'
import { useUserPreferencesStore } from '~~/stores/useUserPreferencesStore'
import {
  endOfMonth,
  formatDateRangeLabel,
  formatMonthLabel,
  getMonthDateRange,
  parseMonthKey,
  shiftMonth,
  startOfMonth,
  toDateInput,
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
const finDate = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
})

const breadcrumb = {
  routes: [
    { label: 'Relatórios', to: '/relatorios' },
    { label: 'Inadimplência' },
  ],
}

const columns: AppTableColumn[] = [
  { key: 'description', title: 'Lançamento', width: '260px', sortable: true },
  { key: 'contactName', title: 'Contato', width: '180px', sortable: true },
  { key: 'accountName', title: 'Conta', width: '5rem', align: 'center', sortable: true },
  { key: 'effectiveDueDate', title: 'Vencimento efetivo', width: '160px', sortable: true },
  { key: 'overdueDays', title: 'Atraso', width: '100px', align: 'center', sortable: true },
  { key: 'temperature', title: 'Temperatura', width: '140px', align: 'center', sortable: true },
  { key: 'amount', title: 'Valor', width: '140px', sortable: true },
]

const isPersisting = ref(false)
const requestError = ref('')
const informationVisible = ref(true)
const requestErrorVisible = ref(true)

reportsStore.setView('inadimplencia')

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
const periodLabel = computed(() => formatDateRangeLabel(selectedRange.value))
const referenceDate = computed(() => {
  const today = new Date()
  const end = new Date(`${selectedRange.value.end}T00:00:00.000Z`)
  return today < end ? today : end
})
const referenceDateLabel = computed(() => formatDate(toDateInput(referenceDate.value)))
const items = computed(() => reportsStore.delinquency?.items ?? [])
const isEmpty = computed(() => !reportsStore.loading && !items.value.length)

await loadDelinquency()

watch(() => [reportsStore.filters.dateFrom, reportsStore.filters.dateTo] as const, async (current, previous) => {
  if (current[0] === previous?.[0] && current[1] === previous?.[1]) {
    return
  }

  await loadDelinquency()
  void persistPreferences()
})

const summaryCards = computed(() => {
  const totals = reportsStore.delinquency?.totals ?? {
    count: 0,
    amount: 0,
    low: 0,
    medium: 0,
    high: 0,
  }

  return [
    {
      key: 'count',
      label: 'Títulos em atraso',
      value: String(totals.count),
      description: 'Quantidade de lançamentos vencidos e ainda em aberto.',
      tone: totals.count > 0 ? 'warning' : 'info',
    },
    {
      key: 'amount',
      label: 'Exposição total',
      value: formatCurrency(totals.amount),
      description: 'Soma financeira em aberto pela referência atual.',
      tone: totals.amount > 0 ? 'danger' : 'info',
    },
    {
      key: 'high',
      label: 'Temperatura alta',
      value: String(totals.high),
      description: 'Casos com atraso acima de 30 dias.',
      tone: totals.high > 0 ? 'danger' : 'success',
    },
  ] as const
})

async function loadDelinquency() {
  requestError.value = ''
  requestErrorVisible.value = true

  try {
    await reportsStore.fetchDelinquency({
      dateFrom: selectedRange.value.start,
      dateTo: selectedRange.value.end,
      referenceDate: toDateInput(referenceDate.value),
    })
  } catch (error) {
    requestError.value = error instanceof Error ? error.message : 'Não foi possível carregar a inadimplência.'
  }
}

async function persistPreferences() {
  if (!import.meta.client || !preferencesStore.hydrated || isPersisting.value) {
    return
  }

  isPersisting.value = true

  try {
    await preferencesStore.updatePreferences({
      lastReportView: 'inadimplencia',
      lastReportPeriod: reportsStore.filters.period,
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

function goToPreviousMonth() {
  setMonthRange(shiftMonth(getVisibleMonth(), -1))
}

function goToNextMonth() {
  setMonthRange(shiftMonth(getVisibleMonth(), 1))
}

function setMonthRange(month: Date) {
  const range = getMonthDateRange(month)
  reportsStore.setFilters({ period: toMonthKey(month), dateFrom: range.start, dateTo: range.end })
}

function applyDateRange(range: DateRangeValue) {
  reportsStore.setFilters({ period: range.start.slice(0, 7), dateFrom: range.start, dateTo: range.end })
}

function resetDateRange() {
  setMonthRange(startOfMonth(new Date()))
}

function formatCurrency(value: number) {
  return finCurrency.format(value)
}

function formatDate(value: string) {
  return finDate.format(new Date(`${value}T00:00:00.000Z`))
}
</script>

<template lang="pug">
dd-stack
  backoffice-page-header(
    :breadcrumb="breadcrumb"
    title="Inadimplência"
    description="Priorize cobranças pela data efetiva de vencimento, valor exposto e gravidade do atraso."
  )

  reporting-export-actions(report="inadimplencia" :date-from="selectedRange.start" :date-to="selectedRange.end" :reference-date="toDateInput(referenceDate)" :disabled="reportsStore.loading || Boolean(requestError)")

  dd-card
    dd-stack
      reporting-date-range-toolbar(
        :label="periodLabel"
        :model-value="selectedRange"
        @previous="goToPreviousMonth"
        @next="goToNextMonth"
        @confirm="applyDateRange"
        @reset="resetDateRange"
      )
        template(#end)
          span(:class="fin.referenceInfo") Referência: {{ referenceDateLabel }}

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
              :class="[fin.amount, { [fin.amountPositive]: card.tone === 'success', [fin.amountNegative]: card.tone === 'danger' }]"
            ) {{ card.value }}
            span(:class="fin.summaryDescription") {{ card.description }}

      dd-alert(v-model="informationVisible" info title="Atraso calculado por vencimento efetivo")
        | O número de dias em atraso considera a data já ajustada por domingos e dias não úteis cadastrados.

      dd-alert(
        v-if="requestError"
        v-model="requestErrorVisible"
        danger
        title="Inadimplência"
      ) {{ requestError }}

      dd-table(
        v-if="!isEmpty"
        data-delinquency-report-table
        :columns="columns"
        :data="items"
        :loading="reportsStore.loading"
      )
        template(#cell-description="{ row }")
          dd-stack(compact nogap)
            strong {{ row.description }}
            span(v-if="row.scheduledDueDate !== row.effectiveDueDate" :class="fin.supportText")
              | Previsto originalmente para {{ formatDate(row.scheduledDueDate) }}

        template(#cell-contactName="{ row }")
          span {{ row.contactName || 'Sem contato' }}

        template(#cell-accountName="{ row }")
          account-avatar(:name="row.accountName" :institution-name="row.accountInstitutionName" :institution-logo-key="row.accountInstitutionLogoKey")

        template(#cell-effectiveDueDate="{ row }")
          span {{ formatDate(row.effectiveDueDate) }}

        template(#cell-overdueDays="{ row }")
          span(:class="fin.overdueDays") {{ row.overdueDays }} dia(s)

        template(#cell-temperature="{ row }")
          dd-badge(
            :danger="row.temperature === 'HIGH'"
            :warning="row.temperature === 'MEDIUM'"
            :info="row.temperature === 'LOW'"
          ) {{ row.temperature === 'HIGH' ? 'Alta' : row.temperature === 'MEDIUM' ? 'Média' : 'Baixa' }}

        template(#cell-amount="{ row }")
          strong(:class="fin.amountNegative") {{ formatCurrency(row.amount) }}

      backoffice-empty-state(
        v-else
        icon="lucide:badge-alert"
        title="Nenhum dado encontrado"
        message="Não há lançamentos em atraso para o período selecionado."
      )
</template>

<style module="fin">
/* Daredash issue #69: sortable headers do not respect column alignment. */
:global([data-delinquency-report-table] th:nth-child(3) > button),
:global([data-delinquency-report-table] th:nth-child(6) > button) {
  justify-content: center;
}

.referenceInfo {
  color: v('color.text.muted');
  font-size: v('font-size.sm');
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

.supportText {
  color: v('color.text.muted');
  font-size: v('font-size.sm');
}

.overdueDays {
  color: v('color.text.default');
  font-size: v('font-size.sm');
}
</style>
