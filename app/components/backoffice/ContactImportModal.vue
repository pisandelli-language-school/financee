<script setup lang="ts">
interface PreviewItem { index: number, name: string, pending: string[], duplicate: boolean }
const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ (event: 'update:open', value: boolean): void, (event: 'imported'): void }>()
const fileInput = ref<HTMLInputElement | null>(null)
const fileName = ref('')
const file = ref<unknown>(null)
const items = ref<PreviewItem[]>([])
const loading = ref(false)
const error = ref('')
const { getErrorMessage } = useBackofficeApiFeedback()
const hasDuplicates = computed(() => items.value.some(item => item.duplicate))
const pendingCount = computed(() => items.value.filter(item => item.pending.length).length)
const eligibleCount = computed(() => items.value.length - pendingCount.value)
const readyCount = computed(() => items.value.filter(item => !item.pending.length && !item.duplicate).length)
const attentionItems = computed(() => items.value.filter(item => item.pending.length || item.duplicate))

function displayPending(item: PreviewItem) {
  return item.pending.filter(message => !(message === 'Natureza: precisa de revisão.' && item.pending.includes('Selecione a natureza do contato.')))
}

async function selectFile(event: Event) {
  const input = event.target as HTMLInputElement
  const selected = input.files?.[0]
  if (!selected) return
  fileName.value = selected.name
  file.value = null
  items.value = []
  error.value = ''
  if (selected.size > 2 * 1024 * 1024) {
    error.value = 'O arquivo deve ter no máximo 2 MB.'
    input.value = ''
    return
  }
  loading.value = true
  try {
    const parsed: unknown = JSON.parse(await selected.text())
    const result = await $fetch<{ items: PreviewItem[] }>('/api/contact-import', { method: 'POST', body: { file: parsed, confirm: false } })
    file.value = parsed
    items.value = result.items
  } catch (err) {
    error.value = getErrorMessage(err, 'Não foi possível ler ou validar o arquivo JSON.')
  } finally {
    loading.value = false
    input.value = ''
  }
}

async function confirmImport() {
  if (!file.value || hasDuplicates.value || !eligibleCount.value || loading.value) return
  loading.value = true
  error.value = ''
  try {
    await $fetch('/api/contact-import', { method: 'POST', body: { file: file.value, confirm: true } })
    emit('imported')
    emit('update:open', false)
  } catch (err) {
    error.value = getErrorMessage(err, 'Não foi possível importar os contatos.')
  } finally {
    loading.value = false
  }
}
watch(() => props.open, (open) => {
  if (!open) {
    file.value = null
    fileName.value = ''
    items.value = []
    error.value = ''
  }
})
</script>

