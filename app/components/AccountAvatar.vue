<script setup lang="ts">
import { getInstitutionLogoByKey } from '~/utils/account-institutions'

defineProps<{
  name: string
  institutionName: string | null
  institutionLogoKey: string | null
}>()
</script>

<template lang="pug">
dd-popover(trigger="hover" placement="top" :offset="6")
  template(#default)
    dd-avatar(small :src="getInstitutionLogoByKey(institutionLogoKey)" :alt="institutionName || name")
  template(#content)
    span {{ name }}
</template>
