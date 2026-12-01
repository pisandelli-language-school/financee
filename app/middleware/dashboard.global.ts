import { AuthModule } from '~/api/auth'
import { dashboardDestination } from '~/utils/dashboard-access'
import type { CurrentAuthPayload } from '~/types/auth'

export default defineNuxtRouteMiddleware(async (to) => {
  const requested = to.path === '/dashboard/financeiro' ? 'financial' : to.path === '/dashboard/operacional' ? 'operational' : null
  if (!requested || !useSupabaseUser().value) return
  try {
    const current = await AuthModule.getCurrentUser({ force: true })
    useState<CurrentAuthPayload | null>('auth:current-user', () => null).value = current
    const destination = dashboardDestination(current, requested)
    if (destination !== to.path) return navigateTo(destination, { replace: true })
  } catch {
    // Avoid rendering cached dashboard data when access cannot be verified.
    return navigateTo('/configuracoes', { replace: true })
  }
})
