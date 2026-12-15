<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { Icon } from '@/components/Icon'
import { useLabStore } from '@/stores/lab'
import { useUiStore } from '@/stores/ui'
import { beamPattern, halfPowerBeamwidthDeg, synthCovariance, musicDoa, steeringVector } from '@/lib/dsp'
import { PALETTE, axes, drawFrame, fillUnder, fitCanvas, plotLine, scatter } from '@/lib/plot'

const lab = useLabStore()
const ui = useUiStore()

const n = ref(8)
const dLambda = ref(0.5)
const scan = ref(0)
const win = ref<'rect' | 'hann' | 'hamming' | 'blackman'>('hann')
const arrayCanvas = ref<HTMLCanvasElement | null>(null)
const musicCanvas = ref<HTMLCanvasElement | null>(null)
const elementsCanvas = ref<HTMLCanvasElement | null>(null)

const pattern = computed(() => beamPattern(n.value, dLambda.value, scan.value, win.value, 361))
const hp = computed(() => halfPowerBeamwidthDeg(n.value, dLambda.value, scan.value))
const grating = computed(() => dLambda.value > 1 / (1 + Math.abs(Math.sin(scan.value * Math.PI / 180))) + 1e-9)

// MUSIC DOA state
const cfg = reactive({ snr: 20, sources: 2, angleA: -22, angleB: 16, dLambda: 0.5, n: 8 })
const music = computed(() => {
  const angles = [cfg.angleA, cfg.angleB].slice(0, cfg.sources)
  const cov = synthCovariance(cfg.n, cfg.dLambda, angles, cfg.snr, 64, 7)
  return musicDoa(cov, cfg.dLambda, cfg.sources, 181)
})
const musicPeaks = computed(() => music.value.peaks)
const musicPeaksText = computed(() => musicPeaks.value.map((x) => x.toFixed(1) + '°').join(' / '))
const musicErr = computed(() => {
  const truth = [cfg.angleA, cfg.angleB].slice(0, cfg.sources).sort((a, b) => a - b)
  return musicPeaks.value.map((p, i) => Math.abs(p - (truth[i] ?? 0)))
})

function drawPattern() {
  if (!arrayCanvas.value) return
  const W = 720, H = 300
  const ctx = fitCanvas(arrayCanvas.value, W, H)
  const b = drawFrame(ctx, W, H, { l: 50, r: 16, t: 14, b: 30 })
  const { theta, db } = pattern.value
  const { xs, ys } = axes(ctx, b, { xMin: -90, xMax: 90, yMin: -50, yMax: 0, xLabel: '角度 θ / °', yLabel: '归一化增益 / dB', xTicks: 6, yTicks: 5 })
  fillUnder(ctx, xs, ys, theta, db, b.y + b.h, 'rgba(34,211,238,.22)')
  plotLine(ctx, xs, ys, theta, db, PALETTE.cyan, 1.8)
  // 扫描线
  ctx.save(); ctx.strokeStyle = 'rgba(251,191,36,.7)'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(xs(scan.value), b.y); ctx.lineTo(xs(scan.value), b.y + b.h); ctx.stroke(); ctx.restore()
  // -3dB 线
  ctx.save(); ctx.strokeStyle = 'rgba(244,63,142,.55)'; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(b.x, ys(-3)); ctx.lineTo(b.x + b.w, ys(-3)); ctx.stroke(); ctx.restore()
  // 栅瓣提示
  if (grating.value) {
    ctx.save(); ctx.fillStyle = 'rgba(251,113,133,.95)'; ctx.font = '11px ui-monospace, monospace'; ctx.fillText('⚠ d/λ 过大：出现栅瓣（空间混叠）', b.x + 10, b.y + 16); ctx.restore()
  }
}

