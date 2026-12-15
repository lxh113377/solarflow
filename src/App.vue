<script setup lang="ts">
import { onMounted } from 'vue'
import { useRoute } from 'vue-router'
import ShellBar from '@/components/ShellBar.vue'
import TopBar from '@/components/TopBar.vue'
import CommandPalette from '@/components/CommandPalette.vue'
import GlobalToast from '@/components/GlobalToast.vue'
import { useBackground } from '@/composables/useBackground'
import { useDeviceStore } from '@/stores/device'

const route = useRoute()
const device = useDeviceStore()
useBackground()

onMounted(() => { device.startTelemetry() })
</script>

<template>
  <div class="bg-root"><canvas id="nebula-bg" aria-hidden="true"></canvas></div>
  <div class="bg-grid" aria-hidden="true"></div>
  <div class="bg-vignette" aria-hidden="true"></div>

  <div class="shell">
    <ShellBar />
    <div class="main">
      <TopBar />
      <main class="page-wrap">
        <RouterView v-slot="{ Component }">
          <Transition name="page" mode="out-in">
            <component :is="Component" :key="route.path" />
          </Transition>
        </RouterView>
      </main>
      <footer class="page-wrap" style="padding-top:0;padding-bottom:34px;max-width:1280px">
        <div class="divider" style="margin:0 0 16px"></div>
        <div class="row between small dim">
          <span>星枢 NEBULA · 端边云协同的具身智能交互系统 · 作品编号 15</span>
          <span class="mono">序号15 · 刘星辉 · 25本软件8班 · 学号202599010324</span>
        </div>
      </footer>
    </div>
  </div>

  <CommandPalette />
  <GlobalToast />
</template>
