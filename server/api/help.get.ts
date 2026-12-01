import { requireFinanceeUser } from '../utils/auth'
import { queryCollection, queryCollectionSearchSections } from '@nuxt/content/server'

export default defineEventHandler(async (event) => {
  await requireFinanceeUser(event)
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const [pages, sections] = await Promise.all([
    queryCollection(event, 'help').order('path', 'ASC').all(),
    queryCollectionSearchSections(event, 'help'),
  ])
  return { pages, sections }
})
