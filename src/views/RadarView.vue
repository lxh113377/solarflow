<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { Icon } from '@/components/Icon'
import { useLabStore } from '@/stores/lab'
import { useUiStore } from '@/stores/ui'
import { caCfar2D, db, defaultRadarConfig, lambdaOf, maxRange, maxVelocity, rangeDoppler, rangeResolution, synthRadarFrame, velocityResolution, type CfarResult, type RadarTarget, type RangeDoppler } from '@/lib/dsp'
import { PALETTE, axes, drawFrame, fillUnder, fitCanvas, heatColor, plotLine, scatter } from '@/lib/plot'

const lab = useLabStore()
const ui = useUiStore()

const cfg = computed(() => defaultRadarConfig())
const rMin = rangeResolution(cfg.value), rMax = maxRange(cfg.value)
const vMax = maxVelocity(cfg.value), vRes = velocityResolution(cfg.value)

interface Param { id: string; label: string; unit: string; min: number; max: number; step: number; value: number; hint: string }
const params = reactive<Param[]>([
  { id: 'noise', label: '噪声标准差', unit: '', min: 0, max: 0.12, step: 0.005, value: 0.02, hint: '复高斯白噪声幅度，0 = 无噪' },
  { id: 'chirps', label: 'chirp 数', unit: '帧', min: 32, max: 128, step: 32, value: 64, hint: '多普勒维 FFT 点数（慢时间）' },
  { id: 'guard', label: 'CFAR 保护单元', unit: 'bin', min: 1, max: 4, step: 1, value: 2, hint: '目标左右保护带宽，防止能量泄漏' },
  { id: 'train', label: 'CFAR 参考单元', unit: 'bin', min: 3, max: 10, step: 1, value: 6, hint: '噪声统计样本数，越大越稳但越慢' },
])
const pVal = (id: string) => params.find((p) => p.id === id)!.value

function radarCfg() {
  return { ...cfg.value, chirps: pVal('chirps') }
}

function run() {
  const c = radarCfg()
  const targets: RadarTarget[] = [
    ...targetsList.value.filter((t) => t.on).map((t) => ({ range: t.range, velocity: t.velocity, amp: t.amp })),
  ]
  const { iq, ns, nc } = synthRadarFrame(c, targets, pVal('noise'), seed.value)
  return { rd: rangeDoppler(c, iq, ns, nc), ns, nc }
}

const seed = ref(123)
const targetsList = ref([
  { name: 'α · 行人（迎面）', range: 2.25, velocity: 1.6, amp: 1.0, on: true, c: '#22d3ee' },
  { name: 'β · 骑行者（远离）', range: 5.1, velocity: -1.8, amp: 0.62, on: true, c: '#f43f8e' },
  { name: 'γ · 静止障碍物', range: 3.4, velocity: 0.0, amp: 0.42, on: false, c: '#fbbf24' },
])

const busy = ref(false)
const elapsed = ref(0)
let rdRef: RangeDoppler | null = null
let cfarRef: CfarResult | null = null
const detections = ref(0)
const detList = ref<{ r: number; v: number; mag: number }[]>([])
const rdCanvas = ref<HTMLCanvasElement | null>(null)
const rangeCanvas = ref<HTMLCanvasElement | null>(null)
const detectedCanvas = ref<HTMLCanvasElement | null>(null)
const hover = reactive({ on: false, r: -1, v: 0, x: 0, y: 0, dbv: 0 })
const pulses = ref<{ r: number; v: number }[]>([])

