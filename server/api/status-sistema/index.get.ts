import { requirePermission } from '~~/server/utils/auth'
import { listJobs } from '~~/server/utils/jobs'
import { prisma } from '~~/server/utils/prisma'

export default defineEventHandler(async (event) => {
  await requirePermission(event, 'status-sistema.view')
  setResponseHeader(event, 'Cache-Control', 'no-store')

  const checkedAt = new Date()
  const since = new Date(checkedAt.getTime() - 24 * 60 * 60 * 1000)
  const started = Date.now()
  await prisma.$queryRaw`SELECT 1`
  const databaseMs = Date.now() - started
  const [jobs, integrationFailures, lastIntegration, recentFailures] = await Promise.all([
    listJobs(),
    prisma.integrationLog.count({ where: { status: 'FAILED', createdAt: { gte: since } } }),
    prisma.integrationLog.findFirst({ orderBy: { createdAt: 'desc' }, select: { createdAt: true } }),
    prisma.integrationLog.findMany({ where: { status: 'FAILED', createdAt: { gte: since } }, orderBy: { createdAt: 'desc' }, take: 5, select: { createdAt: true } }),
  ])

  return {
    checkedAt: checkedAt.toISOString(),
    databaseMs,
    jobs: jobs.map(job => ({
      title: job.title,
      isEnabled: job.isEnabled,
      mode: job.mode,
      scheduleLabel: job.scheduleLabel,
      lastExecution: job.lastExecution ? { status: job.lastExecution.status, startedAt: job.lastExecution.startedAt } : null,
    })),
    integrations: { failures24h: integrationFailures, lastActivity: lastIntegration?.createdAt ?? null, recentFailures: recentFailures.map(item => item.createdAt) },
  }
})
