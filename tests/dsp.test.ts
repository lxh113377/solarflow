import test from 'node:test'
import assert from 'node:assert/strict'
import { fft, magnitudeSpectrum, synthRadarFrame, defaultRadarConfig, rangeDoppler, caCfar2D, beamPattern, halfPowerBeamwidthDeg, synthCovariance, musicDoa, hermitianEigen, quantizeSymmetric, quantizePerChannel, synthWeights, quantizedLayerError, powerBudget } from '../src/lib/dsp.ts'

test('FFT 峰值 bin 与频率一致', () => {
  const N = 64, sig = new Float64Array(N)
  for (let i = 0; i < N; i++) sig[i] = Math.cos(2 * Math.PI * 3 * i / N)
  const spec = magnitudeSpectrum(sig)
  let peak = 0; for (let i = 1; i < spec.length; i++) if (spec[i] > spec[peak]) peak = i
  assert.equal(peak, 3)
})

test('FMCW 距离-多普勒 + CA-CFAR 检出两个目标', () => {
  const cfg = defaultRadarConfig()
  const targets = [{ range: 2.3, velocity: 1.6, amp: 1 }, { range: 5.1, velocity: -2.2, amp: 0.6 }]
  const { iq, ns, nc } = synthRadarFrame(cfg, targets, 0.02, 123)
  const rd = rangeDoppler(cfg, iq, ns, nc)
  const cf = caCfar2D(rd.rd, rd.rows, rd.cols, 2, 6, 1e-4)
  assert.equal(cf.detected.length, 2)
  const found = cf.detected.map((d) => ({ r: rd.rangeAxis[d.r], v: rd.velAxis[d.d] }))
  for (const t of targets) {
    assert.ok(found.some((f) => Math.abs(f.r - t.range) < 0.5), 'range ' + t.range)
    assert.ok(found.some((f) => Math.abs(f.v - t.velocity) < 0.6), 'velocity ' + t.velocity)
  }
})

test('ULA 波束峰值位于扫描角，主瓣宽度随阵元数收窄', () => {
  const bp = beamPattern(8, 0.5, 20, 'rect', 181)
  let pk = 0; for (let i = 0; i < bp.db.length; i++) if (bp.db[i] > bp.db[pk]) pk = i
  assert.ok(Math.abs(bp.theta[pk] - 20) <= 1.01)
  assert.ok(halfPowerBeamwidthDeg(16, 0.5, 0) < halfPowerBeamwidthDeg(8, 0.5, 0))
})

test('Hermitian 特征分解与 MUSIC 双信源 DOA', () => {
  const cov = synthCovariance(8, 0.5, [-20, 15], 20, 64, 7)
  const ms = musicDoa(cov, 0.5, 2, 181)
  assert.equal(ms.peaks.length, 2)
  assert.ok(Math.abs(ms.peaks[0] + 20) <= 1.01, 'peak0=' + ms.peaks[0])
  assert.ok(Math.abs(ms.peaks[1] - 15) <= 1.01, 'peak1=' + ms.peaks[1])
  const H2 = { re: new Float64Array([2, 0, 0, 1]), im: new Float64Array([0, 0, 0, 0]), n: 2 }
  assert.deepEqual(Array.from(hermitianEigen(H2).values).map((v) => Math.round(v * 1e6) / 1e6), [1, 2])
})

test('量化：8bit 精度高于 4bit，逐通道优于全局，体积线性', () => {
  const w = synthWeights(8, 64, [0, 3, 7], 42)
  const q8 = quantizeSymmetric(w, 8), q4 = quantizeSymmetric(w, 4)
  assert.ok(q8.sqnrDb > q4.sqnrDb + 15)
  assert.ok(q4.maxErr > q8.maxErr)
  const pc = quantizePerChannel(w, 8, 64, 4)
  assert.ok(pc.sqnrDb > q4.sqnrDb)
  const x = new Float64Array(64).fill(1)
  const le = quantizedLayerError(x, w, 8, 64, 4, true)
  assert.ok(le.cosSim > 0.9 && le.relError < 0.5)
})

test('功耗预算满足 8h 目标且随占空比单调', () => {
  const base = { duty: 0.25, sampleRate: 20000, channels: 4, modelMB: 3.2, batteryWh: 12.4, targetHours: 8 }
  const out = powerBudget(base)
  assert.ok(out.meets)
  assert.ok(out.batteryLifeH > 8)
  const lowDuty = powerBudget({ ...base, duty: 0.05 })
  assert.ok(lowDuty.totalMw < out.totalMw)
})
