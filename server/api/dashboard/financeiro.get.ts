import { requireDashboardView } from '~~/server/utils/auth'
import { generateFinancialDashboard, parseReportingFilters } from '~~/server/utils/reporting'

export default defineEventHandler(async (event) => {
  await requireDashboardView(event, 'financial')
  const filters = parseReportingFilters(event)

  return await generateFinancialDashboard(filters)
})
