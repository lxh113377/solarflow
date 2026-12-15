<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import PageHead from '@/components/PageHead.vue'
import { useLabStore } from '@/stores/lab'
import { useUiStore } from '@/stores/ui'
import { Icon } from '@/components/Icon'
import { fit, axes, line, dot, bar, C } from '@/lib/chart'
import { MODULES, ivCurve, ivSummary, mpptPerturbObserve, solarAt, simulateDay, dispatchSelf, dispatchDP, priceCurve, PRICE_PRESETS, BATTERY, cycleLifeOfDod, financeSim, type FinanceResult } from '@/lib/solar'

const lab = useLabStore()
const ui = useUiStore()
const tab = ref<'iv' | 'mppt' | 'dispatch' | 'finance'>('iv')
const tabs = [
  { id: 'iv', t: 'I-V 曲线', e: 'I-V CURVE', d: '光照与温度如何移动功率点' },
  { id: 'mppt', t: 'MPPT 追踪', e: 'PERTURB & OBSERVE', d: '扰动观察法找最大功率点' },
  { id: 'dispatch', t: '峰谷调度', e: 'DISPATCH DP', d: '自我消纳 vs 峰谷套利' },
  { id: 'finance', t: '收益与回收期', e: 'FINANCE', d: '一年算下来省多少、几年回本' },
] as const

