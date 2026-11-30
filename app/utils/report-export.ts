import type { CashFlowReport, ContractsReport, DelinquencyReport, DreReport, ReportsView } from '~/types/reporting'
import { contractStatusOptions } from '~/types/contracts'

export type ExportValue = string | number
export interface ExportTable {
  title: string
  metadata: string[]
  columns: string[]
  rows: ExportValue[][]
  totals: ExportValue[][]
  moneyColumns: number[]
}

const date = (value: string | null) => value ? value.slice(0, 10).split('-').reverse().join('/') : '—'
const regime = (value: string) => value === 'CASH' ? 'Caixa' : 'Competência'

export function prepareReportExport(view: ReportsView, data: CashFlowReport | DreReport | DelinquencyReport | ContractsReport): ExportTable {
  const metadata = [`Período: ${date(data.dateFrom)} a ${date(data.dateTo)}`]
  if ('regime' in data) metadata.push(`Regime: ${regime(data.regime)}`)
  if ('referenceDate' in data) metadata.push(`Data de referência: ${date(data.referenceDate)}`)

  if (view === 'fluxo-caixa') {
    const report = data as CashFlowReport
    const values = (item: CashFlowReport['totals']) => [item.realizedIncome, item.realizedExpense, item.realizedNet, item.projectedIncome, item.projectedExpense, item.projectedNet]
    return { title: 'Fluxo de caixa', metadata, columns: ['Período', 'Entradas realizadas', 'Saídas realizadas', 'Saldo realizado', 'Entradas previstas', 'Saídas previstas', 'Saldo previsto'], rows: report.buckets.map(item => [item.label, ...values(item)]), totals: [['Total', ...values(report.totals)]], moneyColumns: [1, 2, 3, 4, 5, 6] }
  }
  if (view === 'dre') {
    const report = data as DreReport
    return { title: 'DRE', metadata, columns: ['Grupo', 'Categoria', 'Valor'], rows: report.groups.flatMap(group => [[group.label, 'Subtotal do grupo', group.amount], ...group.categories.map(category => [group.label, category.categoryName, category.amount])]), totals: [['Receitas', '', report.totals.income], ['Despesas', '', report.totals.expense], ['Resultado', '', report.totals.net]], moneyColumns: [2] }
  }
  if (view === 'inadimplencia') {
    const report = data as DelinquencyReport
    const labels = { LOW: 'Baixa', MEDIUM: 'Média', HIGH: 'Alta' }
    return { title: 'Inadimplência', metadata, columns: ['Descrição', 'Contato', 'Conta', 'Vencimento efetivo', 'Dias em atraso', 'Temperatura', 'Valor'], rows: report.items.map(item => [item.description, item.contactName ?? '—', item.accountName, date(item.effectiveDueDate), item.overdueDays, labels[item.temperature], item.amount]), totals: [['Total de títulos', report.totals.count, '', '', '', '', report.totals.amount], ['Temperatura baixa', report.totals.low], ['Temperatura média', report.totals.medium], ['Temperatura alta', report.totals.high]], moneyColumns: [6] }
  }
  const report = data as ContractsReport
  const labels = new Map(contractStatusOptions.map(item => [item.value, item.label]))
  return { title: 'Relatório de contratos', metadata, columns: ['Contrato', 'Cliente', 'Status', 'Início', 'Término previsto', 'Valor', 'Lançamentos', 'Renovações', 'Contrato anterior'], rows: report.items.map(item => [item.title, item.clientName, labels.get(item.status) ?? item.status, date(item.startDate), date(item.expectedEndDate), item.finalAmount, item.entriesCount, item.renewedByCount, item.renewalOfTitle ?? '—']), totals: [['Total de contratos', report.totals.total], ['Ativos', report.totals.active], ['Renovados', report.totals.renewed], ['Trancados', report.totals.locked], ['Cancelados', report.totals.canceled], ['Encerrados', report.totals.closed], ['Propostas', report.totals.proposals], ['Rascunhos', report.totals.drafts]], moneyColumns: [5] }
}

export function csvCell(value: ExportValue): string {
  const raw = typeof value === 'number' ? String(value).replace('.', ',') : value
  // CSV readers may interpret formulas even after leading control characters.
  // eslint-disable-next-line no-control-regex
  const safe = typeof value === 'string' && /^[\s\u0000-\u001f]*[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return `"${safe.replaceAll('"', '""')}"`
}

export function reportCsv(table: ExportTable): string {
  return '\uFEFF' + [[table.title], ...table.metadata.map(value => [value]), [], table.columns, ...table.rows, [], ...table.totals].map(row => row.map(csvCell).join(';')).join('\r\n')
}
