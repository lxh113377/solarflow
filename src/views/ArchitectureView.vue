<script setup lang="ts">
import { computed, ref } from 'vue'
import { Icon } from '@/components/Icon'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
const layers = [
  { id: 'edge', n: '01', en: 'PERCEPTION', t: '端 · NEBULA One 感知终端', c: '#22d3ee',
    lead: '24 GHz 带宽的 60 GHz FMCW 雷达、4 麦环形阵列、6 轴 IMU 与 UWB 到达角测距。',
    pts: ['FMCW 雷达：2T4R，128 点/chirp，64 chirp/帧', '麦克风阵列：48 kHz/24 bit，波束成形 + AEC', '连接：Wi-Fi 6 / BLE 5.4 / UWB 802.15.4z', '本地兜底：断网时仍可脱机触发 12 个手势', '实时性：感知帧 40 Hz，关键链路端到端 24 ms'],
    metrics: [['40', 'Hz 感知帧率'], ['12', '个离线手势'], ['24', 'ms 端到端'], ['1.9', 'W 典型功耗']] },
  { id: 'fog', n: '02', en: 'RUNTIME', t: '边 · 星枢 OS 端侧运行时', c: '#818cf8',
    lead: '把多模态信号在 100 ms 内变成结构化事件，并把隐私数据留在设备内。',
    pts: ['信号服务：Range-Doppler FFT → CFAR → 点云聚类', '推理服务：NPU 上 INT8/INT4 量化模型，3.2 MB 权重', '事件总线：gRPC-Web 订阅，/v1/stream 单向上报', '规则引擎：手势→意图映射，支持热更新规则包', '安全：TLS 1.3 + Ed25519 固件签名 + A/B 分区'],
    metrics: [['6.3', 'ms 推理预算'], ['3.2', 'MB 模型体积'], ['24', 'KB 事件包'], ['A/B', 'OTA 分区']] },
  { id: 'cloud', n: '03', en: 'ORCHESTRATION', t: '云 · 星枢数字孪生工作台', c: '#f43f8e',
    lead: '把设备遥测、历史实验、OTA 任务与可视化放在一个 Vue 3 单页应用里。',
    pts: ['Vue 3 + Vite + Vue Router 4 + Pinia + Three.js', '9 个路由级懒加载页面，路由守卫演示设备配对闭环', 'Web Worker 处理 2D FFT，主线程保持 60 fps', '可视化：Canvas 2D 热力图 / 方向图 / 量化曲线自绘', '内容交付：可导出实验记录，作为说明书与答辩截图素材'],
    metrics: [['9', '个功能页面'], ['60', 'fps 背景目标'], ['0', '第三方 UI 框架'], ['100', '% 懒加载路由']] },
]
const active = ref('edge')
const detail = computed(() => layers.find((l) => l.id === active.value)!)
const flows = [
  { from: '雷达/麦克风', to: '去斜 + 加窗', ms: 0.8, d: 'ADC → 复数基带' },
  { from: '距离 FFT', to: '多普勒 FFT', ms: 1.4, d: '128 × 64 → RD 图' },
  { from: 'CA-CFAR', to: '点云聚类', ms: 0.9, d: '门限 + 峰值合并' },
  { from: '量化 NPU', to: '意图事件', ms: 6.3, d: 'INT8 前向 + 规则' },
  { from: '事件上传', to: '孪生渲染', ms: 2.1, d: 'gRPC-Web → Pinia' },
]
const total = flows.reduce((s, f) => s + f.ms, 0)

function downloadTopology() {
  const blob = new Blob([JSON.stringify({ project: '星枢 NEBULA', layers: layers.map(l => ({ id: l.id, title: l.t, metrics: l.metrics })), flows }, null, 2)], { type: 'application/json' })
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'nebula-topology.json'; a.click(); URL.revokeObjectURL(a.href)
  ui.toast('已导出 nebula-topology.json', 'ok')
}
</script>