/* ---------- 1. I-V ---------- */
const iv = reactive({ panel: 1, g: 800, tc: 45 })
const ivMod = computed(() => MODULES[iv.panel] ?? MODULES[0])
const ivCurvePts = computed(() => ivCurve(ivMod.value, iv.g, iv.tc, 200))
const ivSum = computed(() => ivSummary(ivMod.value, iv.g, iv.tc))
const ivRef = computed(() => ivSummary(ivMod.value, 1000, 25))
const ivCanvas = ref<HTMLCanvasElement | null>(null)
function drawIv() {
  const cv = ivCanvas.value; if (!cv) return
  const W = cv.clientWidth, H = 300; const ctx = fit(cv, W, H)
  const m = ivMod.value; const s = ivSum.value; const pts = ivCurvePts.value
  const vmax = Math.max(m.voc * 1.05, 1), imax = Math.max(m.isc * 1.08, 1), pmax = Math.max(m.pMaxW * 1.15, 1)
  const b: any = { x: 52, y: 14, w: W - 70, h: H - 60 }
  const ax = axes(ctx, b, 0, vmax, 0, Math.max(imax, pmax / 40), '电压 V', '', 6, 4, (v) => v.toFixed(0) + 'V')
  // power on right scale mapped to same box (normalized to pmax)
  const pmaxLocal = Math.max(...pts.map((p) => p.p))
  const yP = (p: number) => b.y + b.h - (p / (pmaxLocal * 1.15)) * b.h
  ctx.save(); ctx.fillStyle = C.gold; ctx.font = '10px ui-monospace'; ctx.fillText('P (W) · 右轴', b.x + b.w - 80, b.y + 2); ctx.restore()
  line(ctx, ax.xs, (v) => ax.ys(v), pts.map((p, i) => [p.v, p.i + (pmaxLocal > 0 ? 0 : 0)] as [number, number]).map((p, i) => [pts[i].v, pts[i].i] as [number, number]), C.cyan, 2)
  line(ctx, ax.xs, yP, pts.map((p) => [p.v, p.p] as [number, number]), C.gold, 2)
  // MPP dot
  dot(ctx, ax.xs(s.vmp), ax.ys(s.imp), 4, C.ember); dot(ctx, ax.xs(s.vmp), yP(s.pmax), 4, C.ember)
}
/* ---------- 2. MPPT ---------- */
const mp = reactive({ g: 700, tc: 42, steps: 26, dv: 0.02 })
const mpMod = computed(() => MODULES[1])
const mpSum = computed(() => ivSummary(mpMod.value, mp.g, mp.tc))
const mpTrace = computed(() => mpptPerturbObserve(mpMod.value, mp.g, mp.tc, 0.78, mp.dv, mp.steps))
const mpFin = computed(() => { const t = mpTrace.value; const last = t[t.length - 1].p; return { best: mpSum.value.pmax, pct: last / Math.max(1e-9, mpSum.value.pmax) } })
const mpCanvas = ref<HTMLCanvasElement | null>(null)
function drawMp() {
  const cv = mpCanvas.value; if (!cv) return
  const W = cv.clientWidth, H = 280; const ctx = fit(cv, W, H)
  const tr = mpTrace.value; const m = mpMod.value; const curve = ivCurve(m, mp.g, mp.tc, 160)
  const vmax = Math.max(m.voc * 1.02, 1), pmax = Math.max(m.pMaxW, 1) * 1.1
  const b = { x: 52, y: 14, w: W - 70, h: H - 56 }
  const ax = axes(ctx, b, 0, vmax, 0, pmax, '电压 V', '功率 W', 6, 4, (v) => v.toFixed(0), (v) => v.toFixed(0))
  line(ctx, ax.xs, ax.ys, curve.map((p) => [p.v, p.p] as [number, number]), C.cyan, 1.4, [4, 4])
  line(ctx, ax.xs, ax.ys, tr.map((s) => [s.v, s.p] as [number, number]), C.ember, 1.8)
  tr.forEach((s, i) => { const x = ax.xs(s.v), y = ax.ys(s.p); dot(ctx, x, y, i === tr.length - 1 ? 4 : 2.2, i === tr.length - 1 ? C.gold : C.ember) })
  ctx.save(); ctx.fillStyle = C.gold; ctx.font = '10px ui-monospace'; ctx.fillText('红色折线 = 扰动观察法每一步的 电压×功率', b.x + 8, b.y + 12); ctx.restore()
}
/* ---------- 3. dispatch ---------- */
const dp = reactive({ preset: 'js' as keyof typeof PRICE_PRESETS, batteryKWh: 10.24, pMaxW: 5000, strategy: 'tou' as 'self' | 'tou', evMode: 'night' as 'none' | 'night' | 'evening', loadKWh: 18, panels: 18, dayOfYear: 172 })
const day = computed(() => simulateDay({ lat: 31.3, dayOfYear: dp.dayOfYear, panels: dp.panels, mod: MODULES[1], tiltDeg: 25, azimuthDeg: 180, clearness: 0.82, ambientC: 22 + Math.cos((dp.dayOfYear - 172) / 365 * 2 * Math.PI) * 10, inverterKW: 10, loadKWh: dp.loadKWh, evMode: dp.evMode }))
const prices = computed(() => priceCurve(dp.preset, 'tou'))
const dispNone = computed(() => dispatchSelf({ pvW: day.value.pvW, loadW: day.value.loadW, prices: prices.value, capacityKWh: 0, pMaxW: dp.pMaxW, socMin: 0.1, socMax: 0.95, soc0: 0.5, effC: 0.96, effD: 0.96, degCost: 0 }))
const dispRes = computed(() => { const d = { pvW: day.value.pvW, loadW: day.value.loadW, prices: prices.value, capacityKWh: dp.batteryKWh, pMaxW: dp.pMaxW, socMin: 0.1, socMax: 0.95, soc0: 0.5, effC: 0.96, effD: 0.96, degCost: dp.strategy === 'tou' ? 0.10 : 0.06 }; return dp.strategy === 'tou' ? dispatchDP(d, 61, 13) : dispatchSelf(d) })
const dispSaving = computed(() => dispNone.value.cost - dispRes.value.cost)
const dispCanvas = ref<HTMLCanvasElement | null>(null)
function drawDp() {
  const cv = dispCanvas.value; if (!cv) return
  const W = cv.clientWidth, H = 330; const ctx = fit(cv, W, H)
  const d = day.value; const r = dispRes.value
  const pv = d.pvW.map((v) => v / 1000), ld = d.loadW.map((v) => v / 1000), pr = prices.value
  const g = r.gridW.map((v) => v / 1000)
  const maxY = Math.max(4, ...pv, ...ld, ...g.map(Math.abs)) * 1.15
  const b = { x: 52, y: 14, w: W - 70, h: H - 60 }
  const ax = axes(ctx, b, 0, 23, -maxY, maxY, '小时', 'kW', 8, 4, (v) => Math.round(v) + 'h', (v) => v.toFixed(1))
  // price strip at bottom (0 line area)
  const bw = b.w / 24
  for (let h = 0; h < 24; h++) { const x = b.x + h * bw; const t = (pr[h] - 0.25) / (1.05 - 0.25); bar(ctx, x + 1, b.y, bw - 2, 20, `rgba(255,${Math.round(140 - t * 90)},${Math.round(60 - t * 40)},0.22)`) }
  // areas
  const ptsPv: [number, number][] = pv.map((v, h) => [h, v]); const ptsLd: [number, number][] = ld.map((v, h) => [h, v])
  ctx.save(); ctx.globalAlpha = .28; ctx.fillStyle = C.gold; ctx.beginPath(); ctx.moveTo(ax.xs(0), ax.ys(0)); ptsPv.forEach((p) => ctx.lineTo(ax.xs(p[0]), ax.ys(p[1]))); ctx.lineTo(ax.xs(23), ax.ys(0)); ctx.closePath(); ctx.fill(); ctx.restore()
  ctx.save(); ctx.globalAlpha = .22; ctx.fillStyle = C.cyan; ctx.beginPath(); ctx.moveTo(ax.xs(0), ax.ys(0)); ptsLd.forEach((p) => ctx.lineTo(ax.xs(p[0]), ax.ys(p[1]))); ctx.lineTo(ax.xs(23), ax.ys(0)); ctx.closePath(); ctx.fill(); ctx.restore()
  line(ctx, ax.xs, ax.ys, ptsPv, C.gold, 2); line(ctx, ax.xs, ax.ys, ptsLd, C.cyan, 2)
  line(ctx, ax.xs, ax.ys, g.map((v, h) => [h, v] as [number, number]), C.ember, 1.6, [3, 3])
  // charge/discharge bars
  for (let h = 0; h < 24; h++) { if (r.chargeW[h] > 1) { const x = ax.xs(h); bar(ctx, x - 3, ax.ys(0), 6, Math.max(2, (r.chargeW[h] / 1000 / maxY) * b.h * 0.5), C.green) } else if (r.dischargeW[h] > 1) { const x = ax.xs(h); bar(ctx, x - 3, ax.ys(0), 6, Math.max(2, (r.dischargeW[h] / 1000 / maxY) * b.h * 0.5), C.violet) } }
  ctx.save(); ctx.font = '10px ui-monospace'; ctx.fillStyle = C.ink3; ctx.fillText('金=发电 青=负荷 红虚线=电网净流量 绿条=充电 紫条=放电', b.x + 8, H - 8); ctx.restore()
}
/* ---------- 4. finance ---------- */
const fin = reactive({ panels: 18, batteryKWh: 10.24, loadKWh: 18, preset: 'js' as keyof typeof PRICE_PRESETS, strategy: 'tou' as 'none' | 'self' | 'tou', modulePricePerW: 0.78, batteryPricePerKWh: 1050, installPricePerKW: 1200, evMode: 'night' as 'none' | 'night' | 'evening' })
const finRes = computed<FinanceResult>(() => financeSim({ lat: 31.3, panels: fin.panels, mod: MODULES[1], tiltDeg: 25, azimuthDeg: 180, clearness: 0.8, inverterKW: 10, loadKWh: fin.loadKWh, evMode: fin.evMode, batteryKWh: fin.batteryKWh, pMaxW: 5000, preset: fin.preset, strategy: fin.strategy, modulePricePerW: fin.modulePricePerW, inverterPricePerKW: 350, batteryPricePerKWh: fin.batteryPricePerKWh, installPricePerKW: fin.installPricePerKW }))
const finCanvas = ref<HTMLCanvasElement | null>(null)
function drawFin() {
  const cv = finCanvas.value; if (!cv) return
  const W = cv.clientWidth, H = 300; const ctx = fit(cv, W, H)
  const f = finRes.value; const years = 15; let cum = -f.capex; const pts: [number, number][] = [[0, cum]]
  for (let y = 1; y <= years; y++) { cum += f.annualSaving; pts.push([y, cum]) }
  const minY = Math.min(-f.capex, ...pts.map((p) => p[1])) * 1.1; const maxY = Math.max(0, ...pts.map((p) => p[1])) * 1.1
  const b = { x: 60, y: 14, w: W - 78, h: H - 56 }
  const ax = axes(ctx, b, 0, years, minY, maxY, '年', '累计现金流 (元)', 5, 4, (v) => v.toFixed(0), (v) => Math.abs(v) >= 10000 ? (v / 10000).toFixed(1) + '万' : v.toFixed(0))
  // zero line
  ctx.save(); ctx.strokeStyle = 'rgba(243,234,216,.3)'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(b.x, ax.ys(0)); ctx.lineTo(b.x + b.w, ax.ys(0)); ctx.stroke(); ctx.restore()
  line(ctx, ax.xs, ax.ys, pts, C.gold, 2.2)
  const pb = f.paybackYears; if (pb <= years) { dot(ctx, ax.xs(pb), ax.ys(0), 4, C.ember); ctx.save(); ctx.fillStyle = C.ember; ctx.font = '10px ui-monospace'; ctx.fillText(`回本 ${pb.toFixed(1)} 年`, ax.xs(pb) + 8, ax.ys(0) - 8); ctx.restore() }
}

