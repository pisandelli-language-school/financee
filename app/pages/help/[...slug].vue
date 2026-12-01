<script setup lang="ts">
definePageMeta({ layout: false })

const route = useRoute()
const theme = useCookie<'light' | 'darker'>('financee-theme', { default: () => 'light' })
const search = ref('')
const menuOpen = ref(false)
const path = computed(() => route.path.replace(/\/$/, '') || '/help')

const requestFetch = useRequestFetch()
const { data: help, status } = await useAsyncData('help-content', () => requestFetch('/api/help'))
const pages = computed(() => help.value?.pages || [])
const page = computed(() => pages.value.find(item => item.path === path.value))

const normalizedSearch = computed(() => normalize(search.value.trim()))
const results = computed(() => {
  if (!normalizedSearch.value) return []
  return (help.value?.sections || []).filter(section => normalize(`${section.title} ${section.titles.join(' ')} ${section.content}`).includes(normalizedSearch.value)).slice(0, 20)
})

function normalize(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

watch(path, () => { menuOpen.value = false })
useSeoMeta({ title: () => page.value?.title ? `${page.value.title} · Ajuda Financee` : 'Central de ajuda · Financee', robots: 'noindex, nofollow' })
</script>

<template lang="pug">
dd-layout(canvas :class="fin.shell" :data-theme="theme === 'darker' ? 'darker' : undefined")
  header(:class="fin.header")
    NuxtLink(to="/help" :class="fin.brand" aria-label="Central de ajuda Financee")
      AppBrandLogo(block-size="2rem")
      span Central de ajuda
    dd-cluster
      NuxtLink(to="/dashboard" :class="fin.back") ← Voltar ao Financee
      button(:class="fin.menuButton" type="button" :aria-expanded="menuOpen" aria-controls="help-navigation" @click="menuOpen = !menuOpen") {{ menuOpen ? 'Fechar menu' : 'Menu' }}
  div(:class="fin.body")
    aside#help-navigation(:class="[fin.sidebar, menuOpen && fin.sidebarOpen]" aria-label="Navegação da central de ajuda")
      label(for="help-search" :class="fin.searchLabel") Buscar na ajuda
      input#help-search(v-model="search" :class="fin.search" type="search" placeholder="O que você procura?")
      nav(v-if="normalizedSearch" aria-label="Resultados da busca")
        p(:class="fin.navLabel") Resultados
        ul(:class="fin.navList" v-if="results.length")
          li(v-for="result in results" :key="result.id")
            NuxtLink(:to="result.id" :class="fin.navLink" @click="search = ''") {{ result.title }}
        p(v-else :class="fin.muted") Nenhum resultado encontrado.
      nav(v-else aria-label="Artigos da ajuda")
        p(:class="fin.navLabel") Conteúdo
        ul(:class="fin.navList")
          li(v-for="item in pages" :key="item.path")
            NuxtLink(:to="item.path" :class="fin.navLink" :aria-current="item.path === path ? 'page' : undefined") {{ item.title }}
    main(:class="fin.main" id="help-content")
      div(:class="fin.article")
        p(:class="fin.eyebrow") CENTRAL DE AJUDA
        div(v-if="status === 'pending'") Carregando artigo...
        template(v-else-if="status === 'error'")
          h1 Não foi possível carregar a ajuda
          p Verifique sua conexão e tente novamente.
        template(v-else-if="page")
          h1 {{ page.title }}
          p(v-if="page.description" :class="fin.description") {{ page.description }}
          nav(v-if="page.body?.toc?.links?.length" :class="fin.contents" aria-label="Nesta página")
            strong Nesta página
            ul
              li(v-for="heading in page.body.toc.links" :key="heading.id")
                a(:href="`#${heading.id}`") {{ heading.text }}
          ContentRenderer(:value="page" :class="fin.prose")
        template(v-else)
          h1 Artigo não encontrado
          p Esta página não existe ou foi movida.
          NuxtLink(to="/help") Voltar para o início da ajuda
</template>

<style module="fin">
.shell { min-height: 100dvh; }
.header { display: flex; justify-content: space-between; align-items: center; gap: v('space.md'); padding: v('space.md') v('space.lg'); background: v('color.bg.surface'); border-bottom: v('border-width.sm') solid v('color.border.default'); }
.brand { display: flex; align-items: center; gap: v('space.md'); color: v('color.text.default'); text-decoration: none; font-weight: 600; }
.back { color: v('color.text.default'); text-decoration: none; }
.body { display: grid; grid-template-columns: 18rem minmax(0, 1fr); flex: 1; }
.sidebar { padding: v('space.lg'); background: v('color.bg.surface-subtle'); border-right: v('border-width.sm') solid v('color.border.default'); }
.searchLabel, .navLabel { display: block; font-weight: 600; margin-bottom: v('space.sm'); }
.navLabel { margin-top: v('space.lg'); }
.search { width: 100%; padding: v('space.sm'); color: v('color.text.default'); background: v('color.bg.surface'); border: v('border-width.sm') solid v('color.border.default'); border-radius: v('radius.md'); font: inherit; }
.navList { list-style: none; padding: 0; margin: 0; display: grid; gap: v('space.xs'); }
.navLink { display: block; padding: v('space.sm'); color: v('color.text.default'); text-decoration: none; border-radius: v('radius.md'); }
.navLink:hover, .navLink[aria-current='page'] { background: v('color.bg.surface'); font-weight: 600; }
.main { min-width: 0; padding: v('space.xl'); }
.article { max-width: 56rem; margin-inline: auto; color: v('color.text.default'); }
.article h1 { margin: 0 0 v('space.sm'); }
.eyebrow { font-size: v('font-size.sm'); font-weight: 600; color: v('color.text.muted'); }
.description, .muted { color: v('color.text.muted'); }
.description { font-size: v('font-size.lg'); margin-bottom: v('space.xl'); }
.contents { padding: v('space.md'); background: v('color.bg.surface-subtle'); border-radius: v('radius.md'); }
.contents ul { margin: v('space.sm') 0 0; padding-left: v('space.lg'); }
.contents a { color: v('color.primary'); }
.prose { line-height: 1.75; overflow-wrap: anywhere; }
.prose :global(h2) { margin-top: v('space.xl'); }
.prose :global(h3) { margin-top: v('space.lg'); }
.prose :global(p), .prose :global(ul), .prose :global(ol) { margin-block: v('space.md'); }
.prose :global(li) { margin-block: v('space.xs'); }
.prose :global(a) { color: v('color.primary'); }
.prose :global(img) { display: block; max-width: 100%; height: auto; border-radius: v('radius.md'); }
.menuButton { display: none; }
@media (max-width: 48rem) {
  .header { flex-wrap: wrap; }
  .body { display: block; }
  .sidebar { display: none; border-right: 0; }
  .sidebarOpen { display: block; }
  .main { padding: v('space.lg'); }
  .menuButton { display: inline-flex; font: inherit; padding: v('space.sm'); }
}
</style>
