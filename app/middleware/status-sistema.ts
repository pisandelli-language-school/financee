import { AuthModule } from '~/api/auth'

export default defineNuxtRouteMiddleware(async () => {
  try {
    const current = await AuthModule.getCurrentUser({ force: true })
    if (!current.permissions.includes('status-sistema.view')) return navigateTo('/acesso-negado', { replace: true })
  } catch {
    return navigateTo('/acesso-negado', { replace: true })
  }
})