function drawAll() {
  if (!rdRef || !rdCanvas.value) return
  const c = radarCfg()
  const box = { x: 52, y: 14, w: 0, h: 0 }
  const W = 720, H = 330
  const ctx = fitCanvas(rdCanvas.value, W, H)
  const b = drawFrame(ctx, W, H, { l: 52, r: 16, t: 18, b: 34 })
  const rd = rdRef
  const cols = rd.cols, rows = rd.rows
  const rMaxDisp = rMax * 0.62
  const cMax = Math.min(cols, Math.round((rMaxDisp / rd.rangeAxis[cols - 1]) * cols))
  // 热力图（每个 bin 一个像素，放大绘制）
  const cw = b.w / cMax, ch = b.h / rows
  const lo = -62, hi = -12
  for (let d = 0; d < rows; d++) {
    // 把负多普勒放左半边，零多普勒居中
    const dShift = d < rows / 2 ? d + rows / 2 : d - rows / 2
    const yy = b.y + (dShift / rows) * b.h
    for (let r = 0; r < cMax; r++) {
      const t = Math.max(0, Math.min(1, (rd.rd[d][r] - lo) / (hi - lo)))
      const [cr, cg, cb] = heatColor(t)
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`
      ctx.fillRect(b.x + r * cw, yy, cw + 0.6, ch + 0.6)
    }
  }
  // CFAR 门限图：被检测的 bin 画白色描边小框
  if (cfarRef) {
    for (const det of cfarRef.detected) {
      const dShift = det.d < rows / 2 ? det.d + rows / 2 : det.d - rows / 2
      const x = b.x + det.r * cw, y = b.y + dShift * ch
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.strokeRect(x - 1, y - 1, cw + 2, ch + 2)
      ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.arc(x + cw / 2, y + ch / 2, 2.2, 0, Math.PI * 2); ctx.fill()
    }
  }
  // 坐标轴
  ctx.save(); ctx.font = '10px ui-monospace, monospace'; ctx.fillStyle = PALETTE.muted; ctx.strokeStyle = PALETTE.line
  const xt = 6
  for (let i = 0; i <= xt; i++) {
    const rv = (i / xt) * rMaxDisp
    const x = b.x + (rv / rMaxDisp) * b.w
    ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, b.y + b.h); ctx.lineTo(Math.round(x) + 0.5, b.y + b.h + 5); ctx.stroke()
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(rv.toFixed(1), x, b.y + b.h + 7)
  }
  const yt = [-vMax, -vMax / 2, 0, vMax / 2, vMax]
  for (const vv of yt) {
    const d = vv < 0 ? rows + Math.round((vv / vMax) * (rows / 2)) : Math.round((vv / vMax) * (rows / 2))
    const y = b.y + (d / rows) * b.h
    ctx.beginPath(); ctx.moveTo(b.x - 5, Math.round(y) + 0.5); ctx.lineTo(b.x, Math.round(y) + 0.5); ctx.stroke()
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(vv.toFixed(1), b.x - 8, y)
  }
  ctx.textAlign = 'right'; ctx.fillStyle = PALETTE.cyan; ctx.fillText('距离 / m →', b.x + b.w, b.y + b.h + 22)
  ctx.textAlign = 'left'; ctx.fillText('速度 / (m/s) ↑', 6, 5)
  ctx.restore()

  // 距离剖面（对多普勒维取最大值）
  drawRangeProfile()
  drawDetected()
}

function drawRangeProfile() {
  if (!rdRef || !rangeCanvas.value) return
  const W = 720, H = 190
  const ctx = fitCanvas(rangeCanvas.value, W, H)
  const b = drawFrame(ctx, W, H, { l: 52, r: 16, t: 14, b: 30 })
  const rd = rdRef
  const rMaxDisp = rMax * 0.62
  const cMax = Math.min(rd.cols, Math.round((rMaxDisp / rd.rangeAxis[rd.cols - 1]) * rd.cols))
  const prof = new Float64Array(cMax)
  for (let r = 0; r < cMax; r++) { let m = -140; for (let d = 0; d < rd.rows; d++) if (rd.rd[d][r] > m) m = rd.rd[d][r]; prof[r] = m }
  const { xs, ys } = axes(ctx, b, { xMin: 0, xMax: rMaxDisp, yMin: -80, yMax: 0, xLabel: '距离 / m', yLabel: '幅度 / dB', xTicks: 6, yTicks: 4 })
  const xr = Array.from({ length: cMax }, (_, i) => rd.rangeAxis[i])
  fillUnder(ctx, xs, ys, xr, prof, b.y + b.h, 'rgba(34,211,238,.28)')
  plotLine(ctx, xs, ys, xr, prof, PALETTE.cyan, 1.5)
  if (cfarRef) {
    for (const det of cfarRef.detected) {
      const rv = rd.rangeAxis[det.r]
      if (rv > rMaxDisp) continue
      const x = xs(rv)
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x, b.y); ctx.lineTo(x, b.y + b.h); ctx.stroke(); ctx.restore()
    }
  }
}

function drawDetected() {
  if (!detectedCanvas.value) return
  const W = 720, H = 150
  const ctx = fitCanvas(detectedCanvas.value, W, H)
  ctx.fillStyle = 'rgba(4,7,20,.6)'; ctx.fillRect(0, 0, W, H)
  ctx.save(); ctx.font = '10px ui-monospace, monospace'; ctx.fillStyle = PALETTE.muted
  ctx.fillText('CFAR 检测点（自动聚类后）', 14, 16)
  if (rdRef) {
    const rd = rdRef
    const xOf = (r: number) => 60 + (r / (rMax * 0.62)) * (W - 90)
    const yOf = (v: number) => 36 + (1 - (v + vMax) / (2 * vMax)) * (H - 56)
    ctx.strokeStyle = 'rgba(148,163,196,.2)'; ctx.strokeRect(52.5, 26.5, W - 70, H - 44)
    ctx.beginPath(); ctx.strokeStyle = 'rgba(148,163,196,.25)'; ctx.setLineDash([4, 4]); ctx.moveTo(52, yOf(0)); ctx.lineTo(W - 18, yOf(0)); ctx.stroke(); ctx.setLineDash([])
    for (const d of detList.value) {
      ctx.fillStyle = PALETTE.gold; ctx.beginPath(); ctx.arc(xOf(d.r), yOf(d.v), 4.5, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#fff'; ctx.font = '10px ui-monospace, monospace'
      ctx.fillText(`r=${d.r.toFixed(2)}m v=${d.v.toFixed(1)}m/s`, xOf(d.r) + 8, yOf(d.v) + 3)
    }
    void rd
  }
  ctx.restore()
}

function compute() {
  busy.value = true
  const t0 = performance.now()
  // 让“计算中”反馈真实渲染一帧
  requestAnimationFrame(() => {
    try {
      const res = run()
      rdRef = res.rd
      cfarRef = caCfar2D(res.rd.rd, res.rd.rows, res.rd.cols, pVal('guard'), pVal('train'), 1e-4)
      detections.value = cfarRef.detected.length
      detList.value = cfarRef.detected.map((d) => ({ r: res.rd.rangeAxis[d.r], v: res.rd.velAxis[d.d], mag: d.mag })).slice(0, 8)
      elapsed.value = performance.now() - t0
      drawAll()
    } catch (e) {
      ui.toast('计算失败：' + (e as Error).message, 'err')
    } finally {
      busy.value = false
    }
  })
}

function saveRun() {
  lab.addRadar({ t: Date.now(), targets: detections.value, maxRange: rMax, cfar: `G${pVal('guard')}/T${pVal('train')}`, noise: pVal('noise') })
  ui.toast('已保存到实验记录（localStorage）', 'ok')
}

function onMove(e: MouseEvent) {
  if (!rdRef || !rdCanvas.value) return
  const rect = rdCanvas.value.getBoundingClientRect()
  const sx = 720 / rect.width
  const x = (e.clientX - rect.left) * sx, y = (e.clientY - rect.top) * sx
  const b = { x: 52, y: 18, w: 652, h: 278 }
  if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) { hover.on = false; return }
  const cols = rdRef.cols, rows = rdRef.rows
  const rMaxDisp = rMax * 0.62
  const cMax = Math.min(cols, Math.round((rMaxDisp / rdRef.rangeAxis[cols - 1]) * cols))
  const r = Math.min(cMax - 1, Math.floor(((x - b.x) / b.w) * cMax))
  const dShift = Math.min(rows - 1, Math.floor(((y - b.y) / b.h) * rows))
  const d = dShift >= rows / 2 ? dShift - rows / 2 : dShift + rows / 2
  hover.on = true; hover.r = rdRef.rangeAxis[r]; hover.v = rdRef.velAxis[d]; hover.dbv = rdRef.rd[d][r]
  hover.x = Math.min(560, x + 14); hover.y = Math.max(28, y - 8)
}

let debounce: number | undefined
watch([() => pVal('noise'), () => pVal('chirps'), () => pVal('guard'), () => pVal('train'), () => targetsList.value.map(t => t.on).join(), seed], () => {
  window.clearTimeout(debounce); debounce = window.setTimeout(compute, 160)
}, { deep: true })

onMounted(() => { compute() })
onBeforeUnmount(() => window.clearTimeout(debounce))

// 静态公式说明
const formulas = [
  { k: '距离分辨率', v: 'ΔR = c / (2B)', s: `c=299792458, B=${cfg.value.bandwidth / 1e9} GHz → ΔR = ${rMin.toFixed(3)} m` },
  { k: '最大不模糊距离', v: 'Rmax = fs·c / (2S)', s: `fs=${(cfg.value.sampleRate / 1e6).toFixed(2)} MHz, S=${(cfg.value.slope / 1e12).toFixed(1)} THz/s → ${rMax.toFixed(2)} m` },
  { k: '多普勒速度分辨率', v: 'Δv = λ / (2·Nc·Tc)', s: `λ=${(lambdaOf(cfg.value) * 1000).toFixed(2)} mm, Nc=${pVal('chirps')} → Δv = ${vRes.toFixed(3)} m/s` },
  { k: '最大速度', v: 'vmax = λ / (4·Tc)', s: `vmax = ±${vMax.toFixed(2)} m/s（无模糊测速范围）` },
]
</script>

<template>
  <div class="page">
    <div class="row between" style="align-items:flex-end;flex-wrap:wrap;gap:12px">
      <div>
        <div class="kicker">RADAR LAB · SIGNAL PROCESSING</div>
        <h1 class="h1"><span class="grad">雷达 DSP 实验台</span></h1>
        <p class="lede">60 GHz FMCW 雷达的单帧信号链在这里完整跑一遍：<b class="cyan">去斜 → 加窗 → 距离 FFT → 多普勒 FFT → 2D CA-CFAR</b>。全部计算在你的浏览器里实时完成，不是贴图。</p>
      </div>
      <div class="row">
        <button class="btn" @click="seed += 7919; ui.toast('已重新生成随机噪声种子', 'info')"><Icon name="reset" :size="14" /> 换一组噪声</button>
        <button class="btn btn-primary" :disabled="busy" @click="compute"><Icon name="play" :size="14" /> {{ busy ? '计算中…' : '重新计算' }}</button>
      </div>
    </div>

    <div class="grid g4 mt-3">
      <div class="stat"><div class="v">{{ rMin.toFixed(2) }}<small>m</small></div><div class="l">距离分辨率 c/2B</div><div class="s">B = {{ (cfg.bandwidth / 1e9).toFixed(1) }} GHz</div></div>
      <div class="stat"><div class="v">{{ rMax.toFixed(1) }}<small>m</small></div><div class="l">最大不模糊距离</div><div class="s">fs = {{ (cfg.sampleRate / 1e6).toFixed(2) }} MHz</div></div>
      <div class="stat"><div class="v">±{{ vMax.toFixed(1) }}<small>m/s</small></div><div class="l">最大速度</div><div class="s">λ = {{ (lambdaOf(cfg) * 1000).toFixed(2) }} mm</div></div>
      <div class="stat"><div class="v">{{ elapsed.toFixed(1) }}<small>ms</small></div><div class="l">本帧实际计算耗时</div><div class="s">检测到 {{ detections }} 个点 · {{ pVal('chirps') }} chirp</div></div>
    </div>

    <div class="grid" style="grid-template-columns:minmax(0,1.55fr) minmax(300px,1fr);gap:16px;margin-top:16px">
      <div class="panel">
        <div class="panel-head">
          <span class="panel-title">距离-多普勒热力图（Range-Doppler MAP）</span>
          <span class="panel-sub">dB scale · {{ pVal('chirps') }} chirp × {{ cfg.samplesPerChirp }} sample</span>
        </div>
        <div class="canvas-wrap" style="background:#040716">
          <canvas ref="rdCanvas" @mousemove="onMove" @mouseleave="hover.on = false" style="cursor:crosshair;width:100%"></canvas>
          <div v-if="hover.on" class="tooltip" :style="{ left: hover.x + 'px', top: hover.y + 'px' }">
            <div><b>距离</b> {{ hover.r.toFixed(2) }} m</div>
            <div><b>速度</b> {{ hover.v.toFixed(2) }} m/s</div>
            <div><b>幅度</b> {{ hover.dbv.toFixed(1) }} dB</div>
          </div>
        </div>
        <div class="legend mt-1">
          <span><i style="background:#0d285a"></i>噪声底</span><span><i style="background:#16d3ee"></i>中等回波</span><span><i style="background:#fbbf24"></i>强回波</span><span><i style="background:#f43f8e"></i>饱和</span><span><i style="background:#fff"></i>白框 = CFAR 检测</span>
          <span class="dim">速度轴已做 fftshift，零多普勒位于中线</span>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head"><span class="panel-title">信号参数</span><span class="panel-sub">CONTROLS</span></div>
        <div v-for="p in params" :key="p.id" class="field">
          <label>{{ p.label }} <b>{{ p.value }}{{ p.unit }}</b></label>
          <input v-model.number="p.value" type="range" :min="p.min" :max="p.max" :step="p.step" />
          <span class="hint">{{ p.hint }}</span>
        </div>
        <div class="divider" style="margin:14px 0"></div>
        <div class="small muted" style="margin-bottom:8px">目标列表（点击开关）</div>
        <div v-for="t in targetsList" :key="t.name" class="target-row" :class="{ on: t.on }" @click="t.on = !t.on">
          <span class="dot" :style="{ background: t.c, boxShadow: '0 0 8px ' + t.c }"></span>
          <div style="flex:1">
            <div class="small">{{ t.name }}</div>
            <div class="dim tiny mono">R={{ t.range.toFixed(2) }} m · v={{ t.velocity.toFixed(1) }} m/s · A={{ t.amp }}</div>
          </div>
          <span class="tag" :style="t.on ? { borderColor: t.c, color: t.c } : {}">{{ t.on ? 'ON' : 'OFF' }}</span>
        </div>
        <div class="row mt-2">
          <button class="btn btn-sm" @click="saveRun"><Icon name="book" :size="13" /> 保存本次实验</button>
          <span class="dim tiny">已存 {{ lab.state.radarRuns.length }} 条</span>
        </div>
      </div>
    </div>

    <div class="grid g2 mt-3">
      <div class="panel">
        <div class="panel-head"><span class="panel-title">距离剖面（多普勒维取最大）</span><span class="panel-sub">RANGE PROFILE</span></div>
        <div class="canvas-wrap"><canvas ref="rangeCanvas" style="width:100%"></canvas></div>
        <p class="small muted mt-1">虚线是 CFAR 检出点的距离位置。峰值越尖锐、噪声底越平，说明距离分辨率与信噪比越好。</p>
      </div>
      <div class="panel">
        <div class="panel-head"><span class="panel-title">检出点散点（距离 × 速度）</span><span class="panel-sub">DETECTIONS</span></div>
        <div class="canvas-wrap"><canvas ref="detectedCanvas" style="width:100%"></canvas></div>
        <p class="small muted mt-1">CFAR 只保留局部极大并对邻近重复检测做了非极大值抑制；把目标关掉或提高噪声，看看检出数如何变化。</p>
      </div>
    </div>

    <div class="grid g2 mt-3">
      <div class="panel">
        <div class="panel-head"><span class="panel-title">关键公式与现场数值</span><span class="panel-sub">FORMULAS</span></div>
        <table class="table">
          <tbody>
            <tr v-for="f in formulas" :key="f.k"><td><b>{{ f.k }}</b><div class="tiny dim mt-1">{{ f.s }}</div></td><td class="mono cyan">{{ f.v }}</td></tr>
          </tbody>
        </table>
      </div>
      <div class="panel">
        <div class="panel-head"><span class="panel-title">CFAR 为什么用 CA（单元平均）</span><span class="panel-sub">ALGORITHM NOTES</span></div>
        <div class="code"><span class="c">// 每个待测单元周围的环形参考窗</span>
<span class="k">const</span> N = (2*(T+G)+1)² − (2G+1)²;   <span class="c">// 参考单元总数</span>
<span class="k">const</span> alpha = N * (Pfa^(-1/N) − 1);   <span class="c">// 门限因子</span>
<span class="k">const</span> th = alpha * mean(noise);        <span class="c">// 噪声均值</span>
<span class="k">if</span> (power &gt; th) detect();              <span class="c">// 超门限即检出</span></div>
        <p class="small muted mt-2">本页用积分图把每个 bin 的参考窗求和做到 O(1)，整帧 128×64 的 CFAR 只需几毫秒；Pfa 固定 10⁻⁴，保护单元与参考单元可在左侧调节。</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tooltip{position:absolute;z-index:5;pointer-events:none;padding:7px 10px;border-radius:9px;background:rgba(4,8,24,.94);border:1px solid rgba(34,211,238,.45);font-size:11.5px;line-height:1.55;font-family:var(--mono);box-shadow:0 8px 24px rgba(0,0,0,.5);white-space:nowrap}
.tooltip b{color:var(--cyan);font-weight:500}
.target-row{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;border:1px solid var(--line);margin-bottom:8px;cursor:pointer;transition:.18s;opacity:.55}
.target-row.on{opacity:1;border-color:rgba(34,211,238,.3);background:rgba(34,211,238,.05)}
.target-row:hover{border-color:rgba(34,211,238,.55)}
.dot{width:9px;height:9px;border-radius:50%;flex:none}
</style>
