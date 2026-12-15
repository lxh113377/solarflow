<script setup lang="ts">
import { useUiStore } from '@/stores/ui'
const ui = useUiStore()
</script>
<template>
  <div class="toast-wrap" aria-live="polite">
    <TransitionGroup name="toast">
      <div v-for="t in ui.toasts" :key="t.id" class="toast" :class="t.kind"><i></i><span>{{ t.text }}</span></div>
    </TransitionGroup>
  </div>
</template>
<style scoped>
.toast-wrap{position:fixed;right:22px;bottom:22px;z-index:9500;display:flex;flex-direction:column;gap:8px;pointer-events:none;max-width:min(90vw,420px)}
.toast{display:flex;align-items:flex-start;gap:10px;padding:11px 15px;border:1px solid var(--line2);background:rgba(20,17,12,.94);backdrop-filter:blur(10px);color:var(--ink);font-size:13px;line-height:1.55;border-radius:10px;box-shadow:0 12px 34px rgba(0,0,0,.5)}
.toast i{width:6px;height:6px;border-radius:50%;margin-top:7px;flex:none;background:var(--amber)}
.toast.ok i{background:var(--green)}.toast.warn i{background:var(--gold)}.toast.err i{background:var(--red)}
.toast-enter-active,.toast-leave-active{transition:.22s ease}.toast-enter-from,.toast-leave-to{opacity:0;transform:translateY(8px)}
</style>
