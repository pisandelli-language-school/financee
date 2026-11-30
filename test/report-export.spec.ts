import { describe, expect, it } from 'vitest'
import { prepareReportExport, reportCsv } from '../app/utils/report-export'

describe('report export', () => {
  it('preserves cash flow period, regime, amounts and totals', () => {
    const table = prepareReportExport('fluxo-caixa', {
      dateFrom: '2026-01-01', dateTo: '2026-01-31', regime: 'COMPETENCE',
      buckets: [{ periodKey: '2026-01', label: 'Janeiro', realizedIncome: 100, realizedExpense: 20, realizedNet: 80, projectedIncome: 30, projectedExpense: 10, projectedNet: 20 }],
      totals: { realizedIncome: 100, realizedExpense: 20, realizedNet: 80, projectedIncome: 30, projectedExpense: 10, projectedNet: 20 },
    })
    expect(table.metadata).toEqual(['Período: 01/01/2026 a 31/01/2026', 'Regime: Competência'])
    expect(table.rows[0]).toEqual(['Janeiro', 100, 20, 80, 30, 10, 20])
    expect(table.totals[0]).toEqual(['Total', 100, 20, 80, 30, 10, 20])
  })

  it('escapes CSV content and protects spreadsheet formulas', () => {
    const csv = reportCsv({ title: 'Relatório', metadata: [], columns: ['Nome', 'Valor'], rows: [[' =1+1', -12], ['A; "B"', 3.5]], totals: [], moneyColumns: [1] })
    expect(csv).toContain('"\' =1+1";"-12"')
    expect(csv).toContain('"A; ""B""";"3,5"')
    expect(csv.startsWith('\uFEFF')).toBe(true)
  })

  it('includes DRE totals and category grouping even without entries', () => {
    const table = prepareReportExport('dre', { regime: 'CASH', dateFrom: '2026-01-01', dateTo: '2026-01-31', groups: [], totals: { income: 0, expense: 0, net: 0 } })
    expect(table.rows).toEqual([])
    expect(table.totals).toEqual([['Receitas', '', 0], ['Despesas', '', 0], ['Resultado', '', 0]])
  })

  it('keeps DRE group subtotals alongside categories', () => {
    const table = prepareReportExport('dre', { regime: 'CASH', dateFrom: '2026-01-01', dateTo: '2026-01-31', groups: [{ key: 'OPERATING_REVENUE', label: 'Receita operacional', amount: 75, categories: [{ categoryId: '1', categoryName: 'Cursos', amount: 75 }] }], totals: { income: 75, expense: 0, net: 75 } })
    expect(table.rows).toEqual([['Receita operacional', 'Subtotal do grupo', 75], ['Receita operacional', 'Cursos', 75]])
  })

  it('includes reference date and operational totals for delinquency', () => {
    const table = prepareReportExport('inadimplencia', { dateFrom: '2026-01-01', dateTo: '2026-01-31', referenceDate: '2026-02-01', items: [{ id: '1', description: 'Mensalidade', amount: 50, contactName: 'José', accountName: 'Banco', accountInstitutionName: null, accountInstitutionLogoKey: null, effectiveDueDate: '2026-01-10', scheduledDueDate: '2026-01-09', overdueDays: 22, temperature: 'HIGH' }], totals: { count: 1, amount: 50, low: 0, medium: 0, high: 1 } })
    expect(table.metadata).toContain('Data de referência: 01/02/2026')
    expect(table.rows[0]).toEqual(['Mensalidade', 'José', 'Banco', '10/01/2026', 22, 'Alta', 50])
    expect(table.totals[0]).toEqual(['Total de títulos', 1, '', '', '', '', 50])
  })

  it('translates contract status and preserves counts', () => {
    const table = prepareReportExport('contratos', { dateFrom: '2026-01-01', dateTo: '2026-12-31', items: [{ id: '1', title: 'Inglês', clientName: 'Ana', status: 'ACTIVE', startDate: '2026-01-02', expectedEndDate: null, finalAmount: 500, entriesCount: 2, renewedByCount: 0, renewalOfTitle: null }], totals: { total: 1, active: 1, renewed: 0, locked: 0, canceled: 0, closed: 0, proposals: 0, drafts: 0 } })
    expect(table.rows[0]).toEqual(['Inglês', 'Ana', 'Ativo', '02/01/2026', '—', 500, 2, 0, '—'])
    expect(table.totals[1]).toEqual(['Ativos', 1])
  })
})