<template>
  <div class="page">
    <div class="kicker">ARCHITECTURE · 端边云三层协同</div>
    <h1 class="h1"><span class="grad">一条链路，三层分工</span></h1>
    <p class="lede">端侧负责“听见与看见”，边缘负责“理解与决策”，云端负责“编排与可视化”。三层用同一套事件协议串起来，任何一层断开都能降级运行。</p>

    <div class="grid g3 mt-3">
      <button v-for="l in layers" :key="l.id" class="layer-btn panel" :class="{ on: active === l.id }" :style="{ '--lc': l.c }" @click="active = l.id">
        <div class="row between"><span class="tag">{{ l.en }}</span><span class="mono dim">{{ l.n }}</span></div>
        <h3 class="h3 mt-2">{{ l.t }}</h3>
        <p class="muted small mt-1">{{ l.lead }}</p>
      </button>
    </div>

    <div class="panel mt-2 detail">
      <div class="row between mb-2">
        <h2 class="h2" style="margin:0">{{ detail.t }}</h2>
        <span class="pill" :style="{ borderColor: detail.c, color: detail.c }"><i class="fps-dot" :style="{ background: detail.c, boxShadow: '0 0 8px ' + detail.c, marginRight: '6px' }"></i>当前详情</span>
      </div>
      <div class="grid g2">
        <ul class="bullets">
          <li v-for="p in detail.pts" :key="p">{{ p }}</li>
        </ul>
        <div class="grid g2" style="gap:10px;align-content:start">
          <div v-for="m in detail.metrics" :key="m[1]" class="stat">
            <div class="v">{{ m[0] }}</div><div class="l">{{ m[1] }}</div>
          </div>
        </div>
      </div>
    </div>

    <div class="panel mt-3">
      <div class="row between mb-2">
        <div><div class="kicker" style="margin-bottom:4px">LATENCY BUDGET</div><h2 class="h2" style="margin:0">端到端 24 ms 的时间预算</h2></div>
        <div class="row"><span class="stat" style="padding:8px 12px"><span class="v" style="font-size:18px">{{ total.toFixed(1) }}<small>ms</small></span></span><button class="btn btn-sm" @click="downloadTopology"><Icon name="book" :size="13" /> 导出拓扑 JSON</button></div>
      </div>
      <div class="flow">
        <div v-for="(f, i) in flows" :key="f.from" class="flow-step">
          <div class="flow-bar" :style="{ width: Math.max(12, f.ms / total * 100) + '%' }"></div>
          <div class="flow-meta"><b>{{ f.from }}</b><span class="dim"> → {{ f.to }}</span><span class="mono cyan" style="float:right">{{ f.ms.toFixed(1) }} ms</span></div>
          <div class="dim small">{{ f.d }}</div>
        </div>
      </div>
    </div>

    <div class="grid g2 mt-3">
      <div class="panel">
        <div class="panel-head"><span class="panel-title">关键设计决策</span><span class="panel-sub">DESIGN DECISIONS</span></div>
        <table class="table">
          <tbody>
            <tr><td><b>为什么把 FFT 放在 Web Worker</b></td><td>128×64 双维 FFT + CA-CFAR 在 16 ms 预算内完成，主线程不卡顿，背景保持 60 fps。</td></tr>
            <tr><td><b>为什么用 Pinia 存实验记录</b></td><td>跨路由共享配对状态与实验历史，并持久化到 localStorage，刷新不丢失。</td></tr>
            <tr><td><b>为什么不用 UI 框架</b></td><td>视觉系统完全自研 CSS 令牌，避免组件库“AI 模板脸”，包体更小。</td></tr>
          </tbody>
        </table>
      </div>
      <div class="panel">
        <div class="panel-head"><span class="panel-title">故障降级矩阵</span><span class="panel-sub">FAILURE MODES</span></div>
        <table class="table">
          <thead><tr><th>故障</th><th>降级行为</th><th>恢复</th></tr></thead>
          <tbody>
            <tr><td><b>云端不可达</b></td><td>端侧保留 12 个离线手势与本地规则包。</td><td>Wi-Fi 恢复后补传事件。</td></tr>
            <tr><td><b>NPU 过载</b></td><td>帧率从 40 Hz 降到 20 Hz，优先保障雷达检测。</td><td>负载下降自动恢复。</td></tr>
            <tr><td><b>OTA 校验失败</b></td><td>自动回滚到 A 分区，保留最后可用固件。</td><td>重新下发签名包。</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped>
.layer-btn{text-align:left;cursor:pointer;transition:transform .2s,border-color .2s;border:1px solid var(--line);background:linear-gradient(180deg,rgba(15,22,56,.72),rgba(8,12,32,.62))}
.layer-btn.on{border-color:var(--lc);box-shadow:0 0 0 1px var(--lc),0 16px 40px rgba(0,0,0,.4);transform:translateY(-2px)}
.layer-btn h3{color:var(--ink)}
.detail{border-left:3px solid var(--cyan)}
.bullets{display:flex;flex-direction:column;gap:9px;font-size:13.5px;color:var(--muted)}
.bullets li{position:relative;padding-left:18px}
.bullets li::before{content:'';position:absolute;left:0;top:8px;width:7px;height:7px;border-radius:2px;background:var(--cyan);transform:rotate(45deg)}
.flow{display:flex;flex-direction:column;gap:12px}
.flow-step{position:relative;padding-bottom:12px;border-bottom:1px dashed var(--line)}
.flow-step:last-child{border-bottom:none;padding-bottom:0}
.flow-bar{height:4px;border-radius:99px;background:linear-gradient(90deg,var(--cyan),var(--indigo));margin-bottom:7px;min-width:16px;box-shadow:0 0 10px rgba(34,211,238,.4)}
.flow-meta{font-size:13px}
</style>
