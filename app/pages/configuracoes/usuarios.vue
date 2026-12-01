<script setup lang="ts">
import { AuthRolesModule } from '~/api/auth'
import type { AppTableColumn } from '~/types/backoffice'
import type { AuthUserRecord, CurrentAuthPayload, UserAccessFormValues } from '~/types/auth'
import { useAuthUsersStore } from '~~/stores/useAuthUsersStore'

const { getBreadcrumb, getSectionMeta } = useBackofficeSections()
const usersStore = useAuthUsersStore()
const { getErrorMessage } = useBackofficeApiFeedback()
const { showToast } = useToaster()
const currentAuth = useState<CurrentAuthPayload | null>('auth:current-user', () => null)
const isAdmin = computed(() => currentAuth.value?.user.internalRoleName === 'Admin' && !currentAuth.value?.testSession)
interface TestProfile { id: string, name: string, roleId: string, isActive: boolean, role: { name: string } }
const testProfiles = ref<TestProfile[]>([])
const testModalOpen = ref(false)
const testSaving = ref(false)
const testError = ref('')
const testForm = ref({ id: '', name: '', roleId: '', isActive: true })
const testColumns: AppTableColumn[] = [
  { key: 'name', title: 'Perfil de teste' },
  { key: 'role', title: 'Papel interno' },
  { key: 'status', title: 'Status' },
  { key: 'actions', title: 'Ações', align: 'right' },
]

const meta = getSectionMeta('usuarios')
const requestError = ref('')
const modalOpen = ref(false)
const modalLoading = ref(false)
const editingUser = ref<AuthUserRecord | null>(null)
const form = ref<UserAccessFormValues>({
  internalRoleId: '',
  isActive: true,
})
const roleOptions = ref<Array<{ label: string; value: string }>>([])
const workspaceRoleLabelMap = new Map([
  ['ADMIN', 'Admin'],
  ['MANAGER', 'Gestor'],
  ['TEACHER', 'Professor'],
  ['STAFF', 'Staff'],
])

const columns: AppTableColumn[] = [
  { key: 'name', title: 'Usuário', sortable: true },
  { key: 'email', title: 'E-mail', sortable: true },
  { key: 'googleWorkspaceRole', title: 'Workspace', sortable: true },
  { key: 'internalRoleName', title: 'Papel interno', sortable: true },
  { key: 'isActive', title: 'Status', sortable: true },
  { key: 'actions', title: 'Ações', width: '64px', align: 'right' },
]

watch(() => [
  usersStore.filters.search,
  usersStore.filters.page,
  usersStore.filters.pageSize,
] as const, async () => {
  await usersStore.fetch()
}, { immediate: true })

onMounted(() => {
  void fetchRoleOptions()
})

watch(isAdmin, async (allowed) => {
  if (allowed && import.meta.client) await loadTestProfiles()
  else testProfiles.value = []
}, { immediate: true })

async function loadTestProfiles() {
  try { testProfiles.value = await $fetch<TestProfile[]>('/api/auth/test-profiles') }
  catch (error) { testError.value = getErrorMessage(error, 'Não foi possível carregar os perfis de teste.') }
}

function editTestProfile(profile?: TestProfile) {
  testForm.value = profile
    ? { id: profile.id, name: profile.name, roleId: profile.roleId, isActive: profile.isActive }
    : { id: '', name: '', roleId: '', isActive: true }
  testError.value = ''
  testModalOpen.value = true
}

async function saveTestProfile() {
  testSaving.value = true
  testError.value = ''
  try {
    const { id, ...body } = testForm.value
    if (id) await $fetch(`/api/auth/test-profiles/${id}`, { method: 'PATCH', body })
    else await $fetch('/api/auth/test-profiles', { method: 'POST', body })
    testModalOpen.value = false
    await loadTestProfiles()
  } catch (error) { testError.value = getErrorMessage(error, 'Não foi possível salvar o perfil de teste.') }
  finally { testSaving.value = false }
}

async function startTest(profile?: TestProfile) {
  testError.value = ''
  try {
    await $fetch('/api/auth/test-session/start', { method: 'POST', body: profile ? { profileId: profile.id } : { withoutRole: true } })
    localStorage.setItem('financee:test-mode', crypto.randomUUID())
    window.location.assign(profile ? '/dashboard' : '/boas-vindas')
  } catch (error) { testError.value = getErrorMessage(error, 'Não foi possível iniciar o teste.') }
}

const handleSearch = useDebounceFn((value: string) => {
  usersStore.setFilters({
    search: value,
    page: 1,
  })
}, 300)

async function fetchRoleOptions() {
  if (roleOptions.value.length) {
    return
  }

  const response = await AuthRolesModule.list({
    search: '',
    page: 1,
    pageSize: 200,
  })

  roleOptions.value = response.items.map(role => ({
    label: role.name,
    value: role.id,
  }))
}

