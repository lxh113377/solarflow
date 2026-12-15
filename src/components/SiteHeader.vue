<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { navItems } from '@/lib/nav'
import { useUiStore } from '@/stores/ui'
import { useDeviceStore } from '@/stores/device'
import BrandMark from './BrandMark.vue'
import { Icon } from './Icon'

const route = useRoute()
const ui = useUiStore()
const device = useDeviceStore()
const open = ref(false)
watch(() => route.fullPath, () => { open.value = false })
function onKey(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ui.paletteOpen = !ui.paletteOpen }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <header class="site-head">
    <div class="page-wrap">
      <RouterLink to="/" class="brand" aria-label="驭光 SOLARFLOW 首页">
        <BrandMark :size="26" /><b>驭光</b><i>SOLARFLOW</i>
      </RouterLink>
      <nav class="site-nav" :class="{ open }" aria-label="页面导航">
        <RouterLink v-for="n in navItems" :key="n.path" :to="n.path" class="nav-link">{{ n.meta.title }}</RouterLink>
      </nav>
      <div class="head-actions">
        <span class="pair-chip fps-chip" :class="{ on: ui.fps >= 55 }" title="动态背景实时帧率"><i></i>{{ ui.fps }} FPS</span>
        <span class="pair-chip" :class="{ on: device.paired }"><i></i>{{ device.paired ? '已连接' : '未连接' }}</span>
        <button class="icon-btn" type="button" title="搜索 / 命令 (Ctrl+K)" @click="ui.paletteOpen = true"><Icon name="search" :size="14" /><kbd>Ctrl K</kbd></button>
        <button class="icon-btn nav-toggle" type="button" aria-label="菜单" @click="open = !open"><Icon :name="open ? 'x' : 'menu'" :size="16" /></button>
      </div>
    </div>
  </header>
</template>
