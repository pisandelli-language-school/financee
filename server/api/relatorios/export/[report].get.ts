import { requirePermission } from '~~/server/utils/auth'
import { generateCashFlow, generateContractsReport, generateDelinquencyReport, generateDre, parseDateRangeFilters, parseDelinquencyFilters, parseReportingFilters } from '~~/server/utils/reporting'

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'relatorios.view')
  await requirePermission(event, 'relatorios.export')

  switch (getRouterParam(event, 'report')) {
    case 'fluxo-caixa': return await generateCashFlow(parseReportingFilters(event))
    case 'dre': return await generateDre(parseReportingFilters(event))
    case 'inadimplencia': return await generateDelinquencyReport(parseDelinquencyFilters(event))
    case 'contratos': return await generateContractsReport(parseDateRangeFilters(event))
    default: throw createError({ statusCode: 404, message: 'Relatório não encontrado.' })
  }
})
