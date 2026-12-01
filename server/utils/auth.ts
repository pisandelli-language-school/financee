import { NO_ROLE_TEST_PROFILE_ID } from '~~/server/utils/test-session'
import { serverSupabaseUser } from '#supabase/server'
import type { Permission, Role, RolePermission, User as PrismaUser } from '@prisma/client'
import type { H3Event } from 'h3'
import type { CurrentAuthPayload, WorkspaceRole } from '~~/app/types/auth'
import { evaluateWorkspaceAccess, resolveWorkspaceIdentity } from '~~/server/utils/auth-workspace'
import { getGoogleWorkspaceUser } from '~~/server/utils/google'
import { prisma } from '~~/server/utils/prisma'
import { ensureRbacSeeded } from '~~/server/utils/rbac'
import { createHash } from 'node:crypto'

interface AuthenticatedSessionUser {
  id: string
  email: string
}

type UserUpdateData = Parameters<typeof prisma.user.update>[0]['data']

type UserWithPermissions = PrismaUser & {
  internalRole: (Role & {
    permissions: Array<RolePermission & {
      permission: Permission
    }>
  }) | null
  preferences: {
    sidebarCollapsed: boolean
    dashboardDefaultView: 'FINANCIAL' | 'OPERATIONAL'
    lastReportPeriod: string | null
    lastReportView: string | null
    lastReportRegime: 'CASH' | 'COMPETENCE' | null
  } | null
}

const authInclude = {
  internalRole: {
    include: {
      permissions: {
        include: {
          permission: true,
        },
      },
    },
  },
  preferences: {
    select: {
      sidebarCollapsed: true,
      dashboardDefaultView: true,
      lastReportPeriod: true,
      lastReportView: true,
      lastReportRegime: true,
    },
  },
} satisfies Parameters<typeof prisma.user.findUnique>[0]['include']

const globalForAuth = globalThis as typeof globalThis & {
  __financeeUserSyncPromises?: Map<string, Promise<UserWithPermissions>>
}

function getUserSyncPromises() {
  if (!globalForAuth.__financeeUserSyncPromises) {
    globalForAuth.__financeeUserSyncPromises = new Map<string, Promise<UserWithPermissions>>()
  }

  return globalForAuth.__financeeUserSyncPromises
}

export function hasPermission(permissions: string[], permissionKey: string) {
  return permissions.includes(permissionKey)
}

function accessDenied(message: string, code: string): never {
  throw createError({
    statusCode: 403,
    message,
    data: { code },
  })
}

function extractPermissions(user: UserWithPermissions) {
  return user.internalRole?.permissions.map(entry => entry.permission.key) ?? []
}

function toCurrentAuthPayload(user: UserWithPermissions): CurrentAuthPayload {
  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      googleWorkspaceRole: (user.googleWorkspaceRole as WorkspaceRole | null) ?? 'STAFF',
      isWorkspaceAdmin: user.isWorkspaceAdmin,
      internalRoleId: user.internalRoleId,
      internalRoleName: user.internalRole?.name ?? null,
      isActive: user.isActive,
      preferences: {
        sidebarCollapsed: user.preferences?.sidebarCollapsed ?? false,
        dashboardDefaultView: user.preferences?.dashboardDefaultView ?? 'FINANCIAL',
        lastReportPeriod: user.preferences?.lastReportPeriod ?? null,
        lastReportView: user.preferences?.lastReportView ?? null,
        lastReportRegime: user.preferences?.lastReportRegime ?? null,
      },
    },
    permissions: extractPermissions(user),
    dashboardViews: {
      financial: user.internalRole?.dashboardFinancialEnabled ?? false,
      operational: user.internalRole?.dashboardOperationalEnabled ?? false,
    },
  }
}

