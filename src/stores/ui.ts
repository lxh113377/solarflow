import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface Toast { id: number; text: string; kind: 'info' | 'ok' | 'warn' | 'err' }

export const useUiStore = defineStore('ui', () => {
  const paletteOpen = ref(false)
  const toasts = ref<Toast[]>([])
  const fps = ref(60)
  const fpsHistory = ref<number[]>([])
  let seq = 0

  function toast(text: string, kind: Toast['kind'] = 'info', ttl = 3200) {
    const id = ++seq
    toasts.value.push({ id, text, kind })
    window.setTimeout(() => { toasts.value = toasts.value.filter((t) => t.id !== id) }, ttl)
  }
  function pushFps(v: number) {
    fps.value = v
    fpsHistory.value.push(v)
    if (fpsHistory.value.length > 120) fpsHistory.value.shift()
  }

  return { paletteOpen, toasts, fps, fpsHistory, toast, pushFps }
})