<template lang="pug">
dd-modal(:open="open" title="Importar contatos" :class="fin.modal" @update:open="emit('update:open', $event)")
  dd-stack
    p(:class="fin.intro") Selecione um arquivo JSON para conferir os contatos antes de importá-los.

    dd-card(subtle)
      dd-cluster(between align-center :class="fin.fileRow")
        dd-cluster(align-center compact :class="fin.fileInfo")
          span(:class="fin.fileIcon" aria-hidden="true")
            icon(name="lucide:file-json" size="20")
          dd-stack(compact nogap :class="fin.fileText")
            strong {{ fileName || 'Nenhum arquivo selecionado' }}
            span(:class="fin.muted") Arquivo JSON · até 2 MB
        input(ref="fileInput" hidden type="file" accept=".json,application/json" aria-label="Arquivo JSON de contatos" :disabled="loading" @change="selectFile")
        dd-button(outline small type="button" icon="lucide:upload" :disabled="loading" @click="fileInput?.click()") {{ fileName ? 'Trocar arquivo' : 'Selecionar arquivo' }}

    dd-loading(v-if="loading") {{ file ? 'Importando contatos...' : 'Analisando arquivo...' }}
    dd-alert(v-if="error" danger icon :closable="false" title="Não foi possível continuar") {{ error }}

    template(v-if="items.length")
      section(aria-label="Resumo da análise" :class="fin.summary")
        dd-card
          div(:class="fin.summaryItem")
            span(:class="fin.summaryLabel") Encontrados
            strong(:class="fin.summaryValue") {{ items.length }}
            span(:class="fin.summaryHint") contatos no arquivo
        dd-card(:success="readyCount > 0")
          div(:class="fin.summaryItem")
            span(:class="fin.summaryLabel") Prontos
            strong(:class="fin.summaryValue") {{ readyCount }}
            span(:class="fin.summaryHint") sem pendências
        dd-card(:warning="attentionItems.length > 0")
          div(:class="fin.summaryItem")
            span(:class="fin.summaryLabel") Para revisar
            strong(:class="fin.summaryValue") {{ attentionItems.length }}
            span(:class="fin.summaryHint") com inconsistências

      dd-alert(v-if="hasDuplicates" warning icon :closable="false" title="Possíveis contatos duplicados") A importação está pausada. Revise as duplicidades no arquivo antes de continuar.
      dd-alert(v-else-if="pendingCount && !eligibleCount" warning icon :closable="false" title="Nenhum contato pronto para importar") Corrija as pendências no arquivo e selecione-o novamente.
      dd-alert(v-else-if="pendingCount" warning icon :closable="false" title="Alguns contatos precisam de revisão") {{ eligibleCount === 1 ? 'Somente 1 contato sem pendências será importado.' : `Somente ${eligibleCount} contatos sem pendências serão importados.` }} Corrija os demais no arquivo para importá-los depois.
      dd-alert(v-else success icon :closable="false" title="Arquivo pronto para importar") Todos os contatos passaram pela conferência.

      section(v-if="attentionItems.length" aria-label="Contatos para revisar" :class="fin.reviewSection")
        dd-cluster(between align-center :class="fin.reviewHeading")
          dd-stack(compact nogap)
            h3(:class="fin.sectionTitle") Contatos para revisar
            p(:class="fin.muted") Veja o que precisa ser corrigido em cada contato.
          dd-badge(warning) {{ attentionItems.length }} {{ attentionItems.length === 1 ? 'contato' : 'contatos' }}
        ul(:class="fin.reviewList")
          li(v-for="item in attentionItems" :key="item.index" :class="fin.reviewItem")
            dd-cluster(between align-center :class="fin.itemHeading")
              div(:class="fin.itemIdentity")
                span(:class="fin.itemNumber") {{ item.index }}
                strong(:class="fin.itemName") {{ item.name || 'Sem nome' }}
              dd-badge(v-if="item.duplicate" warning outline) Possível duplicidade
            p(v-if="item.duplicate" :class="fin.duplicateMessage") Há outro contato com o mesmo nome ou documento no arquivo ou em um cadastro não excluído.
            ul(v-if="item.pending.length" :class="fin.issueList")
              li(v-for="(message, index) in displayPending(item)" :key="index") {{ message }}
  template(#footer)
    dd-cluster(end)
      dd-button(outline :disabled="loading" @click="emit('update:open', false)") Cancelar
      dd-button(primary :disabled="loading || !eligibleCount || hasDuplicates" @click="confirmImport") Importar contatos
</template>

<style module="fin">
.modal {
  --dd-modal-inline-size: min(54rem, calc(100vw - 2rem));
  --dd-modal-max-inline-size: min(54rem, calc(100vw - 2rem));
}

.intro,
.muted,
.duplicateMessage {
  color: v('color.text.muted');
}

.muted,
.summaryLabel,
.summaryHint,
.duplicateMessage,
.issueList {
  font-size: v('font-size.sm');
}

.fileRow {
  gap: v('space.md');
}

.fileInfo,
.fileText {
  min-inline-size: 0;
}

.fileText strong {
  overflow-wrap: anywhere;
}

.fileIcon {
  display: flex;
  align-items: center;
  justify-content: center;
  color: v('color.text.muted');
}

.summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: v('space.sm');
}

.summaryItem {
  display: flex;
  flex-direction: column;
  gap: v('space.xs');
}

.summaryValue {
  font-size: v('font-size.xl');
  line-height: 1.1;
}

.reviewSection {
  display: grid;
  gap: v('space.sm');
  min-inline-size: 0;
}

.reviewHeading,
.itemHeading {
  gap: v('space.sm');
}

.sectionTitle {
  font-size: v('font-size.md');
}

.reviewList {
  list-style: none;
  padding: 0;
  margin: 0;
  border: 1px solid v('color.border.default');
  border-radius: v('border-radius.md');
}

.reviewItem {
  padding: v('space.md');
}

.reviewItem + .reviewItem {
  border-block-start: 1px solid v('color.border.default');
}

.itemIdentity {
  display: flex;
  align-items: baseline;
  gap: v('space.sm');
  min-inline-size: 0;
}

.itemNumber {
  color: v('color.text.muted');
  font-size: v('font-size.sm');
}

.itemName {
  overflow-wrap: anywhere;
}

.duplicateMessage,
.issueList {
  margin-block-start: v('space.xs');
}

.issueList {
  padding-inline-start: v('space.lg');
  color: v('color.text.muted');
}

@media (max-width: 36rem) {
  .summary {
    grid-template-columns: 1fr;
  }
}
</style>
