import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MODULES, ivCurve, ivSummary, mpptPerturbObserve, solarAt, simulateDay,
  dispatchSelf, dispatchDP, priceCurve, PRICE_PRESETS, cycleLifeOfDod, financeSim,
  ocvOfSoc, packVoltage, BATTERY, FEED_IN, hourLoad, type FinanceInput,
} from '../src/lib/solar.ts'

const MOD = MODULES[1]
const near = (a: number, b: number, tol: number, msg?: string) =>
  assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b} ± ${tol}, got ${a}`)

test('I-V 曲线：STC 下标定后的最大功率与铭牌一致（±1%）', () => {
  const s = ivSummary(MOD, 1000, 25)
  near(s.pmax, MOD.pMaxW, MOD.pMaxW * 0.01, 'pmax')
  assert.ok(s.vmp > 0 && s.vmp < s.voc)
  assert.ok(s.imp > 0 && s.imp < s.isc)
  assert.ok(s.ff > 0.7 && s.ff < 0.9, `fill factor ${s.ff}`)
})

test('I-V 曲线：电压单调递增、电流单调不增、端点开路/短路', () => {
  const pts = ivCurve(MOD, 800, 45, 200)
  assert.equal(pts.length, 200)
  for (let i = 1; i < pts.length; i++) {
    assert.ok(pts[i].v > pts[i - 1].v)
    assert.ok(pts[i].i <= pts[i - 1].i + 1e-9)
  }
  assert.ok(pts[pts.length - 1].i < 0.05, 'last point near open circuit')
  assert.ok(pts[0].i > pts[0].i * 0.99)
  // 辐照升高 → 短路电流与最大功率升高
  const hi = ivSummary(MOD, 1000, 25), lo = ivSummary(MOD, 400, 25)
  assert.ok(hi.pmax > lo.pmax * 2)
  // 温度升高 → 开路电压下降
  assert.ok(ivSummary(MOD, 1000, 60).voc < ivSummary(MOD, 1000, 25).voc)
})

test('MPPT 扰动观察：26 步内收敛到最大功率点 95% 以上', () => {
  const s = ivSummary(MOD, 700, 42)
  const tr = mpptPerturbObserve(MOD, 700, 42, 0.78, 0.02, 26)
  assert.equal(tr.length, 27)
  const last = tr[tr.length - 1].p
  assert.ok(last > s.pmax * 0.95, `MPPT last=${last.toFixed(1)} pmax=${s.pmax.toFixed(1)}`)
  assert.ok(tr.every((p) => p.v >= 0))
})

test('太阳位置与倾斜面辐照：正午 > 清晨，夜间为 0，POA 不超过上限', () => {
  const noon = solarAt(31.3, 172, 12, 25, 180, 0.82)
  const morn = solarAt(31.3, 172, 7, 25, 180, 0.82)
  const night = solarAt(31.3, 172, 2, 25, 180, 0.82)
  assert.ok(noon.ghi > morn.ghi * 2)
  assert.equal(night.ghi, 0)
  assert.equal(night.poa, 0)
  assert.ok(noon.alt > morn.alt)
  assert.ok(noon.poa <= noon.ghi * 1.22 + 1e-9)
})

test('逐小时发电模拟：24 小时长度、夜间发电 0、正午有出力', () => {
  const d = simulateDay({ lat: 31.3, dayOfYear: 172, panels: 18, mod: MOD, tiltDeg: 25, azimuthDeg: 180, clearness: 0.82, ambientC: 26, inverterKW: 10, loadKWh: 18, evMode: 'night' })
  for (const k of ['pvW', 'loadW', 'ghi', 'poa', 'tempC'] as const) assert.equal((d as any)[k].length, 24)
  assert.equal(d.pvW[2], 0)
  assert.ok(d.pvW[12] > 5000, `noon pv=${d.pvW[12]}`)
  assert.ok(d.loadW[3] > 2200, 'night EV load')
  assert.ok(d.tempC[12] > d.tempC[2])
})

test('电池模型：OCV 随 SOC 单调上升，带载电压低于开路电压', () => {
  assert.ok(ocvOfSoc(0.9) > ocvOfSoc(0.1))
  assert.ok(ocvOfSoc(0.5) > 48 && ocvOfSoc(0.5) < 56)
  assert.ok(packVoltage(0.5, 3000) < ocvOfSoc(0.5))
  assert.ok(cycleLifeOfDod(0.5) > cycleLifeOfDod(0.9))
  assert.equal(cycleLifeOfDod(0.8), 6000)
  assert.ok(BATTERY.capacityKWh > 0)
})

test('调度：贪心与 DP 都满足 SOC 上下界，DP 成本不高于贪心（含折旧）', () => {
  const day = simulateDay({ lat: 31.3, dayOfYear: 172, panels: 18, mod: MOD, tiltDeg: 25, azimuthDeg: 180, clearness: 0.82, ambientC: 26, inverterKW: 10, loadKWh: 18, evMode: 'night' })
  const prices = priceCurve('js', 'tou')
  assert.equal(prices.length, 24)
  assert.ok(prices[3] < prices[12], 'valley cheaper than peak')
  const base = { pvW: day.pvW, loadW: day.loadW, prices, capacityKWh: 10.24, pMaxW: 5000, socMin: 0.1, socMax: 0.95, soc0: 0.5, effC: 0.96, effD: 0.96, degCost: 0.10 }
  const self = dispatchSelf(base)
  const dp = dispatchDP(base, 61, 13)
  for (const r of [self, dp]) {
    assert.equal(r.soc.length, 25)
    assert.equal(r.gridW.length, 24)
    for (const s of r.soc) assert.ok(s >= 0.099 && s <= 0.951, `soc out of bounds ${s}`)
    for (let h = 0; h < 24; h++) {
      assert.ok(r.chargeW[h] >= 0 && r.chargeW[h] <= 5000 + 1e-6)
      assert.ok(r.dischargeW[h] >= 0 && r.dischargeW[h] <= 5000 + 1e-6)
      near(r.gridW[h], day.loadW[h] - day.pvW[h] + r.chargeW[h] - r.dischargeW[h], 1e-6)
    }
  }
  // 公平比较：两者都计入电池度电折旧（returned cost 只含电费，不含 degCost）
  const dpTotal = dp.cost + dp.throughputKWh * base.degCost
  const selfTotal = self.cost + self.throughputKWh * base.degCost
  assert.ok(dpTotal <= selfTotal + 1e-6, `dp=${dpTotal.toFixed(3)} self=${selfTotal.toFixed(3)}`)
  // 电池容量为 0 时退化为纯电网交换
  const none = dispatchSelf({ ...base, capacityKWh: 0 })
  assert.ok(none.chargeW.every((v) => v === 0))
  assert.ok(none.cost > dp.cost, 'battery dispatch beats no battery')
  assert.ok(FEED_IN > 0 && FEED_IN < PRICE_PRESETS.js.peak)
})

test('全年收益：有储能 > 无储能节省，回收期为正且有限', () => {
  const base: FinanceInput = { lat: 31.3, panels: 18, mod: MOD, tiltDeg: 25, azimuthDeg: 180, clearness: 0.82, inverterKW: 10, loadKWh: 18, evMode: 'night', batteryKWh: 10.24, pMaxW: 5000, preset: 'js', strategy: 'tou', modulePricePerW: 1.15, inverterPricePerKW: 800, batteryPricePerKWh: 780, installPricePerKW: 600 }
  const tou = financeSim(base)
  const none = financeSim({ ...base, batteryKWh: 0, strategy: 'none' })
  assert.ok(tou.annualPVKWh > 8000, `annualPV=${tou.annualPVKWh}`)
  assert.ok(tou.annualSaving > 0 && none.annualSaving > 0)
  assert.ok(tou.capex > none.capex, 'battery adds capex')
  assert.ok(tou.annualSaving > none.annualSaving, 'TOU dispatch saves more than PV only')
  assert.ok(tou.paybackYears > 1 && tou.paybackYears < 30)
  assert.ok(tou.selfSuffRatio > 0 && tou.selfSuffRatio <= 1)
  assert.ok(tou.selfUseRatio >= 0 && tou.selfUseRatio <= 1)
  assert.ok(hourLoad(12, 'none') > 0)
})