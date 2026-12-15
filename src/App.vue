<script setup lang="ts">
import { onMounted } from 'vue'
import { useRoute } from 'vue-router'
import SiteHeader from '@/components/SiteHeader.vue'
import CommandPalette from '@/components/CommandPalette.vue'
import GlobalToast from '@/components/GlobalToast.vue'
import { useBackground } from '@/composables/useBackground'
import { useReveal } from '@/composables/useReveal'
import { useDeviceStore } from '@/stores/device'
import { navItems } from '@/lib/nav'
import { issue } from '@/lib/editorial'

const route = useRoute()
const device = useDeviceStore()
useBackground()
useReveal()
onMounted(() => { device.startTelemetry() })
const footLinks = navItems.filter((n) => n.path !== '/')
</script>

<template>
  <canvas id="bg-canvas" aria-hidden="true"></canvas>
  <div class="bg-rays" aria-hidden="true"></div>
  <div class="bg-grid" aria-hidden="true"></div>
  <SiteHeader />
  <main>
    <RouterView v-slot="{ Component }">
      <Transition name="page" mode="out-in">
        <component :is="Component" :key="route.path" />
      </Transition>
    </RouterView>
  </main>
  <footer class="site-foot">
    <div class="page-wrap">
      <div class="foot-top">
        <div>
          <div class="sec-kicker">COLOFON · 卷末</div>
          <h2>把一片屋顶的日晒，<br />算成<em>一张电费单</em>。</h2>
          <p class="sec-desc">驭光 SOLARFLOW 是《前端框架开发与应用》课程作品：一个屋顶光伏 + 储能的管理平台，也是一次把物理模型、调度算法和网页交互放在同一屏里算清楚的尝试。</p>
        </div>
        <nav class="foot-links" aria-label="页脚导航">
          <RouterLink v-for="n in footLinks" :key="n.path" :to="n.path"><span>{{ n.meta.title }}</span><span>{{ n.meta.en }}</span></RouterLink>
        </nav>
      </div>
      <div class="foot-bottom">
        <span>驭光 SOLARFLOW · 屋顶光伏与储能一体化管理平台 · 作品编号 15</span>
        <span><b>{{ issue.line }}</b></span>
        <span>Vue 3 · Vite · Vue Router · Pinia · Canvas 2D · TypeScript</span>
      </div>
      <div class="foot-big" aria-hidden="true">SOLARFLOW</div>
    </div>
  </footer>
  <CommandPalette />
  <GlobalToast />
</template>