function drawElements() {
  if (!elementsCanvas.value) return
  const W = 720, H = 200
  const ctx = fitCanvas(elementsCanvas.value, W, H)
  ctx.fillStyle = 'rgba(4,7,20,.6)'; ctx.fillRect(0, 0, W, H)
  ctx.save(); ctx.strokeStyle = PALETTE.line; ctx.strokeRect(20.5, 20.5, W - 41, H - 41)
  const cx = W / 2, cy = H / 2 + 10, span = Math.min(520, 90 + n.value * 30)
  const spacing = (span / (n.value - 1)) / (W / 2)
  // 阵元
  for (let i = 0; i < n.value; i++) {
    const x = cx - span / 2 + (span / (n.value - 1)) * i
    ctx.fillStyle = 'rgba(34,211,238,.12)'; ctx.strokeStyle = PALETTE.cyan; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.rect(x - 7, cy - 26, 14, 52); ctx.fill(); ctx.stroke()
    ctx.fillStyle = PALETTE.muted; ctx.font = '9px ui-monospace, monospace'; ctx.textAlign = 'center'
    ctx.fillText(String(i), x, cy + 42)
    // 权值幅度（窗函数）
    const wt = win.value === 'rect' ? 1 : win.value === 'hann' ? 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n.value - 1)) : win.value === 'hamming' ? 0.54 - 0.46 * Math.cos(2 * Math.PI * i / (n.value - 1)) : 0.42 - 0.5 * Math.cos(2 * Math.PI * i / (n.value - 1)) + 0.08 * Math.cos(4 * Math.PI * i / (n.value - 1))
    ctx.fillStyle = 'rgba(129,140,248,.55)'; ctx.fillRect(x - 5, cy + 22 - wt * 16, 10, wt * 16)
  }
  // 入射波前（示意）
  const rad = scan.value * Math.PI / 180
  ctx.strokeStyle = 'rgba(251,191,36,.55)'; ctx.setLineDash([6, 5]); ctx.lineWidth = 1.2
  for (let k = 0; k < 4; k++) {
    ctx.beginPath()
    ctx.moveTo(cx + (k * 46 - 80) * Math.cos(rad + Math.PI / 2) - 140 * Math.sin(rad), cy + (k * 46 - 80) * Math.sin(rad + Math.PI / 2) + 60 * Math.cos(rad))
    ctx.lineTo(cx + (k * 46 - 80) * Math.cos(rad + Math.PI / 2) + 140 * Math.sin(rad), cy + (k * 46 - 80) * Math.sin(rad + Math.PI / 2) - 60 * Math.cos(rad))
    ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.fillStyle = PALETTE.gold; ctx.font = '11px ui-monospace, monospace'; ctx.textAlign = 'left'
  ctx.fillText(`N=${n.value}  d=${dLambda.value.toFixed(2)}λ  scan=${scan.value}°  win=${win.value}`, 30, H - 30)
  void spacing
  ctx.restore()
}

function drawMusic() {
  if (!musicCanvas.value) return
  const W = 720, H = 280
  const ctx = fitCanvas(musicCanvas.value, W, H)
  const b = drawFrame(ctx, W, H, { l: 50, r: 16, t: 14, b: 30 })
  const m = music.value
  const { xs, ys } = axes(ctx, b, { xMin: -90, xMax: 90, yMin: -40, yMax: 0, xLabel: '角度 θ / °', yLabel: 'MUSIC 谱 / dB', xTicks: 6, yTicks: 4 })
  fillUnder(ctx, xs, ys, m.theta, m.spectrumDb, b.y + b.h, 'rgba(129,140,248,.25)')
  plotLine(ctx, xs, ys, m.theta, m.spectrumDb, PALETTE.indigo, 1.8)
  for (const p of m.peaks) {
    ctx.save(); ctx.strokeStyle = 'rgba(251,191,36,.85)'; ctx.beginPath(); ctx.moveTo(xs(p), b.y); ctx.lineTo(xs(p), b.y + b.h); ctx.stroke()
    ctx.fillStyle = PALETTE.gold; ctx.font = '11px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.fillText(p.toFixed(1) + '°', xs(p), b.y + 12); ctx.restore()
  }
  // 真值
  const truth = [cfg.angleA, cfg.angleB].slice(0, cfg.sources)
  for (const t of truth) { ctx.save(); ctx.strokeStyle = 'rgba(52,211,153,.7)'; ctx.setLineDash([9, 5]); ctx.beginPath(); ctx.moveTo(xs(t), b.y); ctx.lineTo(xs(t), b.y + b.h); ctx.stroke(); ctx.restore() }
}

