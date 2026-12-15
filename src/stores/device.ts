import { defineStore } from 'pinia'
import { computed, reactive, ref, watch } from 'vue'

export interface DeviceConfig {
  name: string
  location: string
  endpoint: string
  transport: 'ble' | 'wifi' | 'uwb'
  channels: number
}

const STORAGE_KEY = 'nebula.device.v1'
const PAIR_KEY = 'nebula.device.pair.v1'

function loadConfig(): DeviceConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return { ...defaultConfig(), ...JSON.parse(raw) }
  } catch { /* ignore */ }
  return defaultConfig()
}

function defaultConfig(): DeviceConfig {
  return { name: '星枢 · 一号终端', location: '主创实验室 / 工位 A', endpoint: 'nebula-one.local', transport: 'wifi', channels: 24 }
}

function loadPair(): { paired: boolean; pairedAt: number | null } {
  try {
    const raw = localStorage.getItem(PAIR_KEY)
    if (raw) { const p = JSON.parse(raw); return { paired: !!p.paired, pairedAt: p.pairedAt ?? null } }
  } catch { /* ignore */ }
  return { paired: false, pairedAt: null }
}

export const useDeviceStore = defineStore('device', () => {
  const boot = loadPair()
  const paired = ref(boot.paired)
  const pairing = ref(false)
  const pairedAt = ref<number | null>(boot.pairedAt)
  const config = reactive<DeviceConfig>(loadConfig())
  const battery = ref(87)
  const rssi = ref(-46)
  const temperature = ref(41.2)
  const firmware = ref('1.4.2-rc3')
  const targetFirmware = ref('1.4.3')
  const otaProgress = ref(0)
  const otaState = ref<'idle' | 'downloading' | 'verifying' | 'applying' | 'done' | 'error'>('idle')
  const eventLog = ref<{ t: number; text: string; level: 'info' | 'ok' | 'warn' }[]>([])

  watch(config, (c) => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(c)) } catch { /* ignore */ } }, { deep: true })
  watch([paired, pairedAt], ([p, at]) => { try { localStorage.setItem(PAIR_KEY, JSON.stringify({ paired: p, pairedAt: at })) } catch { /* ignore */ } })

  function log(text: string, level: 'info' | 'ok' | 'warn' = 'info') {
    eventLog.value.unshift({ t: Date.now(), text, level })
    if (eventLog.value.length > 60) eventLog.value.pop()
  }

  async function pair(): Promise<boolean> {
    if (pairing.value) return false
    pairing.value = true
    log('开始扫描周边终端（BLE 广播 + Wi-Fi Beacon）…')
    await new Promise((r) => setTimeout(r, 700))
    log(`发现 ${config.name} · RSSI ${rssi.value} dBm`)
    await new Promise((r) => setTimeout(r, 500))
    paired.value = true
    pairedAt.value = Date.now()
    pairing.value = false
    log('链路握手完成，已建立 TLS 1.3 加密会话', 'ok')
    return true
  }

  function unpair() {
    paired.value = false
    pairedAt.value = null
    otaState.value = 'idle'
    otaProgress.value = 0
    log('已断开与终端的配对', 'warn')
  }

  async function runOta() {
    if (!paired.value || otaState.value === 'downloading' || otaState.value === 'verifying' || otaState.value === 'applying') return
    otaState.value = 'downloading'
    otaProgress.value = 0
    log(`OTA 开始：${firmware.value} → ${targetFirmware.value}（A/B 分区）`)
    for (let p = 5; p <= 60; p += 5) {
      await new Promise((r) => setTimeout(r, 90))
      otaProgress.value = p
    }
    otaState.value = 'verifying'
    log('校验签名：Ed25519 + SHA-256 摘要…')
    await new Promise((r) => setTimeout(r, 500))
    for (let p = 65; p <= 92; p += 4) {
      await new Promise((r) => setTimeout(r, 70))
      otaProgress.value = p
    }
    otaState.value = 'applying'
    log('写入 B 分区并切换启动槽位…')
    await new Promise((r) => setTimeout(r, 600))
    otaProgress.value = 100
    firmware.value = targetFirmware.value
    targetFirmware.value = bump(targetFirmware.value)
    otaState.value = 'done'
    log(`OTA 完成：当前固件 ${firmware.value}，失败自动回滚槽位已保留`, 'ok')
  }

  function bump(v: string): string {
    const [a, b, c] = v.split('.').map((n) => parseInt(n, 10))
    return `${a}.${b}.${c + 1}`
  }

  // 模拟遥测：仅在配对后轻微抖动
  let timer: number | undefined
  function startTelemetry() {
    if (timer) return
    timer = window.setInterval(() => {
      if (!paired.value) return
      battery.value = Math.max(5, Math.min(100, battery.value + (Math.random() - 0.55) * 0.6))
      rssi.value = Math.round(-46 + (Math.random() - 0.5) * 8)
      temperature.value = Math.round((40.5 + Math.random() * 2.4) * 10) / 10
    }, 2500)
  }
  function stopTelemetry() { if (timer) { clearInterval(timer); timer = undefined } }

  const status = computed(() => (paired.value ? '已配对 · 在线' : '未配对'))
  const latencyMs = computed(() => (paired.value ? 6.8 + (Math.abs(rssi.value + 46) % 5) * 0.6 : 0))
  const uptimeMin = computed(() => (pairedAt.value ? Math.max(1, Math.round((Date.now() - pairedAt.value) / 60000)) : 0))

  return { paired, pairing, pairedAt, config, battery, rssi, temperature, firmware, targetFirmware, otaProgress, otaState, eventLog, status, latencyMs, uptimeMin, log, pair, unpair, runOta, startTelemetry, stopTelemetry }
})
