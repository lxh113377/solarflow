<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Icon } from '@/components/Icon'
import { useLabStore } from '@/stores/lab'
import { useDeviceStore } from '@/stores/device'
import { useUiStore } from '@/stores/ui'
import { TEAM } from '@/lib/team'

const router = useRouter()
const lab = useLabStore()
const device = useDeviceStore()
const ui = useUiStore()

const typed = ref('')
const full = '端边云协同的具身智能交互系统'
let typeTimer: number | undefined

const pillars = [
  { k: '感知', en: 'SENSE', icon: 'radar', txt: '60 GHz FMCW 雷达 + 4 麦阵列，24 GHz 级带宽发射，120° 视场内的距离/速度/方位/语音四模态原始信号。', to: '/radar', cta: '进入雷达 DSP' },
  { k: '认知', en: 'THINK', icon: 'chip', txt: '端侧 NPU 以 INT8/INT4 权重跑 3.2 MB 感知模型，逐通道量化把 4-bit 精度损失压到可接受区间。', to: '/npu', cta: '打开量化实验室' },
  { k: '交互', en: 'ACT', icon: 'cube', txt: 'Three.js 数字孪生把遥测映射为可视脉冲，60 fps 星野背景在所有页面保持一致的空间感。', to: '/twin', cta: '查看数字孪生' },
]

const stats = [
  { v: '60', u: 'GHz', l: 'FMCW 雷达载频', s: '1.2 GHz 扫频带宽' },
  { v: '128', u: 'FFT', l: '每 chirp 采样点', s: '64 chirp × 2D FFT' },
  { v: '6.3', u: 'ms', l: '端到端推理预算', s: '感知 → 决策 → 渲染' },
  { v: '60', u: 'fps', l: '全站背景帧率目标', s: 'DPR 上限 + 自适应降级' },
]

const routeCards = computed(() => [
  { to: '/radar', t: '雷达 DSP 实验台', d: '真 FFT + 2D CA-CFAR，可拖动的距离-多普勒热力图', tag: 'SIGNAL', n: '01' },
  { to: '/beamforming', t: '阵列波束成形', d: '8 阵元 ULA 方向图、栅瓣警示与 MUSIC 超分辨 DOA', tag: 'ARRAY', n: '02' },
  { to: '/npu', t: '端侧量化实验室', d: 'INT8/INT4 对称量化、逐通道 SQNR 与推理成本模型', tag: 'QUANT', n: '03' },
  { to: '/twin', t: '数字孪生工作台', d: '程序化 Three.js 终端模型 + 热点 + 拆解动画 + 实时遥测', tag: 'TWIN', n: '04' },
])

const team = TEAM

onMounted(() => {
  let i = 0
  typeTimer = window.setInterval(() => {
    i++
    typed.value = full.slice(0, i)
    if (i >= full.length) window.clearInterval(typeTimer)
  }, 55)
})

function go(to: string) { router.push(to) }
function quickPair() {
  if (device.paired) { device.unpair(); ui.toast('已断开终端配对', 'warn'); return }
  device.pair().then((ok) => { if (ok) ui.toast('NEBULA One 已配对 · 打开硬件控制台试试 OTA', 'ok') })
}
</script>

