const cronPaths = new Set([
  '/api/jobs/check-cashflow',
  '/api/jobs/check-contracts',
  '/api/jobs/check-contracts-without-entries',
  '/api/jobs/check-overdue-entries',
  '/api/jobs/expire-notifications',
  '/api/jobs/extend-recurrence-window',
  '/api/jobs/purge-integration-payloads',
])

export default defineEventHandler((event) => {
  if (!getCookie(event, 'financee-test-session')) return
  const path = getRequestURL(event).pathname.replace(/\/$/, '')
  if (!path.startsWith('/api/')) return
  if (path === '/api/auth/test-session/end' && event.method === 'POST') return
  if (event.method !== 'GET' && event.method !== 'HEAD' || cronPaths.has(path) || path.startsWith('/api/integrations/v1/')) {
    throw createError({ statusCode: 403, message: 'Esta ação está bloqueada no modo de teste.' })
  }
})
