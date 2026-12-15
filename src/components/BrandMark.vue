<script setup lang="ts">
defineProps<{ size?: number }>()
</script>
<template>
  <svg :width="size ?? 30" :height="size ?? 30" viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="xb-g" x1="0" y1="0" x2="64" y2="64">
        <stop offset="0" stop-color="#ffd27a"/><stop offset=".55" stop-color="#ffb347"/><stop offset="1" stop-color="#ff5b1a"/>
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="14" fill="#15110c" stroke="rgba(255,179,71,.35)"/>
    <circle cx="32" cy="26" r="10" stroke="url(#xb-g)" stroke-width="2.4"/>
    <circle cx="32" cy="26" r="4" fill="#ffd27a"/>
    <path d="M32 8v5M32 39v5M13 26h5M46 26h5M19 13l3.5 3.5M41.5 13 38 16.5M19 39l3.5-3.5M41.5 39 38 35.5" stroke="rgba(255,179,71,.7)" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M14 48h36M20 56h24" stroke="url(#xb-g)" stroke-width="2.6" stroke-linecap="round"/>
  </svg>
</template>