async function upsertFinanceeUser(sessionUser: AuthenticatedSessionUser) {
  await ensureRbacSeeded()

  const googleUser = await getGoogleWorkspaceUser(sessionUser.email)
  const identity = resolveWorkspaceIdentity(googleUser)
  const access = evaluateWorkspaceAccess(identity)

  if (!access.allowed) {
    if (access.reason === 'TEACHER_BLOCKED') {
      accessDenied('Professores não possuem acesso ao Financee.', access.reason)
    }

    accessDenied(
      'Usuário autenticado sem papel reconhecido para acesso ao Financee.',
      access.reason,
    )
  }

  const rootUserEmail = process.env.ROOT_USER_EMAIL?.trim().toLowerCase()
  const shouldBootstrapAdmin =
    Boolean(rootUserEmail)
    && identity.email.toLowerCase() === rootUserEmail
    && identity.isWorkspaceAdmin

  const adminRole = shouldBootstrapAdmin
    ? await prisma.role.findUnique({
        where: { name: 'Admin' },
        select: { id: true },
      })
    : null

  return await synchronizeFinanceeUser(identity.email, async () => {
    const existing = await prisma.user.findUnique({
      where: { email: identity.email },
      include: authInclude,
    })

    if (!existing) {
      return await prisma.user.create({
        data: {
          email: identity.email,
          name: identity.name,
          avatarUrl: identity.avatarUrl,
          googleWorkspaceRole: identity.googleWorkspaceRole,
          isWorkspaceAdmin: identity.isWorkspaceAdmin,
          isActive: true,
          ...(adminRole ? { internalRoleId: adminRole.id } : {}),
        },
        include: authInclude,
      })
    }

    const updateData = buildUserSyncUpdateData(existing, {
      name: identity.name,
      avatarUrl: identity.avatarUrl,
      googleWorkspaceRole: identity.googleWorkspaceRole,
      isWorkspaceAdmin: identity.isWorkspaceAdmin,
      adminRoleId: adminRole?.id ?? null,
      shouldBootstrapAdmin,
    })

    if (!Object.keys(updateData).length) {
      return existing
    }

    return await prisma.user.update({
      where: { id: existing.id },
      data: updateData,
      include: authInclude,
    })
  })
}

export async function requireSupabaseUser(event: H3Event) {
  const user = await serverSupabaseUser(event)

  if (!user || !('email' in user) || !user.email) {
    throw createError({
      statusCode: 401,
      message: 'Não autorizado.',
    })
  }

  return {
    id: user.id,
    email: user.email,
  } satisfies AuthenticatedSessionUser
}

export async function resolveAuthenticatedFinanceeUser(event: H3Event) {
  const sessionUser = await requireSupabaseUser(event)

  let user: UserWithPermissions

  try {
    user = await upsertFinanceeUser(sessionUser)
  } catch (error) {
    if (isErrorWithStatusCode(error)) {
      throw error
    }

    throw createError({
      statusCode: 403,
      message: 'Não foi possível validar o usuário no Google Workspace.',
      data: {
        code: 'DIRECTORY_LOOKUP_FAILED',
      },
      cause: error,
    })
  }

  if (user.deletedAt || !user.isActive) {
    accessDenied('O usuário está inativo no Financee.', 'USER_INACTIVE')
  }

  if (!user.internalRoleId || !user.internalRole) {
    accessDenied('Usuário autenticado sem papel interno atribuído.', 'INTERNAL_ROLE_REQUIRED')
  }

  return {
    sessionUser,
    user,
    current: toCurrentAuthPayload(user),
  }
}

export async function requireFinanceeUser(event: H3Event) {
  const token = getCookie(event, 'financee-test-session')
  let resolved: Awaited<ReturnType<typeof resolveAuthenticatedFinanceeUser>>
  try {
    resolved = token ? await resolveTestSessionActor(event) : await resolveAuthenticatedFinanceeUser(event)
  } catch (error) {
    if (token && isErrorWithStatusCode(error) && error.statusCode === 403) {
      accessDenied('A sessão de teste não está mais disponível. Encerre o modo de teste.', 'TEST_SESSION_INVALID')
    }
    throw error
  }
  if (!token) return resolved

  const session = await prisma.testSession.findUnique({
    where: { tokenHash: createHash('sha256').update(token).digest('hex') },
  })
  if (!session || session.actorId !== resolved.user.id || session.endedAt || session.expiresAt <= new Date() || resolved.user.internalRole?.name !== 'Admin') {
    accessDenied('A sessão de teste é inválida ou expirou. Encerre o modo de teste.', 'TEST_SESSION_INVALID')
  }
  if (session.profileId === NO_ROLE_TEST_PROFILE_ID) {
    throw createError({ statusCode: 403, message: 'Usuário autenticado sem papel interno atribuído.', data: { code: 'INTERNAL_ROLE_REQUIRED', testSession: true } })
  }
  const profile = await prisma.testProfile.findUnique({
    where: { id: session.profileId },
    include: { role: { include: { permissions: { include: { permission: true } } } } },
  })
  if (!profile || !profile.isActive) {
    accessDenied('O perfil de teste está inativo. Encerre o modo de teste.', 'TEST_SESSION_INVALID')
  }
  const user: UserWithPermissions = {
    ...resolved.user,
    id: profile.id,
    name: profile.name,
    email: '',
    avatarUrl: null,
    googleWorkspaceRole: 'STAFF',
    isWorkspaceAdmin: false,
    internalRoleId: profile.roleId,
    internalRole: profile.role,
    preferences: null,
  }
  return { ...resolved, user, current: { ...toCurrentAuthPayload(user), testSession: { profileName: profile.name } } }
}

