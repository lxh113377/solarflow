<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Icon } from '@/components/Icon'
import { useDeviceStore } from '@/stores/device'
import { useUiStore } from '@/stores/ui'
import { powerBudget } from '@/lib/dsp'

const router = useRouter()
const device = useDeviceStore()
const ui = useUiStore()

const form = reactive({
  name: device.config.name,
  location: device.config.location,
  endpoint: device.config.endpoint,
  transport: device.config.transport,
  channels: device.config.channels,
})
const errors = reactive<Record<string, string>>({})
const savedAt = ref(0)

function validate(): boolean {
  errors.name = form.name.trim().length < 2 ? '设备名称至少 2 个字符' : ''
  errors.location = !form.location.trim() ? '请填写部署位置' : ''
  errors.endpoint = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.local$/.test(form.endpoint) ? '' : '需为合法的 .local 主机名（如 nebula-one.local）'
  errors.channels = Number.isFinite(form.channels) && form.channels >= 4 && form.channels <= 32 ? '' : '通道数需在 4–32 之间'
  return !Object.values(errors).some(Boolean)
}
function save() {
  if (!validate()) { ui.toast('表单校验未通过，请修正标红项', 'err'); return }
  Object.assign(device.config, form)
  savedAt.value = Date.now()
  device.log(`配置已保存：${form.name} @ ${form.location}`, 'ok')
  ui.toast('设备配置已保存并持久化到 localStorage', 'ok')
}

const budget = reactive({ duty: 0.25, sampleRate: 20000, channels: 4, modelMB: 3.2, batteryWh: 12.4, targetHours: 8 })
const budgetOut = computed(() => powerBudget(budget))
const budgetMax = computed(() => Math.max(...budgetOut.value.parts.map((p) => p.mw)) * 1.25)
const otaBusy = computed(() => ['downloading', 'verifying', 'applying'].includes(device.otaState))
const otaPct = computed(() => device.otaProgress)

const bom = [
  { part: '主控 SoC', spec: '4×A78 + 4×A55，6 TOPS NPU', qty: 1, note: '异构算力，NPU 跑感知模型' },
  { part: '60 GHz FMCW 雷达前端', spec: '2T4R，1.2 GHz 扫频带宽', qty: 1, note: '距离分辨率 12.5 cm' },
  { part: 'MEMS 麦克风阵列', spec: '4 麦环形，48 kHz / 24 bit', qty: 4, note: '波束成形 + 声源定位' },
  { part: 'UWB 收发器', spec: '802.15.4z，AoA 测向', qty: 1, note: '厘米级测距与到达角' },
  { part: 'Wi-Fi 6 / BLE 5.4 模组', spec: '802.11ax + BLE 5.4', qty: 1, note: '主链路 + 低功耗广播' },
  { part: '电池', spec: '3.7 V 3350 mAh（12.4 Wh）', qty: 1, note: '目标续航 ≥ 8 h' },
  { part: '6 轴 IMU', spec: '加速度 + 陀螺仪', qty: 1, note: '姿态与运动补偿' },
  { part: 'LED 状态环', spec: '12 颗 RGB', qty: 12, note: '交互反馈' },
]

const events = computed(() => device.eventLog.slice(0, 12))
function fmtTime(t: number) { const d = new Date(t); return d.toLocaleTimeString('zh-CN', { hour12: false }) }
function onPair() {
  if (device.paired) { device.unpair(); ui.toast('已断开终端', 'warn'); return }
  device.pair().then((ok) => { if (ok) ui.toast('终端配对成功 · 现在可以执行 OTA 升级', 'ok') })
}
async function onOta() {
  if (!device.paired) { ui.toast('请先完成配对', 'warn'); return }
  await device.runOta()
  if (device.otaState === 'done') ui.toast('OTA 升级完成，已切换至新分区', 'ok')
}
function goTwin() { router.push({ path: '/twin', query: { pair: '1' } }) }
</script>

