/** 驭光 SOLARFLOW —— 光伏 + 储能 物理/经济模型（纯 TypeScript，零依赖，全部在浏览器里真算） */

/* ============ 1. 光伏组件：单二极管模型 ============ */
export interface PVModule {
  id: string
  name: string
  pMaxW: number
  vmp: number
  imp: number
  voc: number
  isc: number
  tempCoeffP: number      // 功率温度系数 /K（负值）
  tempCoeffVoc: number    // 开路电压温度系数 /K（负值）
  cells: number
  areaM2: number
  efficiency: number
}

export const MODULES: PVModule[] = [
  { id: 'm540', name: '540W 单晶硅 182mm', pMaxW: 540, vmp: 41.6, imp: 12.98, voc: 49.5, isc: 13.85, tempCoeffP: -0.0034, tempCoeffVoc: -0.0027, cells: 144, areaM2: 2.58, efficiency: 0.209 },
  { id: 'm620', name: '620W N 型 TOPCon 双面', pMaxW: 620, vmp: 46.2, imp: 13.42, voc: 55.6, isc: 14.20, tempCoeffP: -0.0029, tempCoeffVoc: -0.0025, cells: 144, areaM2: 2.70, efficiency: 0.230 },
  { id: 'm430', name: '430W BIPV 彩钢瓦', pMaxW: 430, vmp: 33.4, imp: 12.88, voc: 39.9, isc: 13.60, tempCoeffP: -0.0036, tempCoeffVoc: -0.0028, cells: 108, areaM2: 2.16, efficiency: 0.199 },
]

export interface IVPoint { v: number; i: number; p: number }

const K_B = 1.380649e-23
const Q_E = 1.602176634e-19

/** 单二极管模型：给定辐照度 G(W/m²) 与电池温度 Tc(℃)，扫描 0 → Voc 输出 I-V / P-V 曲线 */

function ivPoints(mod: PVModule, G: number, Tc: number, nPoints: number, iscScale: number): IVPoint[] {
  const Gs = Math.max(G, 1)
  const Tk = Tc + 273.15
  const Vt = (1.32 * K_B * Tk) / Q_E
  const Ns = mod.cells
  const iscT = mod.isc * iscScale * (Gs / 1000) * (1 + 0.0005 * (Tc - 25))
  const vocT = mod.voc * (1 + mod.tempCoeffVoc * (Tc - 25)) * (1 + 0.028 * Math.log(Gs / 1000))
  const Rs = 0.006 * (mod.voc / mod.isc)
  const Rsh = 220
  const I0 = (iscT - vocT / Rsh) / (Math.exp(vocT / (Ns * Vt)) - 1)
  const out: IVPoint[] = []
  for (let k = 0; k < nPoints; k++) {
    const v = (vocT * k) / (nPoints - 1)
    let i = iscT * (1 - (v / vocT) ** 2)
    for (let it = 0; it < 12; it++) {
      const ex = Math.exp(Math.min(80, (v + i * Rs) / (Ns * Vt)))
      const f = iscT - I0 * (ex - 1) - (v + i * Rs) / Rsh - i
      const df = -I0 * ex * (Rs / (Ns * Vt)) - Rs / Rsh - 1
      i -= f / df
      if (i < 0) i = 0
    }
    out.push({ v, i: Math.max(0, i), p: Math.max(0, i) * v })
  }
  return out
}
function pmaxOf(pts: IVPoint[]) { let m = 0; for (const p of pts) if (p.p > m) m = p.p; return m }
/** 按铭牌 pMaxW 标定短路电流缩放（让 STC 下模型 MPP 与铭牌一致），结果按组件缓存 */
const calCache = new Map<string, number>()
function iscCalibration(mod: PVModule): number {
  const hit = calCache.get(mod.id); if (hit) return hit
  let lo = 0.5, hi = 1.6
  for (let k = 0; k < 22; k++) {
    const mid = (lo + hi) / 2
    const p = pmaxOf(ivPoints(mod, 1000, 25, 61, mid))
    if (p < mod.pMaxW) lo = mid; else hi = mid
  }
  const out = (lo + hi) / 2; calCache.set(mod.id, out); return out
}
export function ivCurve(mod: PVModule, G: number, Tc: number, nPoints = 180): IVPoint[] {
  return ivPoints(mod, G, Tc, nPoints, iscCalibration(mod))
}