async function resolveTestSessionActor(event: H3Event) {
  const sessionUser = await requireSupabaseUser(event)
  let identity: ReturnType<typeof resolveWorkspaceIdentity>
  try {
    identity = resolveWorkspaceIdentity(await getGoogleWorkspaceUser(sessionUser.email))
  } catch (error) {
    throw createError({ statusCode: 403, message: 'Não foi possível validar o usuário no Google Workspace.', cause: error })
  }
  if (!evaluateWorkspaceAccess(identity).allowed) accessDenied('Acesso ao Workspace negado.', 'WORKSPACE_ACCESS_DENIED')
  const user = await prisma.user.findUnique({ where: { email: identity.email }, include: authInclude })
  if (!user || user.deletedAt || !user.isActive || !user.internalRole) {
    accessDenied('O administrador não está ativo.', 'USER_INACTIVE')
  }
  return { sessionUser, user, current: toCurrentAuthPayload(user) }
}

export async function requirePermission(event: H3Event, permissionKey: string) {
  const resolved = await requireFinanceeUser(event)

  if (!hasPermission(resolved.current.permissions, permissionKey)) {
    accessDenied(
      'O usuário autenticado não possui permissão suficiente para esta operação.',
      'MISSING_PERMISSION',
    )
  }

  return resolved
}

export async function requireDashboardView(event: H3Event, view: 'financial' | 'operational') {
  const resolved = await requirePermission(event, 'dashboard.view')
  if (!resolved.current.dashboardViews[view]) {
    accessDenied('O usuário não possui acesso a esta visão do dashboard.', 'MISSING_DASHBOARD_VIEW')
  }
  return resolved
}

function isErrorWithStatusCode(error: unknown): error is { statusCode: number } {
  return Boolean(
    error
    && typeof error === 'object'
    && 'statusCode' in error
    && typeof error.statusCode === 'number',
  )
}

function buildUserSyncUpdateData(
  existing: UserWithPermissions,
  input: {
    name: string
    avatarUrl: string | null
    googleWorkspaceRole: string
    isWorkspaceAdmin: boolean
    adminRoleId: string | null
    shouldBootstrapAdmin: boolean
  },
) {
  const updateData: UserUpdateData = {}

  if (existing.name !== input.name) {
    updateData.name = input.name
  }

  if ((existing.avatarUrl ?? null) !== input.avatarUrl) {
    updateData.avatarUrl = input.avatarUrl
  }

  if ((existing.googleWorkspaceRole ?? 'STAFF') !== input.googleWorkspaceRole) {
    updateData.googleWorkspaceRole = input.googleWorkspaceRole
  }

  if (existing.isWorkspaceAdmin !== input.isWorkspaceAdmin) {
    updateData.isWorkspaceAdmin = input.isWorkspaceAdmin
  }

  if (
    input.shouldBootstrapAdmin
    && input.adminRoleId
    && !existing.internalRoleId
  ) {
    updateData.internalRoleId = input.adminRoleId
  }

  return updateData
}

async function synchronizeFinanceeUser(email: string, task: () => Promise<UserWithPermissions>) {
  const syncPromises = getUserSyncPromises()
  const normalizedEmail = email.toLowerCase()
  const pending = syncPromises.get(normalizedEmail)

  if (pending) {
    return await pending
  }

  const promise = task().finally(() => {
    syncPromises.delete(normalizedEmail)
  })

  syncPromises.set(normalizedEmail, promise)
  return await promise
}