<template>
  <div class="page">
    <section class="hero">
      <div class="kicker">NEBULA · EMBODIED INTELLIGENCE SYSTEM</div>
      <h1 class="h1"><span class="grad">星枢 NEBULA</span><br /><span style="font-size:.56em;font-weight:600;color:var(--ink)">端边云协同的具身智能交互系统</span></h1>
      <p class="lede">
        从 60 GHz 雷达回波到 60 fps 数字孪生 —— 一个把<strong>信号处理、端侧量化推理、前端工程化</strong>串成闭环的可交互作品。
        <span class="mono cyan">{{ typed }}<span class="caret">▍</span></span>
      </p>
      <div class="row mt-3">
        <button class="btn btn-primary" @click="go('/radar')"><Icon name="play" :size="15" /> 开始交互体验</button>
        <button class="btn" @click="go('/architecture')"><Icon name="layers" :size="15" /> 端边云架构</button>
        <button class="btn" @click="go('/about')"><Icon name="id" :size="15" /> 关于团队</button>
      </div>
      <div class="hero-orb" aria-hidden="true">
        <div class="orb-ring r1"></div><div class="orb-ring r2"></div><div class="orb-ring r3"></div>
        <div class="orb-core"></div>
      </div>
    </section>

    <section class="grid g4 mt-4">
      <div v-for="s in stats" :key="s.l" class="stat reveal">
        <div class="v">{{ s.v }}<small>{{ s.u }}</small></div>
        <div class="l">{{ s.l }}</div>
        <div class="s">{{ s.s }}</div>
      </div>
    </section>

    <section class="mt-4">
      <div class="kicker">THREE PILLARS</div>
      <h2 class="h2">感知 → 认知 → 交互，一条完整链路</h2>
      <div class="grid g3 mt-2">
        <article v-for="(p, i) in pillars" :key="p.k" class="panel pillar">
          <div class="pillar-no mono">0{{ i + 1 }} / {{ p.en }}</div>
          <div class="pillar-ic"><Icon :name="p.icon" :size="26" /></div>
          <h3 class="h3">{{ p.k }}</h3>
          <p class="muted small mt-1" style="min-height:72px">{{ p.txt }}</p>
          <button class="btn btn-sm mt-2" @click="go(p.to)">{{ p.cta }} <Icon name="arrow" :size="13" /></button>
        </article>
      </div>
    </section>

    <section class="mt-4">
      <div class="row between">
        <div>
          <div class="kicker">EXPLORE THE LAB</div>
          <h2 class="h2">9 个路由，4 个可动手的算法实验室</h2>
        </div>
        <button class="btn btn-sm" @click="ui.paletteOpen = true"><kbd>Ctrl</kbd><kbd>K</kbd> 打开命令面板</button>
      </div>
      <div class="grid g2 mt-2">
        <article v-for="r in routeCards" :key="r.to" class="panel route-card" @click="go(r.to)">
          <div class="row between">
            <span class="tag">{{ r.tag }}</span>
            <span class="mono dim">{{ r.n }}</span>
          </div>
          <h3 class="h3 mt-2">{{ r.t }}</h3>
          <p class="muted small mt-1">{{ r.d }}</p>
          <div class="row mt-2"><span class="cyan small">进入 →</span></div>
        </article>
      </div>
    </section>

    <section class="mt-4">
      <div class="panel" style="padding:24px">
        <div class="row between" style="align-items:flex-start;gap:24px">
          <div style="flex:1;min-width:240px">
            <div class="kicker">QUICK START · 60 秒体验路径</div>
            <h2 class="h2">三步走完一个完整业务闭环</h2>
            <ol class="steps">
              <li><b>① 配对终端</b> —— 点击下方按钮或进入数字孪生，完成 BLE/Wi-Fi 扫描握手。</li>
              <li><b>② 运行一次实验</b> —— 在雷达 / 波束成形 / 量化实验室里拖动参数并保存记录。</li>
              <li><b>③ 触发 OTA 升级</b> —— 配对后进入「硬件终端」页，执行 A/B 分区固件升级并观察进度。</li>
            </ol>
            <div class="row mt-2">
              <button class="btn" :class="{ 'btn-primary': !device.paired }" @click="quickPair"><Icon name="bolt" :size="15" /> {{ device.paired ? '断开终端' : '一键扫描并配对' }}</button>
              <button class="btn" @click="go('/device')" :disabled="!device.paired"><Icon name="cpu" :size="15" /> 打开硬件终端</button>
              <span class="pill" :class="device.paired ? 'ok' : ''"><i class="fps-dot" :class="device.paired ? '' : 'warn'" style="display:inline-block;margin-right:6px"></i>{{ device.status }}</span>
            </div>
          </div>
          <div class="quick-meta">
            <div class="stat"><div class="v">{{ lab.totalRuns }}<small>次</small></div><div class="l">本次实验记录（Pinia + localStorage）</div></div>
            <div class="stat"><div class="v">{{ ui.fps }}<small>fps</small></div><div class="l">背景引擎当前帧率（60 目标）</div></div>
          </div>
        </div>
      </div>
    </section>

    <section class="mt-4" id="team">
      <div class="panel team-card">
        <div class="row between">
          <div>
            <div class="kicker">TEAM · 作品编号 15</div>
            <h2 class="h2" style="margin-bottom:4px">{{ team.name }} <span class="dim small" style="font-weight:400;margin-left:8px">{{ team.className }}</span></h2>
            <p class="muted small">独立完成 · 前端工程 / 信号处理 / 硬件建模 / 文档与演示</p>
          </div>
          <div class="team-id">
            <div class="tag">{{ team.index }}</div>
            <div class="mono cyan" style="font-size:13px;margin-top:6px">{{ team.studentId }}</div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hero{position:relative;padding:38px 0 10px;min-height:330px}
.caret{display:inline-block;color:var(--cyan);animation:blink 1s steps(1) infinite}
@keyframes blink{50%{opacity:0}}
.hero-orb{position:absolute;right:4%;top:10%;width:280px;height:280px;pointer-events:none}
.orb-ring{position:absolute;inset:0;border-radius:50%;border:1px solid rgba(34,211,238,.35);animation:spin 26s linear infinite}
.orb-ring.r2{inset:18%;border-color:rgba(129,140,248,.45);animation-duration:18s;animation-direction:reverse;border-style:dashed}
.orb-ring.r3{inset:36%;border-color:rgba(244,63,142,.5);animation-duration:11s}
.orb-core{position:absolute;inset:44%;border-radius:50%;background:radial-gradient(circle at 35% 35%,#a5f3fc,#22d3ee 45%,#0e7490 75%,#050816);box-shadow:0 0 40px rgba(34,211,238,.65),0 0 120px rgba(34,211,238,.25)}
@keyframes spin{to{transform:rotate(360deg)}}
.pillar{display:flex;flex-direction:column;transition:transform .25s ease,border-color .25s}
.pillar:hover{transform:translateY(-4px);border-color:rgba(34,211,238,.4)}
.pillar-no{font-size:11px;letter-spacing:.14em;color:var(--dim);margin-bottom:10px}
.pillar-ic{width:52px;height:52px;border-radius:14px;display:flex;align-items:center;justify-content:center;color:var(--cyan);background:rgba(34,211,238,.1);border:1px solid rgba(34,211,238,.3);margin-bottom:12px}
.route-card{cursor:pointer;transition:transform .22s,border-color .22s}
.route-card:hover{transform:translateY(-3px);border-color:rgba(34,211,238,.45)}
.steps{padding-left:0;counter-reset:none;color:var(--muted);font-size:13.5px;line-height:1.9;margin:6px 0 0}
.steps li{list-style:none}
.steps b{color:var(--ink)}
.quick-meta{display:flex;flex-direction:column;gap:12px;width:260px}
.team-card{padding:22px 24px}
.team-id{text-align:right}
@media (max-width:900px){.hero-orb{display:none}.quick-meta{width:100%}}
</style>