export interface IVSummary { voc: number; isc: number; vmp: number; imp: number; pmax: number; ff: number; eff: number }
export function ivSummary(mod: PVModule, G: number, Tc: number): IVSummary {
  const pts = ivCurve(mod, G, Tc, 241)
  let best = pts[0]
  for (const p of pts) if (p.p > best.p) best = p
  const voc = pts[pts.length - 1].v
  const isc = pts[0].i
  const pIn = G * mod.areaM2
  return { voc, isc, vmp: best.v, imp: best.i, pmax: best.p, ff: best.p / Math.max(1e-9, voc * isc), eff: pIn > 0 ? best.p / pIn : 0 }
}

/** 扰动观察法（P&O）MPPT 追踪演示：返回每一步的 V / P 轨迹 */
export interface MpptStep { v: number; p: number; dir: number }
export function mpptPerturbObserve(mod: PVModule, G: number, Tc: number, vStart = 0.78, dv = 0.005, steps = 26): MpptStep[] {
  const pts = ivCurve(mod, G, Tc, 361)
  const P = (v: number) => {
    const idx = Math.max(0, Math.min(pts.length - 1, Math.round((v / pts[pts.length - 1].v) * (pts.length - 1))))
    return pts[idx].p
  }
  const trace: MpptStep[] = []
  let v = vStart * pts[pts.length - 1].v
  let prevP = P(v)
  let dir = 1
  trace.push({ v, p: prevP, dir })
  for (let s = 0; s < steps; s++) {
    v = Math.max(0, Math.min(pts[pts.length - 1].v, v + dir * dv * pts[pts.length - 1].v))
    const p = P(v)
    if (p < prevP) dir = -dir
    trace.push({ v, p, dir })
    prevP = p
  }
  return trace
}

export interface POAResult { ghi: number; poa: number; alt: number }
/** 晴空模型：给定纬度、一年中第 N 天、时刻（太阳时）→ 水平面辐照 GHI 与倾斜面辐照 POA */
export function solarAt(latDeg: number, dayOfYear: number, hour: number, tiltDeg = 25, azimuthDeg = 180, clearness = 0.78): POAResult {
  const rad = Math.PI / 180
  const decl = 23.45 * rad * Math.sin((2 * Math.PI * (284 + dayOfYear)) / 365)
  const lat = latDeg * rad
  const omega = (15 * (hour - 12)) * rad
  const sinAlt = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(omega)
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)))
  if (sinAlt <= 0.02) return { ghi: 0, poa: 0, alt }
  const ghi = 1000 * clearness * Math.pow(Math.sin(alt), 1.12)
  // 朝南倾斜面的入射角余弦（忽略方位偏角，仅用于教学量级估算）
  const tilt = tiltDeg * rad
  const cosTheta = Math.sin(alt) * Math.cos(tilt) + Math.cos(alt) * Math.sin(tilt)
  const poa = Math.max(0, ghi * Math.max(0.2, cosTheta / Math.max(0.02, sinAlt)))
  return { ghi, poa: Math.min(poa, ghi * 1.22), alt }
}

/* ============ 2. 一天的家庭负荷模型 ============ */
export interface DayProfile { pvW: number[]; loadW: number[]; ghi: number[]; poa: number[]; tempC: number[] }

export function hourLoad(hour: number, evMode: 'none' | 'night' | 'evening', baseKWhPerDay = 14): number {
  // 典型家庭 24 小时负荷形状（kW），合计约 baseKWhPerDay
  const shape = [0.35, 0.3, 0.28, 0.28, 0.3, 0.45, 0.9, 1.35, 1.15, 0.75, 0.6, 0.7, 0.95, 0.8, 0.65, 0.7, 0.85, 1.2, 1.7, 1.95, 1.6, 1.15, 0.8, 0.5]
  const sum = shape.reduce((a, b) => a + b, 0)
  let kw = (shape[hour] / sum) * baseKWhPerDay
  if (evMode === 'night' && (hour >= 23 || hour < 6)) kw += 2.2
  if (evMode === 'evening' && hour >= 18 && hour < 24) kw += 2.2
  return kw * 1000
}

