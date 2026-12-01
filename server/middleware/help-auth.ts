import { requireFinanceeUser } from '../utils/auth'

export default defineEventHandler(async (event) => {
  const path = getRequestURL(event).pathname
  if (path === '/help' || path.startsWith('/help/') || path.startsWith('/__nuxt_content/help/')) {
    setResponseHeader(event, 'Cache-Control', 'private, no-store')
    await requireFinanceeUser(event)
  }
})
