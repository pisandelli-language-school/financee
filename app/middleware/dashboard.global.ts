import { AuthModule } from '~/api/auth'
import { dashboardDestination } from '~/utils/dashboard-access'
import { authFailureDestination, getAuthErrorCode, getAuthErrorStatus } from '~/utils/auth-errors'
import type { CurrentAuthPayload } from '~/types/auth'

export default defineNuxtRouteMiddleware(async (to) => {
  const requested = to.path === '/dashboard/financeiro' ? 'financial' : to.path === '/dashboard/operacional' ? 'operational' : null
  if (!requested || !useSupabaseUser().value) return
  try {
    const current = await AuthModule.getCurrentUser({ force: true })
    useState<CurrentAuthPayload | null>('auth:current-user', () => null).value = current
    const destination = dashboardDestination(current, requested)
    if (destination !== to.path) return navigateTo(destination, { replace: true })
  } catch (error) {
    if (getAuthErrorStatus(error) === 403 && getAuthErrorCode(error) === 'INTERNAL_ROLE_REQUIRED') {
      return navigateTo(authFailureDestination(error), { replace: true })
    }
    // Avoid rendering cached dashboard data when access cannot be verified.
    return navigateTo('/configuracoes', { replace: true })
  }
})
