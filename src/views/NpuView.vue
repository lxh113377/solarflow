<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Icon } from '@/components/Icon'
import { useLabStore } from '@/stores/lab'
import { useUiStore } from '@/stores/ui'
import { mulberry32, quantizePerChannel, quantizeSymmetric, quantizedLayerError, synthWeights, type QuantResult } from '@/lib/dsp'
import { PALETTE, axes, drawFrame, fitCanvas, plotLine } from '@/lib/plot'

const lab = useLabStore()
const ui = useUiStore()

const bits = ref(4)
const mode = ref<'symmetric' | 'per-channel'>('per-channel')
const outlier = ref(3)
const canvas = ref<HTMLCanvasElement | null>(null)
const curveCanvas = ref<HTMLCanvasElement | null>(null)
const heatCanvas = ref<HTMLCanvasElement | null>(null)
const elapsed = ref(0)
const busy = ref(false)

const CHANNELS = 8, K = 64
const weights = computed(() => synthWeights(CHANNELS, K, outlier.value ? [0, 3, 7] : [], 42))
const bitsSet = [8, 4, 2]

interface Summary { bits: number; sqnr: number; rel: number; cos: number; sizeMB: number; levels: number }
const summaries = ref<Summary[]>([])

function compute() {
  busy.value = true
  requestAnimationFrame(() => {
    const t0 = performance.now()
    const w = weights.value
    const out: Summary[] = []
    const rng = mulberry32(99)
    const x = new Float64Array(K)
    for (let i = 0; i < K; i++) x[i] = rng() * 2 - 1
    for (const b of bitsSet) {
      const q = mode.value === 'symmetric' ? quantizeSymmetric(w, b) : quantizePerChannel(w, CHANNELS, K, b)
      const sq = (q as QuantResult).sqnrDb ?? (q as { sqnrDb: number }).sqnrDb
      const le = quantizedLayerError(x, w, CHANNELS, K, b, mode.value === 'per-channel')
      out.push({ bits: b, sqnr: sq, rel: le.relError, cos: le.cosSim, sizeMB: 3.2 * b / 8, levels: 2 ** (b - 1) - 1 })
    }
    summaries.value = out
    elapsed.value = performance.now() - t0
    drawAll()
    busy.value = false
  })
}

function drawAll() {
  drawHistogram()
  drawCurve()
  drawHeat()
}

function drawHistogram() {
  if (!canvas.value) return
  const W = 720, H = 290
  const ctx = fitCanvas(canvas.value, W, H)
  const b = drawFrame(ctx, W, H, { l: 46, r: 16, t: 14, b: 30 })
  const w = weights.value
  const q = quantizeSymmetric(w, bits.value)
  // 取第一个通道（可能有离群值）与一个正常通道拼起来画
  const bins = 60
  const lo = Math.min(...q.deq, ...w), hi = Math.max(...q.deq, ...w)
  const bw = (hi - lo) / bins || 1
  const hist = new Float64Array(bins), histQ = new Float64Array(bins)
  for (let i = 0; i < w.length; i++) {
    hist[Math.min(bins - 1, Math.floor((w[i] - lo) / bw))]++
    histQ[Math.min(bins - 1, Math.floor((q.deq[i] - lo) / bw))]++
  }
  const hmax = Math.max(...hist, ...histQ)
  const { xs, ys } = axes(ctx, b, { xMin: lo, xMax: hi, yMin: 0, yMax: hmax * 1.1, xLabel: '权重值', yLabel: '频数', xTicks: 6, yTicks: 4 })
  for (let i = 0; i < bins; i++) {
    const x = xs(lo + i * bw), x2 = xs(lo + (i + 1) * bw)
    ctx.fillStyle = 'rgba(34,211,238,.35)'; ctx.fillRect(x, ys(hist[i]), Math.max(1, x2 - x - 0.5), b.y + b.h - ys(hist[i]))
    if (histQ[i]) { ctx.fillStyle = 'rgba(251,191,36,.85)'; ctx.fillRect(x, ys(histQ[i]), Math.max(1, x2 - x - 0.5), Math.max(1.5, (b.y + b.h - ys(histQ[i])) * 0.55)) }
  }
  // 量化台阶
  ctx.save(); ctx.fillStyle = PALETTE.muted; ctx.font = '10px ui-monospace, monospace'
  ctx.fillText(`${bits.value}-bit · ${2 ** (bits.value - 1) - 1} 个正台阶 · scale=${q.scale.toFixed(4)}`, b.x + 8, b.y + 12)
  ctx.fillStyle = PALETTE.cyan; ctx.fillRect(b.x + 8, b.y + 22, 10, 6); ctx.fillStyle = PALETTE.muted; ctx.fillText('原始权重', b.x + 22, b.y + 29)
  ctx.fillStyle = PALETTE.gold; ctx.fillRect(b.x + 92, b.y + 22, 10, 6); ctx.fillStyle = PALETTE.muted; ctx.fillText('量化后', b.x + 106, b.y + 29)
  ctx.restore()
}

