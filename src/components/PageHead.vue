<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { findNav } from '@/lib/nav'

const props = defineProps<{ index?: string; kicker?: string; title?: string; en?: string; lede?: string }>()
const route = useRoute()
const item = computed(() => findNav(route.path))
const kicker = computed(() => props.kicker ?? `CHAPTER ${props.index ?? '00'} · ${item.value?.meta.group ?? ''}`)
const title = computed(() => props.title ?? item.value?.meta.title ?? '')
const en = computed(() => props.en ?? item.value?.meta.en ?? '')
</script>

<template>
  <header class="page-head">
    <div class="page-wrap">
      <div class="ph-kicker">{{ kicker }}</div>
      <div class="ph-row">
        <div>
          <h1>{{ title }}<span class="ph-en">{{ en }}</span></h1>
          <p v-if="lede" class="ph-lede">{{ lede }}</p>
          <slot />
        </div>
        <div class="ph-no" aria-hidden="true">{{ index ?? '00' }}</div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.page-head{padding:clamp(46px,6vw,84px) 0 clamp(26px,3.4vw,44px);border-bottom:1px solid var(--line);position:relative;overflow:hidden}
.ph-kicker{font-family:var(--mono);font-size:10.5px;letter-spacing:.22em;text-transform:uppercase;color:var(--ember2);margin-bottom:16px;display:flex;align-items:center;gap:10px}
.ph-kicker::before{content:'';width:22px;height:1px;background:var(--ember)}
.ph-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:32px;align-items:end}
h1{font-size:clamp(32px,5vw,68px);line-height:1.06;max-width:20ch}
.ph-en{display:block;font-family:var(--display);font-weight:500;font-size:clamp(11px,1.1vw,13px);letter-spacing:.24em;color:var(--ink3);margin-top:16px}
.ph-lede{margin-top:20px;max-width:62ch;font-size:clamp(15px,1.2vw,17px);line-height:1.9;color:var(--ink2)}
.ph-no{font-family:var(--display);font-weight:500;font-size:clamp(80px,15vw,210px);line-height:.78;letter-spacing:-.05em;color:transparent;-webkit-text-stroke:1px rgba(243,234,216,.2);user-select:none;pointer-events:none}
@media (max-width:820px){.ph-row{grid-template-columns:1fr}.ph-no{display:none}}
</style>
