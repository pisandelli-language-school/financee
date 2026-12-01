import type { CurrentAuthPayload } from '~/types/auth'

export function canViewDashboard(auth: Pick<CurrentAuthPayload, 'permissions' | 'dashboardViews'> | null, view: 'financial' | 'operational') {
  return Boolean(auth?.permissions.includes('dashboard.view') && auth.dashboardViews[view])
}

export function dashboardDestination(auth: Pick<CurrentAuthPayload, 'permissions' | 'dashboardViews'>, requested: 'financial' | 'operational') {
  if (canViewDashboard(auth, requested)) return `/dashboard/${requested === 'financial' ? 'financeiro' : 'operacional'}`
  const other = requested === 'financial' ? 'operational' : 'financial'
  if (canViewDashboard(auth, other)) return `/dashboard/${other === 'financial' ? 'financeiro' : 'operacional'}`
  return '/configuracoes'
}
