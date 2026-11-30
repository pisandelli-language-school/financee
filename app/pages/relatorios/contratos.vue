<script setup lang="ts">
import type { AppTableColumn, ContactRecord } from '~/types/backoffice'
import { ContactModule } from '~/api/backoffice'
import { contractStatusOptions } from '~/types/contracts'
import type { ContractStatus } from '~/types/contracts'
import { getContractStatusBadgeAttrs } from '~/utils/contract-status'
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
const { getErrorMessage } = useBackofficeApiFeedback()
const currentAuth = useState('auth:current-user', () => null as null | { permissions: string[] })
const canViewContacts = computed(() => currentAuth.value?.permissions?.includes('contatos.view') ?? false)
const contactOpen = ref(false)
const contactLoading = ref(false)
const contactError = ref('')
const selectedContact = ref<ContactRecord | null>(null)
let contactRequest = 0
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
    { label: 'Contratos' },
  ],
}

const columns: AppTableColumn[] = [
  { key: 'title', title: 'Contrato', width: '260px', sortable: true },
  { key: 'clientName', title: 'Cliente', width: '180px', sortable: true },
  { key: 'status', title: 'Status', width: '140px', align: 'center', sortable: true },
  { key: 'startDate', title: 'Início', width: '130px', sortable: true },
  { key: 'expectedEndDate', title: 'Término', width: '130px', sortable: true },
  { key: 'finalAmount', title: 'Valor final', width: '140px', sortable: true },
  { key: 'entriesCount', title: 'Lançamentos', width: '120px', align: 'center', sortable: true },
]

const statusLabelMap = new Map(contractStatusOptions.map(option => [option.value, option.label]))
const isPersisting = ref(false)
const requestError = ref('')
const requestErrorVisible = ref(true)

reportsStore.setView('contratos')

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
const items = computed(() => reportsStore.contracts?.items ?? [])
const isEmpty = computed(() => !reportsStore.loading && !items.value.length)

await loadContracts()

watch(() => [reportsStore.filters.dateFrom, reportsStore.filters.dateTo] as const, async (current, previous) => {
  if (current[0] === previous?.[0] && current[1] === previous?.[1]) {
    return
  }

  await loadContracts()
  void persistPreferences()
})

const summaryCards = computed(() => {
  const totals = reportsStore.contracts?.totals ?? {
    total: 0,
    active: 0,
    renewed: 0,
    locked: 0,
    canceled: 0,
    closed: 0,
    proposals: 0,
    drafts: 0,
  }

  return [
    {
      key: 'total',
      label: 'Contratos no período',
      value: String(totals.total),
      description: 'Contratos que cruzam o intervalo selecionado.',
      tone: 'info',
    },
    {
      key: 'active',
      label: 'Ativos e renovados',
      value: String(totals.active + totals.renewed),
      description: 'Base corrente apta para operação ou continuidade.',
      tone: 'success',
    },
    {
      key: 'attention',
      label: 'Demandam atenção',
      value: String(totals.locked + totals.canceled + totals.closed),
      description: 'Trancados, cancelados ou encerrados no recorte.',
      tone: totals.locked + totals.canceled + totals.closed > 0 ? 'warning' : 'info',
    },
  ] as const
})

async function loadContracts() {
  requestError.value = ''
  requestErrorVisible.value = true

  try {
    await reportsStore.fetchContracts({
      dateFrom: selectedRange.value.start,
      dateTo: selectedRange.value.end,
    })
  } catch (error) {
    requestError.value = error instanceof Error ? error.message : 'Não foi possível carregar o relatório de contratos.'
  }
}

