import { describe, expect, it } from 'vitest'
import { canViewDashboard, dashboardDestination } from '~/utils/dashboard-access'

describe('dashboard view access', () => {
  const auth = (financial: boolean, operational: boolean, allowed = true) => ({
    permissions: allowed ? ['dashboard.view'] : [],
    dashboardViews: { financial, operational },
  })

  it('requires both the general permission and the specific view', () => {
    expect(canViewDashboard(auth(true, false), 'financial')).toBe(true)
    expect(canViewDashboard(auth(true, false), 'operational')).toBe(false)
    expect(canViewDashboard(auth(true, true, false), 'financial')).toBe(false)
  })

  it('falls back to an allowed view or the configuration page', () => {
    expect(dashboardDestination(auth(false, true), 'financial')).toBe('/dashboard/operacional')
    expect(dashboardDestination(auth(true, false), 'operational')).toBe('/dashboard/financeiro')
    expect(dashboardDestination(auth(false, false), 'financial')).toBe('/configuracoes')
  })
})
