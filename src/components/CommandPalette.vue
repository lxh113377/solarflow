<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useUiStore } from '@/stores/ui'
import { useDeviceStore } from '@/stores/device'
import { navItems } from '@/lib/nav'
import { Icon } from './Icon'

const ui = useUiStore()
const device = useDeviceStore()
const router = useRouter()
const q = ref('')
const sel = ref(0)
const inputEl = ref<HTMLInputElement | null>(null)

interface Cmd { id: string; title: string; hint: string; run: () => void | Promise<void> }

const commands = computed<Cmd[]>(() => {
  const list: Cmd[] = navItems.map((n) => ({ id: 'nav:' + n.path, title: n.meta.title, hint: n.meta.en, run: () => { ui.paletteOpen = false; router.push(n.path) } }))
  list.push(
    { id: 'act:pair', title: device.paired ? '断开设备连接' : '连接屋顶逆变器', hint: 'ACTION', run: async () => { ui.paletteOpen = false; if (device.paired) { device.unpair(); ui.toast('已断开连接', 'warn') } else { await device.pair(); ui.toast('逆变器已连接', 'ok') } } },
    { id: 'act:ota', title: '升级逆变器固件（A/B 分区）', hint: 'ACTION', run: async () => { ui.paletteOpen = false; if (!device.paired) { ui.toast('请先在「设备与电池」连接逆变器', 'warn'); router.push('/device'); return } await device.runOta() } },
    { id: 'act:reset', title: '清空本地实验记录', hint: 'ACTION', run: () => { ui.paletteOpen = false; localStorage.removeItem('solarflow.lab.v1'); ui.toast('已清空本地记录，刷新后生效', 'ok') } },
  )
  const k = q.value.trim().toLowerCase()
  if (!k) return list
  return list.filter((c) => (c.title + ' ' + c.hint).toLowerCase().includes(k))
})

watch(commands, () => { sel.value = 0 })
watch(() => ui.paletteOpen, async (open) => { if (open) { q.value = ''; sel.value = 0; await nextTick(); inputEl.value?.focus() } })
function move(d: number) { if (!commands.value.length) return; sel.value = (sel.value + d + commands.value.length) % commands.value.length }
function exec() { commands.value[sel.value]?.run() }
function onKey(e: KeyboardEvent) {
  if (!ui.paletteOpen) return
  if (e.key === 'Escape') { ui.paletteOpen = false; e.preventDefault() }
  else if (e.key === 'ArrowDown') { move(1); e.preventDefault() }
  else if (e.key === 'ArrowUp') { move(-1); e.preventDefault() }
  else if (e.key === 'Enter') { exec(); e.preventDefault() }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <Transition name="page">
    <div v-if="ui.paletteOpen" class="cmdk-mask" @click.self="ui.paletteOpen = false">
      <div class="cmdk" role="dialog" aria-label="命令面板">
        <div class="cmdk-input">
          <Icon name="search" :size="18" />
          <input ref="inputEl" v-model="q" type="text" placeholder="跳转页面 / 执行操作…" aria-label="命令搜索" />
          <kbd>ESC</kbd>
        </div>
        <div class="cmdk-list">
          <div v-for="(c, i) in commands" :key="c.id" class="cmdk-item" :class="{ sel: i === sel }" @mouseenter="sel = i" @click="c.run()">
            <Icon :name="c.id.startsWith('nav:') ? (navItems.find((n) => c.id === 'nav:' + n.path)?.meta.icon ?? 'arrow') : 'bolt'" :size="16" />
            <span>{{ c.title }}</span><span class="k">{{ c.hint }}</span>
          </div>
          <div v-if="!commands.length" class="cmdk-empty">没有匹配的命令，换个关键词试试</div>
        </div>
      </div>
    </div>
  </Transition>
</template>