async function persistPreferences() {
  if (!import.meta.client || !preferencesStore.hydrated || isPersisting.value) {
    return
  }

  isPersisting.value = true

  try {
    await preferencesStore.updatePreferences({
      lastReportView: 'contratos',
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

function formatDate(value: string | null) {
  if (!value) {
    return 'Em aberto'
  }

  return finDate.format(new Date(`${value}T00:00:00.000Z`))
}

function getStatusLabel(status: ContractStatus) {
  return statusLabelMap.get(status) ?? status
}

async function openContact(id: string) {
  const request = ++contactRequest
  contactOpen.value = true
  contactLoading.value = true
  contactError.value = ''
  selectedContact.value = null

  try {
    const contact = await ContactModule.get!(id)
    if (request === contactRequest) selectedContact.value = contact
  } catch (error) {
    if (request === contactRequest) contactError.value = getErrorMessage(error, 'Não foi possível carregar os dados do cliente.')
  } finally {
    if (request === contactRequest) contactLoading.value = false
  }
}
</script>

<template lang="pug">
dd-stack
  backoffice-page-header(
    :breadcrumb="breadcrumb"
    title="Relatório de contratos"
    description="Acompanhe a base contratual ativa no período, renovações e estados que exigem atenção."
  )

  reporting-export-actions(report="contratos" :date-from="selectedRange.start" :date-to="selectedRange.end" :disabled="reportsStore.loading || Boolean(requestError)")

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

      dd-grid(:class="fin.summaryGrid")
        button(
          v-for="card in summaryCards"
          :key="card.key"
          type="button"
          :class="[fin.summaryCard, { [fin.summarySuccess]: card.tone === 'success', [fin.summaryWarning]: card.tone === 'warning', [fin.summaryInfo]: card.tone === 'info' }]"
        )
          dd-stack(compact nogap)
            span(:class="fin.summaryLabel") {{ card.label }}
            strong(:class="fin.amount") {{ card.value }}
            span(:class="fin.summaryDescription") {{ card.description }}

      dd-alert(v-if="requestError" v-model="requestErrorVisible" danger title="Contratos") {{ requestError }}

      dd-table(
        v-if="!isEmpty"
        data-contract-report-table
        :columns="columns"
        :data="items"
        :loading="reportsStore.loading"
      )
        template(#cell-title="{ row }")
          dd-stack(compact nogap)
            strong {{ row.title }}
            span(v-if="row.renewalOfTitle" :class="fin.supportText") Renovação de {{ row.renewalOfTitle }}

        template(#cell-clientName="{ row }")
          button(v-if="canViewContacts" type="button" :class="fin.clientLink" @click="openContact(row.clientId)") {{ row.clientName }}
          span(v-else) {{ row.clientName }}

        template(#cell-status="{ row }")
          dd-badge(v-bind="getContractStatusBadgeAttrs(row.status)") {{ getStatusLabel(row.status) }}

        template(#cell-startDate="{ row }")
          span {{ formatDate(row.startDate) }}

        template(#cell-expectedEndDate="{ row }")
          span {{ formatDate(row.expectedEndDate) }}

        template(#cell-finalAmount="{ row }")
          strong {{ formatCurrency(row.finalAmount) }}

        template(#cell-entriesCount="{ row }")
          dd-badge(info) {{ row.entriesCount }}

      backoffice-empty-state(
        v-else
        icon="lucide:file-signature"
        title="Nenhum dado encontrado"
        message="Não há contratos que cruzem o período selecionado."
      )

  backoffice-contact-details-modal(
    :open="contactOpen"
    :contact="selectedContact"
    :loading="contactLoading"
    :error-message="contactError"
    @update:open="contactOpen = $event"
  )
</template>

<style module="fin">
.clientLink {
  background: none;
  border: 0;
  color: v('color.primary');
  cursor: pointer;
  font: inherit;
  padding: 0;
  text-align: start;
  text-decoration: underline;
}

/* Daredash issue #69: sortable headers do not respect column alignment. */
:global([data-contract-report-table] th:nth-child(3) > button) {
  justify-content: center;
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

.summaryDescription,
.supportText {
  color: v('color.text.muted');
  font-size: v('font-size.sm');
}

.amount {
  font-size: v('font-size.lg');
  line-height: v('line-height.tight');
}
</style>