function redraw() { requestAnimationFrame(() => { drawIv(); drawMp(); drawDp(); drawFin() }) }
watch([() => ({ ...iv }), () => ({ ...mp }), () => ({ ...dp }), () => ({ ...fin }), tab], redraw, { deep: true })
let ro: ResizeObserver | null = null; onMounted(() => { redraw(); if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(redraw); for (const c of [ivCanvas, mpCanvas, dispCanvas, finCanvas]) if (c.value) ro.observe(c.value) } })
onBeforeUnmount(() => ro?.disconnect())

function saveIv() { lab.addIv({ t: Date.now(), panel: ivMod.value.name, g: iv.g, tc: iv.tc, pmax: ivSum.value.pmax, ff: ivSum.value.ff }); ui.toast('已保存本次 I-V 实验', 'ok') }
function saveMp() { lab.addMppt({ t: Date.now(), steps: mp.steps, converged: Math.round(mpFin.value.pct * 1000) / 10, loss: (1 - mpFin.value.pct) * 100 }); ui.toast('已保存本次 MPPT 实验', 'ok') }
function saveDp() { lab.addDisp({ t: Date.now(), strategy: dp.strategy, saving: Math.round(dispSaving.value), payback: finRes.value.paybackYears, socMin: 10 }); ui.toast('已保存本次调度实验', 'ok') }
const fmt = (n: number, d = 0) => n.toLocaleString('zh-CN', { maximumFractionDigits: d, minimumFractionDigits: d })
</script>

