<script setup lang="ts">
import { AuthModule } from '~/api/auth'
import { authFailureDestination, getAuthErrorCode, getAuthErrorStatus } from '~/utils/auth-errors'

definePageMeta({ layout: false })

const user = useSupabaseUser()
const supabase = useSupabaseClient()
const checking = ref(false)
const verified = ref(false)
const errorMessage = ref('')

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

onMounted(checkAccess)
</script>

<template lang="pug">
main(:class="fin.page")
  dd-card(:class="fin.card")
    dd-stack(spaced)
      span(:class="fin.icon" aria-hidden="true")
        icon(name="lucide:clock-3")
      dd-stack(compact nogap)
        h1(:class="fin.title") Boas-vindas ao Financee!
        p(:class="fin.copy" v-if="verified") Seu login foi realizado com sucesso. Para acessar o sistema, aguarde um administrador atribuir um perfil ao seu usuário.
        p(:class="fin.copy" v-else-if="checking") Estamos verificando seu acesso.
        p(:class="fin.email" v-if="user?.email") {{ user.email }}
      dd-alert(v-if="errorMessage" danger :closable="false" icon) {{ errorMessage }}
      dd-button(primary :disabled="checking" @click="checkAccess") {{ checking ? 'Verificando...' : 'Verificar acesso' }}
      dd-button(outline :disabled="checking" @click="signOut") Sair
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
