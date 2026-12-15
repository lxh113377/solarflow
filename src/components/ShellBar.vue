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
  <aside class="rail" aria-label="主导航">
    <RouterLink to="/" class="brand" style="text-decoration:none;color:inherit">
      <BrandMark :size="32" />
      <div><b>星枢 NEBULA</b><small>EMBODIED INTELLIGENCE</small></div>
    </RouterLink>
    <template v-for="g in groups" :key="g.name">
      <div class="nav-group">{{ g.name }}</div>
      <RouterLink v-for="n in g.items" :key="n.path" :to="n.path" class="nav-item">
        <Icon :name="n.meta.icon" :size="17" class="ni" />
        <span>{{ n.meta.title }}</span>
        <span class="en">{{ n.meta.en }}</span>
      </RouterLink>
    </template>
    <div class="rail-foot">
      <div class="team">{{ TEAM.index }} · {{ TEAM.name }} · {{ TEAM.className }} · {{ TEAM.studentId }}</div>
      <div class="fpsrow"><span><span class="fps-dot" :class="fpsClass"></span>渲染 {{ ui.fps }} FPS</span><span>{{ device.paired ? 'TERMINAL ONLINE' : 'TERMINAL OFFLINE' }}</span></div>
    </div>
  </aside>
</template>