export const SYSTEM_LOSS = 0.93 // 失配 + 积灰 + 线损

export interface DayInput {
  lat: number
  dayOfYear: number
  panels: number
  mod: PVModule
  tiltDeg: number
  azimuthDeg: number
  clearness: number
  ambientC: number
  inverterKW: number
  loadKWh: number
  evMode: 'none' | 'night' | 'evening'
}

/** 无电池时的一天：PV → 逆变器 → 家庭（余电上网） */
export function simulateDay(inp: DayInput): DayProfile {
  const effClear = inp.clearness * 0.8 // 晴空指数：clearness=0.8 对应现实中的“晴朗有薄霾”
  const pvW: number[] = [], loadW: number[] = [], ghi: number[] = [], poa: number[] = [], tempC: number[] = []
  for (let h = 0; h < 24; h++) {
    const s = solarAt(inp.lat, inp.dayOfYear, h + 0.5, inp.tiltDeg, inp.azimuthDeg, effClear)
    ghi.push(s.ghi); poa.push(s.poa)
    const tc = inp.ambientC + 0.03 * s.poa
    tempC.push(tc)
    const sum = ivSummary(inp.mod, s.poa, tc)
    const dcW = sum.pmax * inp.panels * SYSTEM_LOSS // 失配、积灰、线损
    pvW.push(clippedAC(dcW, inp.inverterKW))
    loadW.push(hourLoad(h, inp.evMode, inp.loadKWh))
  }
  return { pvW, loadW, ghi, poa, tempC }
}

/** 逆变器效率曲线：轻载低、额定附近最高、超过额定额限功率 */
export function inverterEff(dcW: number, invKW: number): number {
  const rated = invKW * 1000
  if (dcW <= 2) return 0
  const x = Math.min(1.6, dcW / rated)
  const eta = 0.975 * (1 - 0.06 * Math.exp(-8 * x) - 0.02 * Math.max(0, 0.2 - x))
  return Math.max(0.5, Math.min(0.985, eta))
}
export function clippedAC(dcW: number, invKW: number): number {
  const ac = dcW * inverterEff(dcW, invKW)
  return Math.min(ac, invKW * 1000)
}

/* ============ 3. 电池：OCV-SOC、内阻、循环寿命 ============ */
export interface BatterySpec { capacityKWh: number; maxPowerKW: number; effCharge: number; effDischarge: number; rOhm: number; nominalV: number }
export const BATTERY: BatterySpec = { capacityKWh: 10.24, maxPowerKW: 5, effCharge: 0.96, effDischarge: 0.96, rOhm: 0.045, nominalV: 51.2 }

/** 磷酸铁锂 16 串 OCV-SOC 曲线（经验拟合，V） */
export function ocvOfSoc(soc: number): number {
  const s = Math.max(0, Math.min(1, soc))
  const cell = 3.20 + 0.13 * s + 0.045 * Math.sin(Math.PI * (s - 0.08))
  return cell * 16
}
export function packVoltage(soc: number, powerW: number): number {
  const ocv = ocvOfSoc(soc)
  const i = powerW / Math.max(1, ocv)
  return ocv - i * BATTERY.rOhm
}
/** 循环寿命：DoD 越深，寿命越短（LFP 经验：80% DoD ≈ 6000 次） */
export function cycleLifeOfDod(dod: number): number {
  const d = Math.max(0.05, Math.min(1, dod))
  return Math.round(6000 * Math.pow(0.8 / d, 1.6))
}

/* ============ 4. 储能调度：自我消纳（贪心）与峰谷套利（动态规划） ============ */
export const FEED_IN = 0.3598 // 江苏居民光伏上网电价（元/kWh）

export interface DispatchInput {
  pvW: number[]; loadW: number[]; prices: number[]; capacityKWh: number; pMaxW: number
  socMin: number; socMax: number; soc0: number; effC: number; effD: number; degCost: number
}
export interface DispatchResult { chargeW: number[]; dischargeW: number[]; soc: number[]; gridW: number[]; cost: number; savings: number; throughputKWh: number }

