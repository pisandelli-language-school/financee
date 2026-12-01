<script setup lang="ts">
import { AuthModule } from '~/api/auth'
import { authFailureDestination, getAuthErrorCode, getAuthErrorStatus } from '~/utils/auth-errors'

definePageMeta({ layout: false })

const user = useSupabaseUser()
const supabase = useSupabaseClient()
const checking = ref(false)
const verified = ref(false)
const errorMessage = ref('')
const testSession = ref(false)
const endingTest = ref(false)

onMounted(() => { void checkAccess() })

async function checkAccess() {
  checking.value = true
  errorMessage.value = ''
  try {
    await AuthModule.getCurrentUser({ force: true })
    await navigateTo('/dashboard', { replace: true })
  } catch (error) {
    const status = getAuthErrorStatus(error)
    if (status === 403 && getAuthErrorCode(error) === 'INTERNAL_ROLE_REQUIRED') {
      verified.value = true
      const data = error && typeof error === 'object' && 'data' in error ? error.data : null
      const details = data && typeof data === 'object' && 'data' in data ? data.data : data
      testSession.value = Boolean(details && typeof details === 'object' && 'testSession' in details && details.testSession === true)
    } else if (status === 403 && getAuthErrorCode(error) === 'TEST_SESSION_INVALID') {
      testSession.value = true
      errorMessage.value = 'A sessão de teste expirou ou não está mais disponível. Encerre o modo de teste.'
    } else if (status === 403) {
      await navigateTo(authFailureDestination(error), { replace: true })
    } else if (status === 401) {
      await supabase.auth.signOut()
      await navigateTo('/login', { replace: true })
    } else {
      errorMessage.value = 'Não foi possível verificar seu acesso. Tente novamente.'
    }
  } finally {
    checking.value = false
  }
}

async function signOut() {
  await supabase.auth.signOut()
  await navigateTo('/login', { replace: true })
}

async function endTestSession() {
  endingTest.value = true
  errorMessage.value = ''
  try {
    await $fetch('/api/auth/test-session/end', { method: 'POST' })
    localStorage.removeItem('financee:test-mode')
    window.location.assign('/configuracoes/usuarios')
  } catch {
    errorMessage.value = 'Não foi possível encerrar o modo de teste. Tente novamente.'
  } finally {
    endingTest.value = false
  }
}
</script>

<template lang="pug">
main(:class="fin.page")
  dd-card(:class="fin.card")
    dd-stack(compact)
      span(:class="fin.icon" aria-hidden="true")
        icon(name="lucide:clock-3")
      dd-stack(compact nogap)
        h1(:class="fin.title") Boas-vindas ao Financee!
        p(:class="fin.copy" v-if="verified") Seu login foi realizado com sucesso. Para acessar o sistema, aguarde um administrador atribuir um perfil ao seu usuário.
        p(:class="fin.copy" v-else-if="checking") Estamos verificando seu acesso.
        p(:class="fin.email" v-if="user?.email") {{ user.email }}
      dd-alert(v-if="testSession" warning :closable="false" title="Modo de teste") Você está simulando um usuário sem perfil.
      dd-alert(v-if="errorMessage" danger :closable="false" icon) {{ errorMessage }}
      dd-button(primary full :disabled="checking" @click="checkAccess") {{ checking ? 'Verificando...' : 'Verificar acesso' }}
      dd-button(v-if="testSession" outline :disabled="checking || endingTest" @click="endTestSession") {{ endingTest ? 'Encerrando...' : 'Encerrar modo de teste' }}
      dd-button(v-else outline :disabled="checking" @click="signOut") Sair
</template>

<style module="fin">
.page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: v('space.lg');
  background: linear-gradient(180deg, v('color.bg.surface') 0%, v('color.bg.subtle') 100%);
}
.card {
  width: min(100%, 440px);
  --dd-card-body-padding: v('space.xl');
  --dd-card-border-radius: v('border-radius.lg');
  --dd-card-box-shadow: v('shadow.xl');
  text-align: center;
}
.icon {
  display: inline-grid;
  place-items: center;
  inline-size: 3.5rem;
  min-block-size: 3.5rem;
  margin: 0 auto;
  border-radius: v('border-radius.md');
  background: v('color.bg.subtle');
  color: v('color.primary');
  font-size: v('font-size.xl');
}
.title {
  margin: 0;
  color: v('color.text.default');
  font-size: v('font-size.xl');
  line-height: v('line-height.tight');
}
.copy, .email {
  margin: v('space.xs') 0 0;
  color: v('color.text.muted');
  font-size: v('font-size.sm');
  line-height: v('line-height.snug');
}
</style>
