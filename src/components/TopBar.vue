<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { navItems } from '@/router'
import { useUiStore } from '@/stores/ui'
import { useDeviceStore } from '@/stores/device'
import { Icon } from './Icon'
import BrandMark from './BrandMark.vue'
import { TEAM } from '@/lib/team'

const route = useRoute()
const router = useRouter()
const ui = useUiStore()
const device = useDeviceStore()

const groups = computed(() => {
  const g: { name: string; items: typeof navItems }[] = []
  for (const n of navItems) {
    let f = g.find((x) => x.name === n.meta.group)
    if (!f) { f = { name: n.meta.group, items: [] }; g.push(f) }
    f.items.push(n)
  }
  return g
})
const current = computed(() => navItems.find((n) => n.path === route.path))
const fpsClass = computed(() => (ui.fps >= 55 ? '' : ui.fps >= 40 ? 'warn' : 'bad'))
</script>

<template>
  <header class="topbar">
    <div class="crumb">NEBULA <span class="dim">/</span> <b>{{ current?.meta.en ?? 'HOME' }}</b> <span class="dim">/</span> {{ current?.meta.title ?? '首页' }}</div>
    <div class="topbar-spacer"></div>
    <span class="pair-chip" :class="{ on: device.paired }"><i></i>{{ device.paired ? `终端已配对 · ${device.latencyMs.toFixed(1)} ms` : '终端未配对' }}</span>
    <button class="kbd-btn" type="button" @click="ui.paletteOpen = true"><Icon name="search" :size="14" /><span class="lbl">命令面板</span><kbd>Ctrl</kbd><kbd>K</kbd></button>
    <button class="btn btn-sm" type="button" title="刷新当前页" @click="router.go(0)"><Icon name="reset" :size="14" /></button>
  </header>
</template>