function baseInput(pvW: number[], loadW: number[], d: DispatchInput): DispatchResult {
  const gridW = pvW.map((p, h) => loadW[h] - p)
  const cost = gridW.reduce((a, g, h) => a + (Math.max(0, g) * d.prices[h] - Math.max(0, -g) * FEED_IN) / 1000, 0)
  return { chargeW: new Array(24).fill(0), dischargeW: new Array(24).fill(0), soc: new Array(25).fill(d.soc0), gridW, cost, savings: 0, throughputKWh: 0 }
}

/** 自我消纳策略：PV 多出来的电先充电池，PV 不够时放电，剩余上网 */
export function dispatchSelf(d: DispatchInput): DispatchResult {
  const cap = d.capacityKWh * 1000
  const soc = d.soc0
  let socKWh = soc * cap
  const chargeW = new Array(24).fill(0), dischargeW = new Array(24).fill(0), socArr: number[] = [soc]
  const gridW: number[] = []
  let throughput = 0
  for (let h = 0; h < 24; h++) {
    const net = d.pvW[h] - d.loadW[h]   // >0 余电
    let g = 0
    if (net > 0) {
      if (cap <= 0) { g = -net; socArr.push(soc); gridW.push(g); continue }
      const room = Math.max(0, d.socMax * cap - socKWh)
      const ch = Math.min(net, d.pMaxW, room / d.effC)
      chargeW[h] = ch
      socKWh += ch * d.effC
      g = -(net - ch)
    } else {
      const need = -net
      if (cap <= 0) { g = -net; socArr.push(soc); gridW.push(g); continue }
      const avail = Math.max(0, socKWh - d.socMin * cap)
      const dis = Math.min(need, d.pMaxW, avail * d.effD)
      dischargeW[h] = dis
      socKWh -= dis / d.effD
      throughput += dis / 1000
      g = need - dis
    }
    socArr.push(socKWh / cap)
    gridW.push(g)
  }
  const cost = gridW.reduce((a, x, h) => a + (Math.max(0, x) * d.prices[h] - Math.max(0, -x) * FEED_IN) / 1000, 0)
  return { chargeW, dischargeW, soc: socArr, gridW, cost, savings: 0, throughputKWh: throughput }
}