function redraw() { drawPattern(); drawElements() }
watch([n, dLambda, scan, win], redraw)

onMounted(() => {
  redraw()
  drawMusic()
})
watch(music, () => drawMusic())

function saveRun() {
  lab.addBeam({ t: Date.now(), n: n.value, angle: scan.value, mode: win.value, peak: 0, alias: grating.value ? 1 : 0 })
  ui.toast('波束实验已保存（Pinia → localStorage）', 'ok')
}

const hpText = computed(() => `${hp.value.toFixed(1)}°`)
const snr = computed(() => cfg.snr)
</script>

<template>
  <div class="page">
    <div class="kicker">BEAMFORMING · ARRAY SIGNAL PROCESSING</div>
    <h1 class="h1"><span class="grad">阵列波束成形与 DOA</span></h1>
    <p class="lede">8 个全向天线按半波长间距排成均匀线阵（ULA），每个阵元乘一个权值再加起来，就能把“耳朵”转向指定方向。拖动参数看方向图怎么变，再用 MUSIC 做超分辨到达角估计。</p>

    <div class="grid g4 mt-3">
      <div class="stat"><div class="v">{{ hpText }}</div><div class="l">−3 dB 主瓣宽度</div><div class="s">N={{ n }} · d={{ dLambda.toFixed(2) }}λ</div></div>
      <div class="stat"><div class="v">{{ grating ? '有栅瓣' : '无栅瓣' }}</div><div class="l">空间混叠检查</div><div class="s">d/λ < 1/(1+|sinθ₀|)</div></div>
      <div class="stat"><div class="v">{{ win }}</div><div class="l">当前窗函数（旁瓣抑制）</div><div class="s">rect / hann / hamming / blackman</div></div>
      <div class="stat"><div class="v">{{ musicPeaksText }}</div><div class="l">MUSIC 估计到达角</div><div class="s">真值 {{ [cfg.angleA, cfg.angleB].slice(0, cfg.sources).join('° / ') }}°</div></div>
    </div>

    <div class="grid" style="grid-template-columns:minmax(0,1.55fr) minmax(300px,1fr);gap:16px;margin-top:16px">
      <div class="panel">
        <div class="panel-head"><span class="panel-title">阵列方向图（Array Factor）</span><span class="panel-sub">dB · 361 采样点</span></div>
        <div class="canvas-wrap"><canvas ref="arrayCanvas" style="width:100%"></canvas></div>
        <div class="legend mt-1"><span><i style="background:#22d3ee"></i>方向图</span><span><i style="background:#fbbf24"></i>扫描角</span><span><i style="background:#f43f8e"></i>−3 dB 线</span><span class="dim">虚线 = 栅瓣阈值检查</span></div>
      </div>
      <div class="panel">
        <div class="panel-head"><span class="panel-title">相控参数</span><span class="panel-sub">PHASED ARRAY</span></div>
        <div class="field"><label>阵元数 N <b>{{ n }}</b></label><input v-model.number="n" type="range" min="4" max="16" step="1" /><span class="hint">N 越大主瓣越窄，但成本与功耗线性增加</span></div>
        <div class="field"><label>阵元间距 d/λ <b>{{ dLambda.toFixed(2) }}</b></label><input v-model.number="dLambda" type="range" min="0.3" max="1.2" step="0.02" /><span class="hint">超过 0.5λ 旁瓣抬高；≥ 1λ 出现栅瓣</span></div>
        <div class="field"><label>波束扫描角 θ₀ <b>{{ scan }}°</b></label><input v-model.number="scan" type="range" min="-60" max="60" step="1" /><span class="hint">通过改变每个阵元的移相量实现电子扫描</span></div>
        <div class="field"><label>窗函数 <b>{{ win }}</b></label>
          <div class="seg"><button v-for="w in ['rect','hann','hamming','blackman']" :key="w" :class="{ on: win === w }" @click="win = w as any">{{ w }}</button></div>
          <span class="hint">加窗压低旁瓣，代价是主瓣变宽</span>
        </div>
        <div class="row mt-2"><button class="btn btn-sm" @click="saveRun"><Icon name="book" :size="13" /> 保存本组参数</button><span class="dim tiny">已存 {{ lab.state.beamRuns.length }} 条</span></div>
      </div>
    </div>

    <div class="grid g2 mt-3">
      <div class="panel">
        <div class="panel-head"><span class="panel-title">8 阵元 ULA 结构示意</span><span class="panel-sub">ARRAY GEOMETRY</span></div>
        <div class="canvas-wrap"><canvas ref="elementsCanvas" style="width:100%"></canvas></div>
        <p class="small muted mt-1">每个蓝色方块是一个天线阵元，底部紫色条表示该阵元的加权幅度；黄色虚线是入射平面波的方向示意。</p>
      </div>
      <div class="panel">
        <div class="panel-head"><span class="panel-title">MUSIC 超分辨到达角估计</span><span class="panel-sub">MULTIPLE SIGNAL CLASSIFICATION</span></div>
        <div class="canvas-wrap"><canvas ref="musicCanvas" style="width:100%"></canvas></div>
        <div class="legend mt-1"><span><i style="background:#818cf8"></i>MUSIC 伪谱</span><span><i style="background:#fbbf24"></i>估计峰</span><span><i style="background:#34d399"></i>真值角度（虚线）</span></div>
      </div>
    </div>

    <div class="grid g2 mt-3">
      <div class="panel">
        <div class="panel-head"><span class="panel-title">MUSIC 实验参数</span><span class="panel-sub">SUPER-RESOLUTION</span></div>
        <div class="field"><label>信源数 K <b>{{ cfg.sources }}</b></label><input v-model.number="cfg.sources" type="range" min="1" max="3" step="1" /><span class="hint">1 或 2 个信源；3 个时需增大阵元数</span></div>
        <div class="field"><label>信噪比 SNR <b>{{ cfg.snr }} dB</b></label><input v-model.number="cfg.snr" type="range" min="0" max="40" step="1" /><span class="hint">噪声子空间特征值越低，谱峰越尖锐</span></div>
        <div class="field"><label>信源 A 角度 <b>{{ cfg.angleA }}°</b></label><input v-model.number="cfg.angleA" type="range" min="-70" max="70" step="1" /></div>
        <div class="field" v-if="cfg.sources >= 2"><label>信源 B 角度 <b>{{ cfg.angleB }}°</b></label><input v-model.number="cfg.angleB" type="range" min="-70" max="70" step="1" /></div>
        <div class="row"><span class="pill" :class="musicErr.every(e => e < 2) ? 'ok' : 'mg'">估计误差：{{ musicErr.map(e => e.toFixed(1) + '°').join(' / ') }}</span></div>
      </div>
      <div class="panel">
        <div class="panel-head"><span class="panel-title">MUSIC 的三句话原理</span><span class="panel-sub">HOW IT WORKS</span></div>
        <ol class="ol">
          <li><b>算协方差：</b>R = Σ a(θₖ)a(θₖ)ᴴ + σ²I，维度 N×N（本例 8×8）。</li>
          <li><b>分特征子空间：</b>对 R 做特征分解，前 K 个特征值对应信号子空间，其余 N−K 个对应噪声子空间。</li>
          <li><b>搜峰：</b>扫一遍 θ 得到伪谱 P(θ) = 1 / ‖Eₙᴴa(θ)‖²，峰值位置就是 DOA 估计；两个相距很近的信源也能分开。</li>
        </ol>
        <div class="code mt-2"><span class="c">// 特征分解在本页由 Hermitian → 2N×2N 实对称 Jacobi 完成</span>
<span class="k">const</span> { values, vectors } = hermitianEigen(cov)
<span class="k">const</span> P = 1 / (aᴴ · En · Enᴴ · a)   <span class="c">// En = 噪声子空间</span></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ol{display:flex;flex-direction:column;gap:10px;font-size:13.5px;color:var(--muted);padding-left:18px;list-style:decimal}
.ol b{color:var(--ink)}
</style>
