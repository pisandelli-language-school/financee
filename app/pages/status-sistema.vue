<script setup lang="ts">
import type { CurrentAuthPayload } from '~/types/auth'

definePageMeta({ middleware: 'status-sistema' })
const currentAuth = useState<CurrentAuthPayload | null>('auth:current-user', () => null)
const { data, status, error, refresh } = await useFetch('/api/status-sistema', { key: 'system-status', server: false })
const loading = computed(() => status.value === 'pending')
const jobAlerts = computed(() => data.value?.jobs.filter(job => job.isEnabled && (
  job.lastExecution?.status === 'FAILED' || job.lastExecution?.status === 'PARTIAL'
  || (job.mode !== 'MANUAL' && job.scheduleLabel === 'Diariamente' && (!job.lastExecution || new Date(data.value!.checkedAt).getTime() - new Date(job.lastExecution.startedAt).getTime() > 48 * 60 * 60 * 1000))
)) ?? [])
const summary = computed(() => !data.value || error.value ? 'Sem informação' : jobAlerts.value.length || data.value.integrations.failures24h ? 'Atenção' : 'Sem falhas identificadas')
function formatDate(value: string | Date | null | undefined) {
  return value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : 'Sem informação'
}
function jobStatus(job: NonNullable<typeof data.value>['jobs'][number]) {
  if (!job.isEnabled) return 'Desativado'
  if (!job.lastExecution) return 'Sem execução registrada'
  const labels: Record<string, string> = { SUCCESS: 'Sucesso', FAILED: 'Falha', PARTIAL: 'Parcial', RUNNING: 'Em execução', PENDING: 'Pendente' }
  return labels[job.lastExecution.status] ?? 'Sem informação'
}
</script>

<template lang="pug">
dd-stack
  backoffice-page-header(:breadcrumb="{ routes: [{ label: 'Status do sistema' }] }" title="Status do sistema" description="Panorama operacional a partir das informações disponíveis no Financee.")
  dd-cluster(between)
    dd-stack(compact nogap)
      strong {{ summary }}
      span Última consulta: {{ formatDate(data?.checkedAt) }}
    dd-button(outline :disabled="loading" @click="refresh()") Atualizar
  dd-alert(v-if="error" danger :closable="false" title="Não foi possível consultar o status") Tente novamente. A indisponibilidade da aplicação ou do banco pode impedir esta consulta.
  dd-center(v-if="loading && !data")
    dd-loading(label="Consultando status...")
  template(v-if="data && !error")
    dd-grid
      dd-card
        dd-stack(compact)
          strong Banco de dados
          dd-badge(success) Respondendo
          span Consulta simples: {{ data.databaseMs }} ms
      dd-card
        dd-stack(compact)
          strong Jobs
          dd-badge(:warning="jobAlerts.length > 0" :success="jobAlerts.length === 0") {{ jobAlerts.length }} com atenção
          span Execuções diárias sem registro há mais de 48 horas são sinalizadas.
          nuxt-link(v-if="currentAuth?.permissions.includes('jobs.view')" to="/configuracoes/jobs") Abrir jobs
      dd-card
        dd-stack(compact)
          strong Integrações
          dd-badge(:warning="data.integrations.failures24h > 0" :neutral="data.integrations.failures24h === 0") {{ data.integrations.failures24h }} falha(s) nas últimas 24 horas
          span Última atividade registrada: {{ formatDate(data.integrations.lastActivity) }}
          nuxt-link(v-if="currentAuth?.permissions.includes('integracoes.manage')" to="/configuracoes/integracoes") Abrir integrações
      dd-card
        dd-stack(compact)
          strong Autenticação, e-mail e backups
          dd-badge(neutral) Sem informação
          span Ainda não há verificação independente disponível para estes serviços.
    dd-card
      dd-stack(compact)
        h2 Jobs e última execução
        p O agendamento externo não é verificado diretamente. Jobs desativados não entram nos alertas.
        div(v-for="job in data.jobs" :key="job.title")
          strong {{ job.title }}
          span  — {{ jobStatus(job) }} · {{ formatDate(job.lastExecution?.startedAt) }}
          dd-badge(v-if="jobAlerts.includes(job)" warning) Atenção
        p(v-if="!data.jobs.length") Nenhum job cadastrado.
    dd-card
      dd-stack(compact)
        h2 Ocorrências recentes de integração
        p(v-if="!data.integrations.recentFailures.length") Nenhuma falha registrada nas últimas 24 horas. Isso não confirma a disponibilidade das integrações.
        div(v-for="(date, index) in data.integrations.recentFailures" :key="index") Falha registrada em {{ formatDate(date) }}
</template>
