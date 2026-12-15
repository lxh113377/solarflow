<script setup lang="ts">
defineProps<{ size?: number }>()
</script>

<template>
  <svg :width="size ?? 34" :height="size ?? 34" viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="bm-g" cx="50%" cy="45%" r="60%">
        <stop offset="0" stop-color="#6dfefb"/><stop offset=".55" stop-color="#22d3ee"/><stop offset="1" stop-color="#050816"/>
      </radialGradient>
    </defs>
    <rect width="64" height="64" rx="15" fill="#070b24" stroke="rgba(34,211,238,.35)"/>
    <circle cx="32" cy="30" r="16" stroke="url(#bm-g)" stroke-width="2.4"/>
    <ellipse cx="32" cy="30" rx="24" ry="8" stroke="#f43f8e" stroke-width="1.6" transform="rotate(-24 32 30)" opacity=".9"/>
    <circle cx="32" cy="30" r="4.6" fill="#6dfefb"/>
    <circle cx="49" cy="17" r="2.3" fill="#fbbf24"/>
  </svg>
</template>
