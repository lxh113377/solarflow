import { fft, magnitudeSpectrum, synthRadarFrame, defaultRadarConfig, rangeDoppler, caCfar2D, beamPattern, halfPowerBeamwidthDeg, synthCovariance, musicDoa, hermitianEigen, quantizeSymmetric, quantizePerChannel, synthWeights, quantizedLayerError, powerBudget, synthWeights as sw } from '../src/lib/dsp.ts'

// FFT sanity: 8-bin real sine at k=3
const N = 64, sig = new Float64Array(N)
for (let i = 0; i < N; i++) sig[i] = Math.cos(2 * Math.PI * 3 * i / N)
const spec = magnitudeSpectrum(sig)
let peak = 0; for (let i = 1; i < spec.length; i++) if (spec[i] > spec[peak]) peak = i
console.log('FFT peak bin (expect 3):', peak, 'mag', spec[peak].toFixed(1))

// Radar
const cfg = defaultRadarConfig()
const targets = [{ range: 2.3, velocity: 1.6, amp: 1 }, { range: 5.1, velocity: -2.2, amp: 0.6 }]
const { iq, ns, nc } = synthRadarFrame(cfg, targets, 0.02, 123)
const rd = rangeDoppler(cfg, iq, ns, nc)
const cf = caCfar2D(rd.rd, rd.rows, rd.cols, 2, 6, 1e-4)
console.log('CFAR detections:', cf.detected.length, cf.detected.slice(0,4).map(d => ({ r: rd.rangeAxis[d.r].toFixed(2), v: rd.velAxis[d.d].toFixed(2), mag: d.mag.toFixed(1) })))
// 2x2 Hermitian eig check
const H2 = { re: new Float64Array([2, 0, 0, 1]), im: new Float64Array([0, 0, 0, 0]), n: 2 };
console.log('2x2 eig (expect 1,2):', Array.from(hermitianEigen(H2).values));

// Beam
const bp = beamPattern(8, 0.5, 0, 'rect', 181)
let bpk = 0; for (let i = 0; i < bp.db.length; i++) if (bp.db[i] > bp.db[bpk]) bpk = i
console.log('Beam peak theta:', bp.theta[bpk], 'hpBW:', halfPowerBeamwidthDeg(8, 0.5, 0).toFixed(1))

// MUSIC
const cov = synthCovariance(8, 0.5, [-20, 15], 20, 64, 7)
const ms = musicDoa(cov, 0.5, 2, 181)
console.log('MUSIC peaks (expect ~-20, 15):', ms.peaks.map(x => x.toFixed(1)), 'eig:', Array.from(ms.eigenvalues).map(v => v.toFixed(2)))

// Quant
const w = synthWeights(8, 64, [0, 3, 7], 42)
for (const bits of [8, 4, 2]) { const q = quantizeSymmetric(w, bits); console.log('sym', bits, 'bit SQNR', q.sqnrDb.toFixed(2)) }
const pc = quantizePerChannel(w, 8, 64, 4); console.log('per-channel 4bit SQNR', pc.sqnrDb.toFixed(2))

console.log('budget', powerBudget({ duty: .25, sampleRate: 20000, channels: 4, modelMB: 3.2, batteryWh: 12.4, targetHours: 8 }))