async function openEditModal(user: AuthUserRecord) {
  editingUser.value = user
  form.value = {
    internalRoleId: user.internalRoleId ?? '',
    isActive: user.isActive,
  }
  requestError.value = ''
  modalOpen.value = true
  modalLoading.value = true

  try {
    await fetchRoleOptions()
  } finally {
    modalLoading.value = false
  }
}

async function handleSave() {
  if (!editingUser.value) {
    return
  }

  requestError.value = ''

  try {
    await usersStore.updateItem(editingUser.value.id, {
      internalRoleId: form.value.internalRoleId || null,
      isActive: form.value.isActive,
    })

    showToast('Acesso do usuário atualizado com sucesso.', {
      title: 'Usuários',
      type: 'success',
    })

    modalOpen.value = false
  } catch (error) {
    requestError.value = getErrorMessage(error, 'Não foi possível atualizar o acesso do usuário.')
  }
}
</script>

<template lang="pug">
dd-stack
  backoffice-page-header(
    :breadcrumb="getBreadcrumb('usuarios')"
    :title="meta.title"
    :description="meta.description"
  )

  backoffice-list-panel(
    :columns="columns"
    :data="usersStore.data"
    :loading="usersStore.loading"
    :is-invalid="Boolean(usersStore.error)"
    :error-message="usersStore.error?.message ?? ''"
    :page="usersStore.filters.page"
    :total="usersStore.total"
    :page-size="usersStore.filters.pageSize"
    @update:page="usersStore.setFilters({ page: $event })"
    @update:page-size="usersStore.setFilters({ pageSize: $event, page: 1 })"
  )
    template(#toolbar)
      dd-input-search(
        small
        no-button
        :model-value="usersStore.filters.search"
        placeholder="Buscar usuário"
        @update:model-value="handleSearch"
      )

    template(#cell-name="{ row }")
      strong {{ row.name }}

    template(#cell-googleWorkspaceRole="{ row }")
      span {{ workspaceRoleLabelMap.get(row.googleWorkspaceRole) ?? row.googleWorkspaceRole }}

    template(#cell-internalRoleName="{ row }")
      span {{ row.internalRoleName ?? 'Sem papel' }}

    template(#cell-isActive="{ row }")
      dd-badge(:color="row.isActive ? 'success' : 'danger'") {{ row.isActive ? 'Ativo' : 'Inativo' }}

    template(#cell-actions="{ row }")
      backoffice-row-actions(
        :show-delete="false"
        edit-label="Editar acesso"
        @edit="openEditModal(row)"
      )

  backoffice-user-access-modal-form(
    v-if="modalOpen"
    :open="modalOpen"
    :title="editingUser ? 'Editar acesso do usuário' : 'Gerenciar acesso'"
    :model-value="form"
    :role-options="roleOptions"
    :user-name="editingUser?.name ?? ''"
    :user-email="editingUser?.email ?? ''"
    :google-workspace-role="editingUser?.googleWorkspaceRole ?? 'STAFF'"
    :is-workspace-admin="Boolean(editingUser?.isWorkspaceAdmin)"
    :loading="modalLoading || usersStore.loading"
    :error-message="requestError"
    @update:open="modalOpen = $event"
    @update:model-value="form = $event"
    @save="handleSave"
  )

  template(v-if="isAdmin")
    h2 Perfis de teste
    p Visíveis somente para administradores. As alterações ficam bloqueadas durante o teste.
    dd-alert(v-if="testError && !testModalOpen" danger :closable="false") {{ testError }}
    backoffice-list-panel(:columns="testColumns" :data="testProfiles" :loading="false" :page="1" :total="testProfiles.length" :page-size="testProfiles.length || 50")
      template(#toolbar)
        dd-button(outline icon="lucide:user-round" @click="startTest()") Testar sem perfil
        dd-button(primary icon="lucide:plus" @click="editTestProfile()") Novo perfil de teste
      template(#cell-role="{ row }")
        span {{ row.role.name }}
      template(#cell-status="{ row }")
        dd-badge(:color="row.isActive ? 'success' : 'danger'") {{ row.isActive ? 'Ativo' : 'Inativo' }}
      template(#cell-actions="{ row }")
        dd-cluster(end)
          dd-button(outline small :disabled="!row.isActive" @click="startTest(row)") Acessar como
          dd-button(ghost small @click="editTestProfile(row)") Editar

    backoffice-modal-form-shell(:open="testModalOpen" title="Perfil de teste" :loading="testSaving" :error-message="testError" @update:open="testModalOpen = $event" @submit="saveTestProfile")
      dd-input(v-model="testForm.name" label="Nome" required)
      dd-select(v-model="testForm.roleId" label="Papel interno" :options="roleOptions" required)
      dd-checkbox(v-model="testForm.isActive") Perfil ativo
</template>
