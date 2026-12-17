<script setup lang="ts">
import { contactNatureOptions, documentTypeOptions, type ContactRecord } from '~/types/backoffice'
import { formatDocument, formatPhone, formatPostalCode } from '~/utils/contactFormatters'

const props = defineProps<{
  open: boolean
  contact: ContactRecord | null
  loading: boolean
  errorMessage: string
}>()

defineEmits<{ (event: 'update:open', value: boolean): void }>()

const natureLabel = computed(() => props.contact?.nature === 'UNKNOWN' ? 'Não informada' : contactNatureOptions.find(option => option.value === props.contact?.nature)?.label ?? props.contact?.nature)
const documentLabel = computed(() => documentTypeOptions.find(option => option.value === props.contact?.documentType)?.label ?? 'Documento')
const address = computed(() => {
  const value = props.contact?.address
  if (!value) return ''
  return [
    [value.street, value.number, value.complement].filter(Boolean).join(', '),
    value.district,
    [value.city, value.state].filter(Boolean).join(' / '),
    value.postalCode ? formatPostalCode(value.postalCode) : '',
    value.country,
  ].filter(Boolean).join(' · ')
})
</script>

<template lang="pug">
dd-modal(:open="open" title="Dados do cliente" @update:open="$emit('update:open', $event)")
  dd-stack(compact)
    dd-loading(v-if="loading") Carregando cliente...
    dd-alert(v-else-if="errorMessage" danger title="Cliente") {{ errorMessage }}
    dd-stack(v-else-if="contact" compact)
      dd-card(flat)
        dd-stack(compact nogap)
          strong(:class="fin.title") {{ contact.name }}
          span(v-if="contact.tradeName" :class="fin.label") {{ contact.tradeName }}
      dd-grid
        dd-stack(compact nogap)
          span(:class="fin.label") Natureza
          span {{ natureLabel }}
        dd-stack(compact nogap)
          span(:class="fin.label") {{ documentLabel }}
          span {{ contact.document ? formatDocument(contact.document, contact.nature) : '—' }}
        dd-stack(compact nogap)
          span(:class="fin.label") Situação
          span {{ contact.isActive ? 'Ativo' : 'Inativo' }}
      dd-grid
        dd-stack(compact nogap)
          span(:class="fin.label") E-mail
          span {{ contact.email || '—' }}
        dd-stack(compact nogap)
          span(:class="fin.label") Telefone
          span {{ contact.phone ? formatPhone(contact.phone) : '—' }}
      dd-grid(v-if="contact.birthDate || contact.municipalRegistration")
        dd-stack(v-if="contact.birthDate" compact nogap)
          span(:class="fin.label") Data de nascimento
          span {{ new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(new Date(contact.birthDate)) }}
        dd-stack(v-if="contact.municipalRegistration" compact nogap)
          span(:class="fin.label") Inscrição municipal
          span {{ contact.municipalRegistration }}
      dd-stack(v-if="address" compact nogap)
        span(:class="fin.label") Endereço
        span {{ address }}
      dd-stack(v-if="contact.financialResponsible" compact nogap)
        span(:class="fin.label") Responsável financeiro
        span {{ [contact.financialResponsible.name, contact.financialResponsible.role, contact.financialResponsible.email, contact.financialResponsible.phone && formatPhone(contact.financialResponsible.phone)].filter(Boolean).join(' · ') }}
      dd-stack(v-if="contact.notes" compact nogap)
        span(:class="fin.label") Observações
        span {{ contact.notes }}
  template(#footer)
    dd-cluster(end)
      dd-button(outline type="button" @click="$emit('update:open', false)") Fechar
</template>

<style module="fin">
.title { font-size: v('font-size.lg'); }
.label { color: v('color.text.muted'); font-size: v('font-size.sm'); }
</style>