<template>
  <div>
    <PageHead index="04" kicker="CHAPTER 04 · HARDWARE LAB" title="四节动手课" en="HW LAB"
      lede="这里没有一张截图，全部是现场算的：单二极管 I-V 模型、扰动观察 MPPT、24 小时动态规划调度、全年 12 个月财务模拟。拖动任意滑块，曲线立刻重画。">
    </PageHead>

    <section class="section tight">
      <div class="page-wrap">
        <div class="tabs">
          <button v-for="t in tabs" :key="t.id" type="button" class="tab card" :class="{ on: tab === t.id }" @click="tab = t.id"><span class="mono tiny dim">{{ t.e }}</span><b>{{ t.t }}</b><span class="small muted">{{ t.d }}</span></button>
        </div>
      </div>
    </section>

    <!-- 1. I-V -->
    <section v-show="tab === 'iv'" class="section">
      <div class="page-wrap">
        <div class="grid" style="grid-template-columns:minmax(0,1.5fr) minmax(280px,1fr);gap:18px">
          <div class="card">
            <div class="card-h"><span class="card-t">单二极管模型 · I-V 与 P-V 曲线</span><span class="card-s">实算 · 200 个采样点</span></div>
            <div class="canvas-wrap"><canvas ref="ivCanvas" style="width:100%;height:300px;display:block"></canvas></div>
            <div class="legend"><span><i style="background:#7fe3ef"></i>电流 I (A)</span><span><i style="background:#ffd27a"></i>功率 P (W)</span><span><i style="background:#ff5b1a"></i>最大功率点 MPP</span></div>
          </div>
          <div class="card">
            <div class="card-h"><span class="card-t">参数</span><span class="card-s">CONTROLS</span></div>
            <div class="field"><label>组件型号</label><div class="seg"><button v-for="(m, i) in MODULES" :key="m.id" type="button" :class="{ on: iv.panel === i }" @click="iv.panel = i">{{ m.pMaxW }}W</button></div><span class="hint">{{ ivMod.name }} · {{ ivMod.cells }} 片电池 · {{ ivMod.areaM2 }} m²</span></div>
            <div class="field"><label>辐照度 <b>{{ iv.g }} W/m²</b></label><input v-model.number="iv.g" type="range" min="100" max="1200" step="10" /><span class="hint">晴天正午约 1000；阴天 200–400</span></div>
            <div class="field"><label>组件温度 <b>{{ iv.tc }} °C</b></label><input v-model.number="iv.tc" type="range" min="-10" max="75" step="1" /><span class="hint">夏天正午背板可达 60 °C 以上 —— 功率系数是负的</span></div>
            <div class="grid g2 mt-2">
              <div class="stat"><div class="v">{{ ivSum.pmax.toFixed(0) }}<small>W</small></div><div class="l">当前最大功率</div></div>
              <div class="stat"><div class="v">{{ ivSum.vmp.toFixed(1) }}<small>V</small></div><div class="l">工作电压 Vmp</div></div>
              <div class="stat"><div class="v">{{ (ivSum.ff * 100).toFixed(1) }}<small>%</small></div><div class="l">填充因子 FF</div></div>
              <div class="stat"><div class="v">{{ (ivSum.eff * 100).toFixed(1) }}<small>%</small></div><div class="l">转换效率</div></div>
            </div>
            <div class="row mt-2"><button class="btn btn-sm" type="button" @click="saveIv"><Icon name="book" :size="13" /> 保存这次实验</button><span class="dim tiny">已存 {{ lab.state.ivRuns.length }} 条</span></div>
          </div>
        </div>
        <div class="grid g2 mt-3">
          <div class="card"><div class="card-h"><span class="card-t">怎么理解这条曲线</span><span class="card-s">NOTES</span></div>
            <ul class="bullets"><li>电流 I 随电压升高先平后陡降：工作电压超过 Vmp 后，电流迅速掉到 0。</li><li>功率 P = I × V 是一条拱形曲线，最高点就是 MPP —— 逆变器要追的就是它。</li><li>把辐照度从 200 拖到 1000：电流几乎是按比例线性增长，开路电压只涨一点点。</li><li>把温度从 25 拖到 65：电压降低约 11%，所以夏天组件很烫时功率会打折。</li></ul></div>
          <div class="card"><div class="card-h"><span class="card-t">和标准条件对比</span><span class="card-s">STC vs NOW</span></div>
            <div class="table-wrap"><table class="tbl"><thead><tr><th>参数</th><th>STC 1000/25°C</th><th>当前</th></tr></thead><tbody>
              <tr><td>Pmax</td><td class="mono">{{ ivRef.pmax.toFixed(1) }} W</td><td class="mono ember">{{ ivSum.pmax.toFixed(1) }} W ({{ (ivSum.pmax / ivRef.pmax * 100).toFixed(1) }}%)</td></tr>
              <tr><td>Vmp</td><td class="mono">{{ ivRef.vmp.toFixed(2) }} V</td><td class="mono">{{ ivSum.vmp.toFixed(2) }} V</td></tr>
              <tr><td>Imp</td><td class="mono">{{ ivRef.imp.toFixed(2) }} A</td><td class="mono">{{ ivSum.imp.toFixed(2) }} A</td></tr>
              <tr><td>Voc</td><td class="mono">{{ ivRef.voc.toFixed(2) }} V</td><td class="mono">{{ ivSum.voc.toFixed(2) }} V</td></tr>
              <tr><td>FF</td><td class="mono">{{ (ivRef.ff * 100).toFixed(1) }}%</td><td class="mono">{{ (ivSum.ff * 100).toFixed(1) }}%</td></tr>
            </tbody></table></div></div>
        </div>
      </div>
    </section>

    <!-- 2. MPPT -->
    <section v-show="tab === 'mppt'" class="section">
      <div class="page-wrap">
        <div class="grid" style="grid-template-columns:minmax(0,1.5fr) minmax(280px,1fr);gap:18px">
          <div class="card">
            <div class="card-h"><span class="card-t">扰动观察法（P&O）· 追踪轨迹</span><span class="card-s">实算 · 每步扰动 {{ (mp.dv * 100).toFixed(0) }}% Voc</span></div>
            <div class="canvas-wrap"><canvas ref="mpCanvas" style="width:100%;height:280px;display:block"></canvas></div>
            <div class="legend"><span><i style="background:#7fe3ef"></i>真实 P-V 曲线（虚线）</span><span><i style="background:#ff5b1a"></i>追踪路径</span><span><i style="background:#ffd27a"></i>当前工作点</span></div>
          </div>
          <div class="card">
            <div class="card-h"><span class="card-t">参数</span><span class="card-s">CONTROLS</span></div>
            <div class="field"><label>辐照度 <b>{{ mp.g }} W/m²</b></label><input v-model.number="mp.g" type="range" min="100" max="1100" step="10" /></div>
            <div class="field"><label>组件温度 <b>{{ mp.tc }} °C</b></label><input v-model.number="mp.tc" type="range" min="0" max="70" step="1" /></div>
            <div class="field"><label>扰动步长 <b>{{ (mp.dv * 100).toFixed(1) }}% Voc</b></label><input v-model.number="mp.dv" type="range" min="0.005" max="0.05" step="0.005" /><span class="hint">步长大：追得快但会在最优点来回抖；步长小：稳但慢</span></div>
            <div class="field"><label>迭代步数 <b>{{ mp.steps }}</b></label><input v-model.number="mp.steps" type="range" min="8" max="60" step="1" /></div>
            <div class="grid g2 mt-2">
              <div class="stat"><div class="v">{{ mpSum.pmax.toFixed(0) }}<small>W</small></div><div class="l">理论最大功率</div></div>
              <div class="stat"><div class="v">{{ mpFin.pct >= 1 ? '99.9' : (mpFin.pct * 100).toFixed(1) }}<small>%</small></div><div class="l">追踪到的最优比例</div></div>
            </div>
            <div class="row mt-2"><button class="btn btn-sm" type="button" @click="saveMp"><Icon name="book" :size="13" /> 保存这次实验</button><span class="dim tiny">已存 {{ lab.state.mpptRuns.length }} 条</span></div>
          </div>
        </div>
        <div class="card mt-3"><div class="card-h"><span class="card-t">P&O 的核心只有三行</span><span class="card-s">ALGORITHM</span></div>
          <div class="code"><span class="k">let</span> v = 0.78 * Voc, p_prev = P(v), dir = +1