/** 峰谷套利：动态规划求 24 小时最优充放电计划（离散 SOC 状态，动作 = 充放电功率档位） */
export function dispatchDP(d: DispatchInput, states = 81, actions = 21): DispatchResult {
  const cap = d.capacityKWh * 1000
  const dt = 1
  const sMin = d.socMin, sMax = d.socMax
  const stepS = (sMax - sMin) / (states - 1)
  const pStep = (2 * d.pMaxW) / (actions - 1)
  const NEG = -1e15
  const V: number[][] = Array.from({ length: 25 }, () => new Array(states).fill(NEG))
  const act: Int16Array[] = Array.from({ length: 24 }, () => new Int16Array(states).fill(0))
  // 终端价值：剩余电量按平均购电价折算（避免把电池"留到没电"当最优）；0 点从 soc0 出发
  const s0Idx = Math.max(0, Math.min(states - 1, Math.round((d.soc0 - sMin) / stepS)))
  const avgSell = FEED_IN
  for (let s = 0; s < states; s++) V[24][s] = (sMin + s * stepS) * d.capacityKWh * avgSell * 0.92
  for (let t = 23; t >= 0; t--) {
    const p = d.prices[t]
    const netPV = d.pvW[t] - d.loadW[t]  // >0 有余电
    for (let s = 0; s < states; s++) {
      const soc = sMin + s * stepS
      let best = NEG, bestA = 0
      for (let a = 0; a < actions; a++) {
        const pW = -d.pMaxW + a * pStep      // >0 放电，<0 充电
        // 约束：不能过充/过放
        let dsoc = 0
        if (pW < 0) {
          const ch = -pW
          if (netPV <= 0 && ch > d.pMaxW) continue
          dsoc = (ch * d.effC * dt) / cap
          if (soc + dsoc > sMax + 1e-9) continue
        } else if (pW > 0) {
          const dis = pW
          dsoc = -(dis / d.effD * dt) / cap
          if (soc + dsoc < sMin - 1e-9) continue
        }
        // 本小时与电网交换的功率：负荷 - 光伏 - 放电 + 充电
        // 若余电上网按 0.35 收购价；若取电按 p
        const grid = d.loadW[t] - d.pvW[t] + (pW < 0 ? -pW : 0) - (pW > 0 ? pW : 0)
        let cash = 0
        if (grid >= 0) cash = -grid / 1000 * p * dt
        else cash = -grid / 1000 * FEED_IN * dt   // 上网收入（负成本）
        cash -= Math.abs(pW) / 1000 * d.degCost // 电池度电折旧成本
        const ns = Math.round((soc + dsoc - sMin) / stepS)
        const val = cash + V[t + 1][Math.max(0, Math.min(states - 1, ns))]
        if (val > best) { best = val; bestA = a }
      }
      V[t][s] = best
      act[t][s] = bestA
    }
  }
  // 回溯
  const chargeW = new Array(24).fill(0), dischargeW = new Array(24).fill(0), gridW = new Array(24).fill(0), socArr: number[] = []
  let s = s0Idx
  let socKWh = d.soc0 * cap, throughput = 0
  for (let t = 0; t < 24; t++) {
    const pW = -d.pMaxW + act[t][s] * pStep
    if (pW < 0) chargeW[t] = -pW; else if (pW > 0) dischargeW[t] = pW
    const dsoc = pW < 0 ? ((-pW) * d.effC * dt) / cap : -(pW / d.effD * dt) / cap
    socKWh += dsoc * cap
    throughput += Math.max(0, pW) / 1000 * dt
    socArr.push(socKWh / cap)
    s = Math.max(0, Math.min(states - 1, Math.round((socKWh / cap - sMin) / stepS)))
    gridW[t] = d.loadW[t] - d.pvW[t] + (pW < 0 ? -pW : 0) - (pW > 0 ? pW : 0)
  }
  socArr.push(socKWh / cap)
  const cost = gridW.reduce((a, x, h) => a + (Math.max(0, x) * d.prices[h] - Math.max(0, -x) * FEED_IN) / 1000, 0)
  return { chargeW, dischargeW, soc: socArr, gridW, cost, savings: 0, throughputKWh: throughput }
}

export const PRICE_PRESETS: Record<string, { name: string; valley: number; flat: number; peak: number; peakHours: string }> = {
  sh: { name: '上海 · 居民峰谷', valley: 0.307, flat: 0.641, peak: 1.013, peakHours: '08–22' },
  js: { name: '江苏 · 居民峰谷', valley: 0.358, flat: 0.578, peak: 0.858, peakHours: '08–21' },
  zj: { name: '浙江 · 居民峰谷', valley: 0.288, flat: 0.568, peak: 0.868, peakHours: '08–22' },
}
export function priceCurve(preset: string, mode: 'flat' | 'tou'): number[] {
  const p = PRICE_PRESETS[preset] ?? PRICE_PRESETS.sh
  return Array.from({ length: 24 }, (_, h) => {
    if (mode === 'flat') return 0.55
    if (h >= 22 || h < 6) return p.valley
    if (h >= 8 && h < 22) return p.peak
    return p.flat
  })
}

/* ============ 5. 年度收益与回收期 ============ */
export interface FinanceInput {
  lat: number; panels: number; mod: PVModule; tiltDeg: number; azimuthDeg: number; clearness: number
  inverterKW: number; loadKWh: number; evMode: 'none' | 'night' | 'evening'
  batteryKWh: number; pMaxW: number; preset: string; strategy: 'none' | 'self' | 'tou'
  modulePricePerW: number; inverterPricePerKW: number; batteryPricePerKWh: number; installPricePerKW: number
}
export interface FinanceResult {
  annualPVKWh: number; annualLoadKWh: number; selfUseRatio: number; selfSuffRatio: number
  annualSaving: number; annualDegCost: number; annualFeedIn: number; capex: number; paybackYears: number
}
const MONTH_DOY = [15, 46, 74, 105, 135, 166, 196, 227, 258, 288, 319, 349]
const MONTH_AMB = [4, 6, 11, 17, 22, 26, 30, 29, 25, 19, 12, 6]
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