<template>
  <div class="page">
    <div class="row between" style="align-items:flex-end;flex-wrap:wrap;gap:12px">
      <div>
        <div class="kicker">DEVICE · NEBULA ONE HARDWARE CONSOLE</div>
        <h1 class="h1"><span class="grad">硬件终端控制台</span></h1>
        <p class="lede">这里是 NEBULA One 的控制面：配置、配对、遥测、固件 OTA 与功耗预算。<b class="cyan">路由守卫</b>会拦住未配对的访问 —— 没配对时进入本页会被自动引导回数字孪生完成握手。</p>
      </div>
      <div class="row">
        <button class="btn" @click="goTwin"><Icon name="cube" :size="14" /> 去数字孪生</button>
        <button class="btn btn-primary" @click="onPair"><Icon name="link" :size="14" /> {{ device.paired ? '断开配对' : '扫描并配对' }}</button>
      </div>
    </div>

    <div class="grid g4 mt-3">
      <div class="stat"><div class="v">{{ device.paired ? device.battery.toFixed(0) : '—' }}<small>%</small></div><div class="l">电池电量</div><div class="s">3.7 V / 12.4 Wh</div></div>
      <div class="stat"><div class="v">{{ device.paired ? device.rssi : '—' }}<small>dBm</small></div><div class="l">链路信号强度</div><div class="s">{{ device.config.transport.toUpperCase() }} · TLS 1.3</div></div>
      <div class="stat"><div class="v">{{ device.paired ? device.temperature.toFixed(1) : '—' }}<small>°C</small></div><div class="l">SoC 温度</div><div class="s">结温墙 85 °C</div></div>
      <div class="stat"><div class="v">{{ device.firmware }}</div><div class="l">当前固件（A/B 分区）</div><div class="s">{{ device.paired ? '已运行 ' + device.uptimeMin + ' 分钟' : '未连接' }}</div></div>
    </div>

    <div class="grid" style="grid-template-columns:minmax(0,1.2fr) minmax(300px,1fr);gap:16px;margin-top:16px">
      <div class="panel">
        <div class="panel-head"><span class="panel-title">终端配置（表单校验 + 本地持久化）</span><span class="panel-sub">CONFIG · Pinia + localStorage</span></div>
        <div class="grid g2">
          <div class="field" :class="{ err: errors.name }">
            <label>设备名称 <span class="dim tiny">必填</span></label>
            <input v-model="form.name" type="text" placeholder="例如：星枢 · 一号终端" @blur="validate" />
            <span class="msg">{{ errors.name }}</span>
          </div>
          <div class="field" :class="{ err: errors.location }">
            <label>部署位置 <span class="dim tiny">必填</span></label>
            <input v-model="form.location" type="text" placeholder="例如：主创实验室 / 工位 A" @blur="validate" />
            <span class="msg">{{ errors.location }}</span>
          </div>
          <div class="field" :class="{ err: errors.endpoint }">
            <label>mDNS 主机名 <span class="dim tiny">*.local</span></label>
            <input v-model="form.endpoint" type="text" placeholder="nebula-one.local" @blur="validate" />
            <span class="msg">{{ errors.endpoint }}</span>
          </div>
          <div class="field" :class="{ err: errors.channels }">
            <label>雷达虚拟通道数 <b>{{ form.channels }}</b></label>
            <input v-model.number="form.channels" type="number" min="4" max="32" step="4" @blur="validate" />
            <span class="msg">{{ errors.channels }}</span>
          </div>
          <div class="field" style="grid-column:1/-1">
            <label>传输链路</label>
            <div class="seg">
              <button v-for="t in (['ble','wifi','uwb'] as const)" :key="t" :class="{ on: form.transport === t }" @click="form.transport = t">{{ t.toUpperCase() }}</button>
            </div>
            <span class="hint">BLE 用于发现与低功耗保活，Wi-Fi 承载事件流与 OTA，UWB 用于高精度测距</span>
          </div>
        </div>
        <div class="row">
          <button class="btn btn-primary" @click="save"><Icon name="check" :size="14" /> 校验并保存配置</button>
          <span v-if="savedAt" class="dim tiny">已保存于 {{ fmtTime(savedAt) }}</span>
          <span v-else class="dim tiny">上次保存值：{{ device.config.name }} · {{ device.config.location }}</span>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head"><span class="panel-title">OTA 固件升级（A/B 分区）</span><span class="panel-sub">OVER THE AIR</span></div>
        <div class="between row" style="margin-bottom:10px">
          <span class="mono small">{{ device.firmware }} <span class="dim">→</span> <span class="cyan">{{ device.targetFirmware }}</span></span>
          <span class="pill" :class="device.otaState === 'done' ? 'ok' : device.otaState === 'idle' ? '' : 'gd'">{{ device.otaState === 'idle' ? '待命' : device.otaState === 'downloading' ? '下载中' : device.otaState === 'verifying' ? '校验签名' : device.otaState === 'applying' ? '写入 B 分区' : '完成' }}</span>
        </div>
        <div class="meter" :class="device.otaState === 'done' ? 'ok' : ''"><i :style="{ width: otaPct + '%' }"></i></div>
        <div class="row between mt-1"><span class="tiny mono dim">{{ otaPct }}%</span><span class="tiny dim">Ed25519 签名 · 失败自动回滚</span></div>
        <button class="btn btn-primary mt-2" style="width:100%" :disabled="!device.paired || otaBusy" @click="onOta">
          <Icon name="bolt" :size="14" /> {{ otaBusy ? '升级进行中…' : !device.paired ? '请先配对终端' : '开始 OTA 升级' }}
        </button>
        <div class="divider" style="margin:14px 0"></div>
        <div class="small muted mb-2">实时事件日志</div>
        <div class="log mono">
          <div v-if="!events.length" class="dim">尚无事件。点击「扫描并配对」开始。</div>
          <div v-for="(e, i) in events" :key="i" class="log-row">
            <span class="dim">{{ fmtTime(e.t) }}</span>
            <span :class="e.level === 'ok' ? 'ok' : e.level === 'warn' ? 'gold' : 'cyan'">{{ e.text }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="panel mt-3">
      <div class="panel-head"><span class="panel-title">功耗与续航预算模型（拖动参数看总功耗变化）</span><span class="panel-sub">POWER BUDGET · 实时计算</span></div>
      <div class="grid" style="grid-template-columns:minmax(280px,1fr) minmax(0,1.4fr);gap:20px">
        <div>
          <div class="field"><label>雷达占空比 <b>{{ (budget.duty * 100).toFixed(0) }}%</b></label><input v-model.number="budget.duty" type="range" min="0.05" max="1" step="0.05" /><span class="hint">占空比越低越省电，但会丢掉部分时间窗内的目标</span></div>
          <div class="field"><label>音频采样率 <b>{{ (budget.sampleRate / 1000).toFixed(0) }} kHz</b></label><input v-model.number="budget.sampleRate" type="range" min="8000" max="48000" step="1000" /></div>
          <div class="field"><label>麦克风通道数 <b>{{ budget.channels }}</b></label><input v-model.number="budget.channels" type="range" min="1" max="8" step="1" /></div>
          <div class="field"><label>模型体积 <b>{{ budget.modelMB.toFixed(1) }} MB</b></label><input v-model.number="budget.modelMB" type="range" min="0.5" max="12" step="0.1" /><span class="hint">INT8 3.2 MB → INT4 1.6 MB，推理功耗近似减半</span></div>
          <div class="field"><label>电池容量 <b>{{ budget.batteryWh.toFixed(1) }} Wh</b></label><input v-model.number="budget.batteryWh" type="range" min="4" max="30" step="0.2" /></div>
          <div class="field"><label>目标续航 <b>{{ budget.targetHours }} h</b></label><input v-model.number="budget.targetHours" type="range" min="2" max="24" step="1" /></div>
        </div>
        <div>
          <div class="row" style="gap:12px;margin-bottom:12px">
            <div class="stat" style="flex:1"><div class="v">{{ budgetOut.totalMw.toFixed(0) }}<small>mW</small></div><div class="l">整机平均功耗</div></div>
            <div class="stat" style="flex:1"><div class="v">{{ budgetOut.batteryLifeH.toFixed(1) }}<small>h</small></div><div class="l">预估续航</div><div class="s" :class="budgetOut.meets ? 'ok' : 'gold'">{{ budgetOut.meets ? '满足目标续航' : '低于目标 ' + budget.targetHours + ' h' }}</div></div>
            <div class="stat" style="flex:1"><div class="v">{{ budgetOut.thermalC.toFixed(1) }}<small>°C</small></div><div class="l">稳态温升估算</div></div>
          </div>
          <div class="parts">
            <div v-for="p in budgetOut.parts" :key="p.label" class="part-row">
              <span class="part-label">{{ p.label }}</span>
              <div class="part-bar"><i :style="{ width: (p.mw / budgetMax * 100) + '%', background: p.color, boxShadow: '0 0 10px ' + p.color }"></i></div>
              <span class="part-val mono">{{ p.mw.toFixed(1) }} mW</span>
            </div>
          </div>
          <p class="small muted mt-2">模型说明：SoC 主控按 120 mW 基线 + 采样率线性项估算，雷达按占空比折算，NPU 按每帧近似 MAC 量与 6 TOPS/W 有效算力折算。数值用于预算量级对比，非厂商实测。</p>
        </div>
      </div>
    </div>

    <div class="panel mt-3">
      <div class="panel-head"><span class="panel-title">NEBULA One 关键物料清单（BOM 摘要）</span><span class="panel-sub">BILL OF MATERIALS</span></div>
      <table class="table">
        <thead><tr><th>部件</th><th>关键规格</th><th class="num">数量</th><th>选型理由</th></tr></thead>
        <tbody>
          <tr v-for="b in bom" :key="b.part"><td><b>{{ b.part }}</b></td><td class="mono small">{{ b.spec }}</td><td class="num">{{ b.qty }}</td><td>{{ b.note }}</td></tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.log{max-height:190px;overflow:auto;font-size:11px;line-height:1.7;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:rgba(4,7,20,.7)}
.log-row{display:flex;gap:8px;border-bottom:1px dashed rgba(148,163,196,.1);padding:2px 0}
.parts{display:flex;flex-direction:column;gap:9px}
.part-row{display:grid;grid-template-columns:96px 1fr 84px;align-items:center;gap:10px;font-size:12.5px}
.part-label{color:var(--muted)}
.part-bar{height:8px;border-radius:99px;background:rgba(148,163,196,.12);overflow:hidden}
.part-bar i{display:block;height:100%;border-radius:99px;transition:width .25s ease}
.part-val{text-align:right;color:var(--ink)}
</style>