<span class="k">for</span> (<span class="k">let</span> i = 0; i &lt; 26; i++) {
  v += dir * dv * Voc;            <span class="c">// 扰动一次电压</span>
  <span class="k">const</span> p = P(v)
  <span class="k">if</span> (p &lt; p_prev) dir = -dir;    <span class="c">// 功率变小 → 掉头</span>
  p_prev = p
}</div>
          <p class="small muted mt-2">逆变器每 200 ms 跑一次这段逻辑：扰动电压 → 量功率 → 比上一次大了就继续、小了就掉头。它不需要知道当前的辐照度与温度，所以能适应云飘过的瞬间变化。代价是永远在 MPP 附近来回抖，因此实际产品会加自适应步长。</p></div>
      </div>
    </section>

    <!-- 3. dispatch -->
    <section v-show="tab === 'dispatch'" class="section">
      <div class="page-wrap">
        <div class="grid" style="grid-template-columns:minmax(0,1.55fr) minmax(280px,1fr);gap:18px">
          <div class="card">
            <div class="card-h"><span class="card-t">24 小时 · 发电 / 负荷 / 电池 / 电网</span><span class="card-s">实算 · {{ dp.strategy === 'tou' ? '动态规划 61 状态 × 13 动作' : '自我消纳贪心' }}</span></div>
            <div class="canvas-wrap"><canvas ref="dispCanvas" style="width:100%;height:330px;display:block"></canvas></div>
          </div>
          <div class="card">
            <div class="card-h"><span class="card-t">调度设置</span><span class="card-s">CONTROLS</span></div>
            <div class="field"><label>调度策略</label><div class="seg"><button type="button" :class="{ on: dp.strategy === 'self' }" @click="dp.strategy = 'self'">自我消纳</button><button type="button" :class="{ on: dp.strategy === 'tou' }" @click="dp.strategy = 'tou'">峰谷套利 DP</button></div></div>
            <div class="field"><label>电价套餐</label><div class="seg"><button v-for="(p, k) in PRICE_PRESETS" :key="k" type="button" :class="{ on: dp.preset === k }" @click="dp.preset = k as keyof typeof PRICE_PRESETS">{{ p.name.split(' · ')[0] }}</button></div><span class="hint">{{ PRICE_PRESETS[dp.preset].name }} · 谷 {{ PRICE_PRESETS[dp.preset].valley }} / 平 {{ PRICE_PRESETS[dp.preset].flat }} / 峰 {{ PRICE_PRESETS[dp.preset].peak }} 元/度</span></div>
            <div class="field"><label>电池容量 <b>{{ dp.batteryKWh.toFixed(1) }} kWh</b></label><input v-model.number="dp.batteryKWh" type="range" min="0" max="25" step="0.5" /></div>
            <div class="field"><label>最大充放电功率 <b>{{ dp.pMaxW }} W</b></label><input v-model.number="dp.pMaxW" type="range" min="1000" max="8000" step="500" /></div>
            <div class="field"><label>家庭日用电 <b>{{ dp.loadKWh }} 度</b></label><input v-model.number="dp.loadKWh" type="range" min="6" max="40" step="1" /></div>
            <div class="field"><label>电动车充电</label><div class="seg"><button type="button" :class="{ on: dp.evMode === 'none' }" @click="dp.evMode = 'none'">无</button><button type="button" :class="{ on: dp.evMode === 'night' }" @click="dp.evMode = 'night'">夜间</button><button type="button" :class="{ on: dp.evMode === 'evening' }" @click="dp.evMode = 'evening'">傍晚</button></div></div>
            <div class="grid g2 mt-2">
              <div class="stat"><div class="v">{{ dispSaving >= 0 ? '+' : '' }}{{ fmt(dispSaving, 1) }}<small>元/天</small></div><div class="l">比无电池省下</div></div>
              <div class="stat"><div class="v">{{ fmt(dispRes.cost, 1) }}<small>元</small></div><div class="l">当天净电费</div></div>
            </div>
            <div class="row mt-2"><button class="btn btn-sm" type="button" @click="saveDp"><Icon name="book" :size="13" /> 保存本次调度</button><span class="dim tiny">已存 {{ lab.state.dispRuns.length }} 条</span></div>
          </div>
        </div>
        <div class="grid g3 mt-3">
          <div class="card"><div class="card-s">WHY DP</div><h3 style="font-size:19px;margin:8px 0">为什么用动态规划</h3><p class="small muted">每一小时电池有几十种充放选择，24 小时穷举是 13²⁴。但「这一小时怎么选」只取决于「此刻剩余多少电」。DP 从 24 点倒推：每个时刻、每个 SOC 状态只记一个最优值 —— 24 × 61 个状态，毫秒级算完。</p></div>
          <div class="card"><div class="card-s">STATE · 状态定义</div><div class="code small">V[t][s] = max over a: cash(t, a) + V[t+1][s']
V[24][s] = 剩余电量 × 均价 × 0.9
s' = s + (ch × ηc − dis / ηd) / cap</div><p class="small muted mt-1">倒推 24 步后从 SOC=50% 回溯，得到整天的最优充放电序列。</p></div>
          <div class="card"><div class="card-s">DEGRADATION · 折旧</div><h3 style="font-size:19px;margin:8px 0">不是放得越多越好</h3><p class="small muted">每次充放都按 0.10 元/度计折旧成本。没有这一项，DP 会把电池用到尽；加上之后它会在「收益 < 折旧」的时刻选择不动。</p><p class="small mt-1 mono ember">80% DoD ≈ {{ cycleLifeOfDod(0.8).toLocaleString("zh-CN") }} 次循环</p></div>
        </div>
      </div>
    </section>

    <!-- 4. finance -->
    <section v-show="tab === 'finance'" class="section">
      <div class="page-wrap">
        <div class="grid" style="grid-template-columns:minmax(0,1.4fr) minmax(300px,1fr);gap:18px">
          <div class="card">
            <div class="card-h"><span class="card-t">15 年累计现金流</span><span class="card-s">实算 · 12 个月逐时模拟 × 15 年</span></div>
            <div class="canvas-wrap"><canvas ref="finCanvas" style="width:100%;height:300px;display:block"></canvas></div>
            <div class="figrow mt-2" style="grid-template-columns:repeat(3,1fr)">
              <div><div class="v">{{ fmt(finRes.annualPVKWh) }}<small>度/年</small></div><div class="k">年发电量</div></div>
              <div><div class="v">{{ fmt(finRes.annualSaving) }}<small>元/年</small></div><div class="k">年节省</div></div>
              <div><div class="v">{{ finRes.paybackYears.toFixed(1) }}<small>年</small></div><div class="k">回收期</div></div>
            </div>
          </div>
          <div class="card">
            <div class="card-h"><span class="card-t">方案参数</span><span class="card-s">CONTROLS</span></div>
            <div class="field"><label>组件数量 <b>{{ fin.panels }} 块 · {{ (fin.panels * 0.62).toFixed(1) }} kWp</b></label><input v-model.number="fin.panels" type="range" min="6" max="40" step="1" /></div>
            <div class="field"><label>电池容量 <b>{{ fin.batteryKWh.toFixed(1) }} kWh</b></label><input v-model.number="fin.batteryKWh" type="range" min="0" max="20" step="0.5" /></div>
            <div class="field"><label>策略</label><div class="seg"><button type="button" :class="{ on: fin.strategy === 'none' }" @click="fin.strategy = 'none'">无电池</button><button type="button" :class="{ on: fin.strategy === 'self' }" @click="fin.strategy = 'self'">自我消纳</button><button type="button" :class="{ on: fin.strategy === 'tou' }" @click="fin.strategy = 'tou'">峰谷套利</button></div></div>
            <div class="field"><label>日用电 <b>{{ fin.loadKWh }} 度</b></label><input v-model.number="fin.loadKWh" type="range" min="6" max="40" step="1" /></div>
            <div class="field"><label>电价省份（峰谷）</label><div class="seg"><button v-for="(p, k) in PRICE_PRESETS" :key="k" type="button" :class="{ on: fin.preset === k }" @click="fin.preset = k as keyof typeof PRICE_PRESETS">{{ p.name.split(' · ')[0] }}</button></div></div>
            <div class="field"><label>组件单价 <b>{{ fin.modulePricePerW.toFixed(2) }} 元/W</b></label><input v-model.number="fin.modulePricePerW" type="range" min="0.5" max="1.5" step="0.05" /></div>
            <div class="field"><label>电池单价 <b>{{ fin.batteryPricePerKWh.toFixed(0) }} 元/kWh</b></label><input v-model.number="fin.batteryPricePerKWh" type="range" min="600" max="1800" step="50" /></div>
            <div class="row between mt-2"><span class="small dim">初始投入</span><span class="mono">{{ fmt(finRes.capex) }} 元</span></div>
            <div class="row between mt-1"><span class="small dim">自用率</span><span class="mono">{{ (finRes.selfUseRatio * 100).toFixed(0) }}%</span></div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.tab{display:flex;flex-direction:column;gap:4px;text-align:left;padding:16px 18px;cursor:pointer;border-top:2px solid var(--line);transition:.18s}
.tab:hover{transform:translateY(-2px);border-top-color:var(--line2)}.tab.on{border-color:var(--ember);background:rgba(255,91,26,.06)}
.tab b{font-family:var(--serif);font-size:17px}
.code{font-family:var(--mono);font-size:12px;line-height:1.75;color:var(--ink2);padding:14px 16px;border:1px solid var(--line);background:rgba(4,4,3,.55);white-space:pre-wrap}
@media (max-width:860px){.tabs{grid-template-columns:repeat(2,1fr)}}
</style>