function drawCurve() {
  if (!curveCanvas.value) return
  const W = 720, H = 260
  const ctx = fitCanvas(curveCanvas.value, W, H)
  const b = drawFrame(ctx, W, H, { l: 50, r: 16, t: 14, b: 30 })
  const s = summaries.value
  const { xs, ys } = axes(ctx, b, { xMin: 1, xMax: 8.5, yMin: 0, yMax: 50, xLabel: '位宽 / bit', yLabel: 'SQNR / dB', xTicks: 4, yTicks: 5 })
  plotLine(ctx, xs, ys, s.map(d => d.bits), s.map(d => d.sqnr), PALETTE.cyan, 1.8)
  plotLine(ctx, xs, ys, s.map(d => d.bits), s.map(d => d.sqnr), PALETTE.cyan)
  for (const d of s) {
    ctx.save(); ctx.fillStyle = PALETTE.gold; ctx.beginPath(); ctx.arc(xs(d.bits), ys(d.sqnr), 4, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#fff'; ctx.font = '11px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.fillText(d.sqnr.toFixed(1), xs(d.bits), ys(d.sqnr) - 9); ctx.restore()
  }
  // 理论 6.02b+1.76 参考线
  ctx.save(); ctx.strokeStyle = 'rgba(244,63,142,.6)'; ctx.setLineDash([5, 4]); ctx.beginPath()
  for (let bb = 2; bb <= 8; bb += 0.5) { const y = ys(Math.min(50, 6.02 * bb + 1.76)); const x = xs(bb); bb === 2 ? ctx.moveTo(x, y) : ctx.lineTo(x, y) }
  ctx.stroke(); ctx.fillStyle = 'rgba(244,63,142,.9)'; ctx.font = '10px ui-monospace, monospace'; ctx.fillText('理论 6.02b+1.76 dB', b.x + b.w - 150, b.y + 16); ctx.restore()
  void W
}

function drawHeat() {
  if (!heatCanvas.value) return
  const W = 720, H = 220
  const ctx = fitCanvas(heatCanvas.value, W, H)
  ctx.fillStyle = 'rgba(4,7,20,.6)'; ctx.fillRect(0, 0, W, H)
  const w = weights.value
  const cell = Math.min(10, (W - 130) / K)
  const x0 = 92, y0 = 26
  // 每个通道一行，5 点 × 64 列
  const per = Math.max(1, Math.floor(K / 5))
  const cw = (W - x0 - 20) / per
  const ch = (H - y0 - 20) / CHANNELS
  for (let c = 0; c < CHANNELS; c++) {
    ctx.fillStyle = PALETTE.muted; ctx.font = '9px ui-monospace, monospace'; ctx.textAlign = 'right'; ctx.fillText('ch' + c, x0 - 6, y0 + c * ch + ch / 2 + 3)
    let maxAbs = 0
    for (let i = 0; i < K; i++) maxAbs = Math.max(maxAbs, Math.abs(w[c * K + i]))
    for (let i = 0; i < per; i++) {
      let mx = 0
      for (let j = 0; j < 5; j++) mx = Math.max(mx, Math.abs(w[c * K + i * 5 + j]))
      const t = mx / maxAbs
      const r = Math.round(10 + t * 234), g = Math.round(20 + t * 40), b2 = Math.round(80 + t * 140)
      ctx.fillStyle = `rgb(${Math.min(255, r)},${Math.min(255, g)},${Math.min(255, b2)})`
      ctx.fillRect(x0 + i * cw, y0 + c * ch, cw - 1.2, ch - 1.6)
    }
  }
  ctx.fillStyle = PALETTE.muted; ctx.font = '10px ui-monospace, monospace'; ctx.textAlign = 'left'
  ctx.fillText('逐通道权重热力（5 点最大值）—— 离群通道 ch0 / ch3 / ch7 更亮', x0, 14)
  void cell
}

function saveRun() {
  const s = summaries.value.find(d => d.bits === bits.value)
  if (!s) return
  lab.addQuant({ t: Date.now(), bits: bits.value, channels: CHANNELS, ratio: mode.value === 'per-channel' ? 1 : 0, acc: s.sqnr })
  ui.toast(`已保存 ${bits.value}-bit · SQNR ${s.sqnr.toFixed(2)} dB`, 'ok')
}

let t: number | undefined
watch([bits, mode, outlier], () => { window.clearTimeout(t); t = window.setTimeout(compute, 120) })
onMounted(() => compute())
onBeforeUnmount(() => window.clearTimeout(t))

const cur = computed(() => summaries.value.find(d => d.bits === bits.value))
const winner = computed(() => summaries.value.find(d => d.bits === 4))
const modelMB = computed(() => (3.2 * bits.value / 8).toFixed(1))
const speedup = computed(() => (16 / bits.value).toFixed(1))
const theory = computed(() => 6.02 * bits.value + 1.76)
</script>

<template>
  <div class="page">
    <div class="kicker">NPU QUANT · ON-DEVICE INFERENCE</div>
    <h1 class="h1"><span class="grad">端侧量化实验室</span></h1>
    <p class="lede">FP32 权重太大、太慢，端侧 NPU 跑不动。把 32 位浮点压成 <b class="cyan">INT8 / INT4</b>，体积缩小 4–8 倍、矩阵乘吞吐翻倍；代价是精度下降。这一页让你亲眼看到误差从哪里来、怎么用逐通道量化把损失压回去。</p>

    <div class="grid g4 mt-3">
      <div class="stat"><div class="v">{{ cur?.sqnr.toFixed(2) ?? '—' }}<small>dB</small></div><div class="l">当前 SQNR（信噪比）</div><div class="s">{{ bits }}-bit {{ mode === 'per-channel' ? '逐通道' : '对称' }} · 理论 {{ theory.toFixed(1) }} dB</div></div>
      <div class="stat"><div class="v">{{ modelMB }}<small>MB</small></div><div class="l">压缩后模型体积</div><div class="s">原始 FP32 3.2 MB → {{ (bits / 8 * 100).toFixed(0) }}%</div></div>
      <div class="stat"><div class="v">{{ speedup }}<small>×</small></div><div class="l">相对 INT16 的理论吞吐</div><div class="s">INT8 为 2×，INT4 为 4×</div></div>
      <div class="stat"><div class="v">{{ elapsed.toFixed(1) }}<small>ms</small></div><div class="l">本页量化计算耗时</div><div class="s">8 通道 × 64 权重 × 3 位宽</div></div>
    </div>

    <div class="grid" style="grid-template-columns:minmax(0,1.55fr) minmax(300px,1fr);gap:16px;margin-top:16px">
      <div class="panel">
        <div class="panel-head"><span class="panel-title">权重分布直方图：原始 vs 量化后</span><span class="panel-sub">HISTOGRAM</span></div>
        <div class="canvas-wrap"><canvas ref="canvas" style="width:100%"></canvas></div>
        <div class="legend mt-1"><span><i style="background:#22d3ee"></i>原始 FP32 权重</span><span><i style="background:#fbbf24"></i>对称量化后（台阶状）</span><span class="dim">离群通道（ch0/3/7）会把全局 scale 撑大</span></div>
      </div>
      <div class="panel">
        <div class="panel-head"><span class="panel-title">量化选项</span><span class="panel-sub">CONFIG</span></div>
        <div class="field"><label>位宽 <b>{{ bits }}-bit</b></label>
          <div class="seg"><button v-for="b in bitsSet" :key="b" :class="{ on: bits === b }" @click="bits = b">{{ b }}-bit</button></div>
          <span class="hint">INT8 精度损失较小；INT4 体积最小；2-bit 基本不可用（对比看）</span>
        </div>
        <div class="field"><label>量化粒度 <b>{{ mode === 'per-channel' ? '逐通道' : '全局' }}</b></label>
          <div class="seg"><button :class="{ on: mode === 'symmetric' }" @click="mode = 'symmetric'">对称（全局）</button><button :class="{ on: mode === 'per-channel' }" @click="mode = 'per-channel'">逐通道（per-channel）</button></div>
          <span class="hint">每个输出通道单独算 scale，能显著减小离群通道的量化误差</span>
        </div>
        <div class="field"><label>是否包含离群通道 <b>{{ outlier ? '是' : '否' }}</b></label>
          <div class="seg"><button :class="{ on: outlier === 1 }" @click="outlier = 1">包含</button><button :class="{ on: outlier === 0 }" @click="outlier = 0">移除</button></div>
          <span class="hint">打开看看第 0/3/7 通道的离群权重会让全局 scale 如何失控</span>
        </div>
        <div class="divider" style="margin:12px 0"></div>
        <table class="table">
          <thead><tr><th>位宽</th><th class="num">SQNR</th><th class="num">相对误差</th></tr></thead>
          <tbody>
            <tr v-for="s in summaries" :key="s.bits"><td><b>{{ s.bits }}-bit</b></td><td class="num">{{ s.sqnr.toFixed(2) }} dB</td><td class="num">{{ (s.rel * 100).toFixed(2) }}%</td></tr>
          </tbody>
        </table>
        <div class="row mt-2"><button class="btn btn-sm" @click="saveRun"><Icon name="book" :size="13" /> 保存本次结果</button><span class="dim tiny">已存 {{ lab.state.quantRuns.length }} 条</span></div>
      </div>
    </div>

    <div class="grid g2 mt-3">
      <div class="panel">
        <div class="panel-head"><span class="panel-title">SQNR 随位宽变化</span><span class="panel-sub">BIT-WIDTH vs PRECISION</span></div>
        <div class="canvas-wrap"><canvas ref="curveCanvas" style="width:100%"></canvas></div>
        <p class="small muted mt-1">每降 1 bit，SQNR 大约掉 6 dB —— 这就是著名的“6 dB/bit”规则。逐通道量化能把 4-bit 的曲线整体抬高几个 dB。</p>
      </div>
      <div class="panel">
        <div class="panel-head"><span class="panel-title">逐通道权重热力图</span><span class="panel-sub">PER-CHANNEL OUTLIERS</span></div>
        <div class="canvas-wrap"><canvas ref="heatCanvas" style="width:100%"></canvas></div>
        <p class="small muted mt-1">颜色越亮表示该通道的权重绝对值越大。离群通道（0/3/7）的峰值会把全局 scale 拉大，导致正常通道被量化得“太粗”。</p>
      </div>
    </div>

    <div class="panel mt-3">
      <div class="panel-head"><span class="panel-title">为什么是端侧的“生死线”</span><span class="panel-sub">ROOFLINE &amp; DEPLOYMENT</span></div>
      <div class="grid g3">
        <div><h3 class="h3">体积</h3><p class="small muted mt-1">3.2 MB 模型压到 INT8 只剩 0.8 MB，能塞进 SoC 的 2 MB 片上 SRAM，避免每次推理都访问外部 DDR 带来的延迟与功耗。</p></div>
        <div><h3 class="h3">带宽</h3><p class="small muted mt-1">端侧推理是典型的内存受限（memory-bound）负载：权重读取的字节数减半，推理延迟几乎线性下降。本页右上的 2× / 4× 就是这一趋势的理论上界。</p></div>
        <div><h3 class="h3">精度</h3><p class="small muted mt-1">INT8 通常只掉 0.1–0.5 个百分点的任务精度；4-bit 配合逐通道量化与 QAT 才可用。2-bit 不行——上面的 SQNR 曲线已经说明问题。</p></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.seg{flex-wrap:wrap}
</style>
