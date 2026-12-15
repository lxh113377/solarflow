import { defineStore } from 'pinia'
import { reactive, ref, watch } from 'vue'

export interface DeviceConfig {
  name: string; location: string; endpoint: string
  inverterKw: number; batteryKwh: number; strategy: 'self' | 'tou'
}

const STORAGE_KEY = 'solarflow.device.v1'
const PAIR_KEY = 'solarflow.device.pair.v1'

function defaultConfig(): DeviceConfig {
  return { name: '驭光 · 屋顶逆变器', location: '江苏 · 苏州 · 3 号楼顶', endpoint: 'solarflow-home.local', inverterKw: 10, batteryKwh: 10.24, strategy: 'tou' }
}
function loadConfig(): DeviceConfig {
  try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) return { ...defaultConfig(), ...JSON.parse(raw) } } catch { /* ignore */ }
  return defaultConfig()
}
function loadPair(): { paired: boolean; pairedAt: number | null } {
  try { const raw = localStorage.getItem(PAIR_KEY); if (raw) { const p = JSON.parse(raw); return { paired: !!p.paired, pairedAt: p.pairedAt ?? null } } } catch { /* ignore */ }
  return { paired: false, pairedAt: null }
}

export const useDeviceStore = defineStore('device', () => {
  const boot = loadPair()
  const paired = ref(boot.paired)
  const pairing = ref(false)
  const pairedAt = ref<number | null>(boot.pairedAt)
  const config = reactive<DeviceConfig>(loadConfig())
  const battery = ref(76)
  const rssi = ref(-52)
  const temperature = ref(38.4)
  const firmware = ref('1.8.2')
  const targetFirmware = ref('1.8.3')
  const otaProgress = ref(0)
  const otaState = ref<'idle' | 'downloading' | 'verifying' | 'applying' | 'done' | 'error'>('idle')
  const eventLog = ref<{ t: number; text: string; level: 'info' | 'ok' | 'warn' }[]>([])
  const uptimeMin = ref(0)
  let timer: number | undefined

  watch(config, (c) => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(c)) } catch { /* ignore */ } }, { deep: true })
  watch([paired, pairedAt], ([p, at]) => { try { localStorage.setItem(PAIR_KEY, JSON.stringify({ paired: p, pairedAt: at })) } catch { /* ignore */ } })

  function log(text: string, level: 'info' | 'ok' | 'warn' = 'info') {
    eventLog.value.unshift({ t: Date.now(), text, level })
    if (eventLog.value.length > 60) eventLog.value.pop()
  }

  async function pair(): Promise<boolean> {
    if (pairing.value) return false
    pairing.value = true
    log('正在扫描屋顶逆变器（Wi-Fi 广播 + 蓝牙）…')
    await new Promise((r) => setTimeout(r, 600))
    log(`发现 ${config.name} · 信号 ${rssi.value} dBm · 固件 ${firmware.value}`)
    await new Promise((r) => setTimeout(r, 500))
    paired.value = true; pairedAt.value = Date.now(); pairing.value = false
    log('已建立 TLS 会话，开始接收遥测', 'ok')
    return true
  }
  function unpair() {
    paired.value = false; pairedAt.value = null
    log('已断开连接', 'warn')
  }
  async function runOta() {
    if (!paired.value) return
    otaState.value = 'downloading'; otaProgress.value = 0
    log(`开始下载固件 ${targetFirmware.value}（约 1.9 MB）`)
    for (let i = 1; i <= 28; i++) { await new Promise((r) => setTimeout(r, 70)); otaProgress.value = Math.min(55, Math.round(i * 2)); }
    otaState.value = 'verifying'; log('校验 Ed25519 签名 …')
    await new Promise((r) => setTimeout(r, 500))
    otaState.value = 'applying'; otaProgress.value = 60
    log('写入备用分区 B …')
    for (let i = 1; i <= 20; i++) { await new Promise((r) => setTimeout(r, 70)); otaProgress.value = Math.min(99, 60 + Math.round(i * 2)); }
    await new Promise((r) => setTimeout(r, 400))
    otaProgress.value = 100; otaState.value = 'done'
    firmware.value = targetFirmware.value
    targetFirmware.value = bump(targetFirmware.value)
    log(`升级完成，当前固件 ${firmware.value}；失败会自动回滚`, 'ok')
  }
  function bump(v: string): string { const p = v.split('.').map(Number); p[2] += 1; return p.join('.') }
  function resetOta() { otaState.value = 'idle'; otaProgress.value = 0 }

  function startTelemetry() {
    if (timer) return
    timer = window.setInterval(() => {
      if (!paired.value) return
      uptimeMin.value += 1
      rssi.value = Math.max(-70, Math.min(-38, rssi.value + Math.round((Math.random() - 0.5) * 2)))
      temperature.value = Math.max(28, Math.min(52, temperature.value + (Math.random() - 0.5) * 0.4))
      battery.value = Math.max(20, Math.min(98, battery.value + (Math.random() - 0.5) * 0.6))
    }, 1500)
  }
  return { paired, pairing, pairedAt, config, battery, rssi, temperature, firmware, targetFirmware, otaProgress, otaState, eventLog, uptimeMin, log, pair, unpair, runOta, resetOta, startTelemetry }
})
