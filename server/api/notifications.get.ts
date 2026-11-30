import { requirePermission } from '~~/server/utils/auth'
import { archiveExpiredNotifications, listNotifications, parseNotificationsFilters } from '~~/server/utils/notifications'
import { syncNotificationAutomations } from '~~/server/utils/notifications-automation'

export default defineEventHandler(async (event) => {
  const { user, current } = await requirePermission(event, 'notificacoes.view')
  const filters = parseNotificationsFilters(getQuery(event))

  if (!current?.testSession) {
    await archiveExpiredNotifications()
    await syncNotificationAutomations()
  }

  return await listNotifications(user.id, filters)
})