/** 全年 12 个月逐时模拟：省下 = 没有光伏与电池时的电费 − 有系统后的净电费（含上网收入与电池折旧） */
export function financeSim(f: FinanceInput): FinanceResult {
  const prices = priceCurve(f.preset, 'tou')
  let annualPV = 0, annualLoad = 0, annualSaving = 0, annualDeg = 0, annualFeedIn = 0
  let selfDirect = 0, loadServed = 0
  for (let m = 0; m < 12; m++) {
    const day = simulateDay({ lat: f.lat, dayOfYear: MONTH_DOY[m], panels: f.panels, mod: f.mod, tiltDeg: f.tiltDeg, azimuthDeg: f.azimuthDeg, clearness: f.clearness, ambientC: MONTH_AMB[m], inverterKW: f.inverterKW, loadKWh: f.loadKWh, evMode: f.evMode })
    const pv = day.pvW; const load = day.loadW
    let res: DispatchResult
    if (f.batteryKWh > 0 && f.strategy !== 'none') {
      const d: DispatchInput = { pvW: pv, loadW: load, prices, capacityKWh: f.batteryKWh, pMaxW: f.pMaxW, socMin: 0.1, socMax: 0.95, soc0: 0.5, effC: 0.96, effD: 0.96, degCost: f.strategy === 'tou' ? 0.10 : 0.06 }
      res = f.strategy === 'tou' ? dispatchDP(d, 61, 13) : dispatchSelf(d)
    } else {
      const grid = pv.map((p, h) => load[h] - p)
      const cost = grid.reduce((acc, g, h) => acc + (Math.max(0, g) * prices[h] - Math.max(0, -g) * FEED_IN) / 1000, 0)
      res = { chargeW: new Array(24).fill(0), dischargeW: new Array(24).fill(0), soc: new Array(25).fill(0.5), gridW: grid, cost, savings: 0, throughputKWh: 0 }
    }
    // 对照：没有光伏、没有电池，全部从电网买
    const gridOnly = load.reduce((acc, l, h) => acc + (l / 1000) * prices[h], 0)
    const feedIn = res.gridW.reduce((acc, g) => acc + (g < 0 ? (-g / 1000) * FEED_IN : 0), 0)
    annualPV += pv.reduce((a, b) => a + b, 0) / 1000 * MONTH_DAYS[m]
    annualLoad += load.reduce((a, b) => a + b, 0) / 1000 * MONTH_DAYS[m]
    annualSaving += (gridOnly - res.cost) * MONTH_DAYS[m]
    annualDeg += res.throughputKWh * (f.strategy === 'tou' ? 0.10 : 0.06) * MONTH_DAYS[m]
    annualFeedIn += feedIn * MONTH_DAYS[m]
    for (let h = 0; h < 24; h++) {
      const direct = Math.max(0, Math.min(pv[h], load[h]))
      selfDirect += direct / 1000 * MONTH_DAYS[m]
      loadServed += Math.max(0, Math.min(load[h], pv[h] + res.dischargeW[h])) / 1000 * MONTH_DAYS[m]
    }
  }
  const capex = f.panels * f.mod.pMaxW * f.modulePricePerW + f.inverterKW * f.inverterPricePerKW + f.batteryKWh * f.batteryPricePerKWh + f.panels * f.mod.pMaxW / 1000 * f.installPricePerKW + (f.batteryKWh > 0 ? f.batteryKWh * 350 : 0) + 1800
  const netSave = Math.max(0, annualSaving - annualDeg)
  const payback = netSave > 0 ? capex / netSave : 99
  return { annualPVKWh: annualPV, annualLoadKWh: annualLoad, selfUseRatio: annualPV > 0 ? selfDirect / annualPV : 0, selfSuffRatio: annualLoad > 0 ? loadServed / annualLoad : 0, annualSaving: netSave, annualDegCost: annualDeg, annualFeedIn, capex, paybackYears: payback }
}
