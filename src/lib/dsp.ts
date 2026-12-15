/**
 * 星枢 NEBULA · 算法内核（纯 TypeScript，零依赖）
 * 1. radix-2 FFT（原地复数）与实数信号幅度谱
 * 2. FMCW 雷达距离-多普勒帧合成（去斜 + 2D FFT）
 * 3. 2D CA-CFAR（积分图 O(N) 实现）
 * 4. 均匀线阵方向图（阵列因子 + 窗函数 + 栅瓣检测）
 * 5. Hermitian 矩阵 Jacobi 特征分解 → MUSIC DOA
 * 6. 对称量化 / 逐通道量化 / SQNR / 矩阵乘误差
 */

export const C_LIGHT = 299_792_458

export function nextPow2(n: number): number { let p = 1; while (p < n) p <<= 1; return p }

// ---------- 1. FFT ----------
export function fft(re: Float64Array, im: Float64Array, inverse = false): void {
  const n = re.length
  if (n !== im.length || (n & (n - 1)) !== 0) throw new Error('fft: length must be a power of 2')
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) { const tr = re[i]; re[i] = re[j]; re[j] = tr; const ti = im[i]; im[i] = im[j]; im[j] = ti }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len
    const wRe = Math.cos(ang), wIm = Math.sin(ang)
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0
      const half = len >> 1
      for (let k = 0; k < half; k++) {
        const a = i + k, b = a + half
        const xr = re[b] * cr - im[b] * ci
        const xi = re[b] * ci + im[b] * cr
        re[b] = re[a] - xr; im[b] = im[a] - xi
        re[a] += xr; im[a] += xi
        const ncr = cr * wRe - ci * wIm
        ci = cr * wIm + ci * wRe; cr = ncr
      }
    }
  }
  if (inverse) { for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n } }
}

export function hann(n: number): Float64Array {
  const w = new Float64Array(n)
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1))
  return w
}

export function hamming(n: number): Float64Array {
  const w = new Float64Array(n)
  for (let i = 0; i < n; i++) w[i] = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (n - 1))
  return w
}

export function blackman(n: number): Float64Array {
  const w = new Float64Array(n)
  for (let i = 0; i < n; i++) w[i] = 0.42 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)) + 0.08 * Math.cos((4 * Math.PI * i) / (n - 1))
  return w
}

export function db(x: number, floor = -120): number {
  if (!isFinite(x) || x <= 0) return floor
  return 20 * Math.log10(x)
}

export function magnitudeSpectrum(sig: ArrayLike<number>, window?: Float64Array): Float64Array {
  const n = nextPow2(sig.length)
  const re = new Float64Array(n), im = new Float64Array(n)
  const w = window && window.length === sig.length ? window : null
  for (let i = 0; i < sig.length; i++) re[i] = sig[i] * (w ? w[i] : 1)
  fft(re, im)
  const half = n >> 1
  const mag = new Float64Array(half + 1)
  for (let i = 0; i <= half; i++) mag[i] = Math.hypot(re[i], im[i])
  return mag
}

// ---------- 2. FMCW radar frame synthesis ----------
export interface RadarTarget { range: number; velocity: number; amp: number }

export interface RadarConfig {
  fc: number          // 载频 Hz (60GHz)
  bandwidth: number   // 扫频带宽 Hz
  slope: number       // 调频斜率 Hz/s（= bandwidth / Tchirp）
  chirpTime: number   // 单 chirp 时长 s
  samplesPerChirp: number
  chirps: number
  sampleRate: number
}

export function defaultRadarConfig(): RadarConfig {
  const bandwidth = 1.2e9, chirpTime = 40e-6, samplesPerChirp = 128, chirps = 64
  return { fc: 60e9, bandwidth, slope: bandwidth / chirpTime, chirpTime, samplesPerChirp, chirps, sampleRate: samplesPerChirp / chirpTime }
}

export function lambdaOf(cfg: RadarConfig): number { return C_LIGHT / cfg.fc }
export function rangeResolution(cfg: RadarConfig): number { return C_LIGHT / (2 * cfg.bandwidth) }
export function maxRange(cfg: RadarConfig): number { return (cfg.sampleRate * C_LIGHT) / (2 * cfg.slope) }
export function velocityResolution(cfg: RadarConfig): number { return lambdaOf(cfg) / (2 * cfg.chirps * cfg.chirpTime) }
export function maxVelocity(cfg: RadarConfig): number { return lambdaOf(cfg) / (4 * cfg.chirpTime) }

/** 生成一个 chirp 帧的复数去斜基带信号（无噪声），返回 IQ 交织 Float64Array[2*(Nc*Ns)] */
export function synthRadarFrame(cfg: RadarConfig, targets: RadarTarget[], noiseAmp = 0, seed = 1): { iq: Float64Array; ns: number; nc: number } {
  const ns = cfg.samplesPerChirp, nc = cfg.chirps
  const iq = new Float64Array(ns * nc * 2)
  const lam = lambdaOf(cfg)
  let s = seed >>> 0 || 1
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
  for (let c = 0; c < nc; c++) {
    const tSlow = c * cfg.chirpTime
    for (let k = 0; k < ns; k++) {
      const t = k / cfg.sampleRate
      const idx = (c * ns + k) * 2
      let re = 0, im = 0
      for (const tg of targets) {
        const tau = (2 * tg.range) / C_LIGHT
        const fb = cfg.slope * tau
        const phase = 2 * Math.PI * (fb * t + ((2 * tg.velocity) / lam) * tSlow) + (2 * Math.PI * cfg.fc * tau) % (2 * Math.PI)
        re += tg.amp * Math.cos(phase); im += tg.amp * Math.sin(phase)
      }
      if (noiseAmp > 0) {
        // Box-Muller
        const u1 = Math.max(rand(), 1e-9), u2 = rand()
        const g = Math.sqrt(-2 * Math.log(u1))
        re += noiseAmp * g * Math.cos(2 * Math.PI * u2); im += noiseAmp * g * Math.sin(2 * Math.PI * u2)
      }
      iq[idx] = re; iq[idx + 1] = im
    }
  }
  return { iq, ns, nc }
}

export interface RangeDoppler {
  rd: Float64Array[]  // [doppler][range] 幅度（dB）
  rows: number; cols: number
  rangeAxis: Float64Array; velAxis: Float64Array
}

/** 去斜帧 → 距离 FFT（加窗）→ 多普勒 FFT（加窗），返回幅度 dB 矩阵 [nc][ns/2+1] */
export function rangeDoppler(cfg: RadarConfig, iq: Float64Array, ns: number, nc: number): RangeDoppler {
  const nRange = nextPow2(ns), nDop = nextPow2(nc)
  const rangeOut = nRange >> 1
  const winR = hann(ns), winD = hann(nc)
  const cubeRe = new Float64Array(nc * rangeOut)
  const cubeIm = new Float64Array(nc * rangeOut)
  for (let c = 0; c < nc; c++) {
    const re = new Float64Array(nRange), im = new Float64Array(nRange)
    for (let k = 0; k < ns; k++) { const idx = (c * ns + k) * 2; re[k] = iq[idx] * winR[k]; im[k] = iq[idx + 1] * winR[k] }
    fft(re, im)
    for (let r = 0; r < rangeOut; r++) { cubeRe[c * rangeOut + r] = re[r]; cubeIm[c * rangeOut + r] = im[r] }
  }
  const rd: Float64Array[] = []
  const rangeAxis = new Float64Array(rangeOut)
  for (let r = 0; r < rangeOut; r++) rangeAxis[r] = (r * cfg.sampleRate * C_LIGHT) / (2 * cfg.slope * nRange)
  const velAxis = new Float64Array(nDop)
  for (let d = 0; d < nDop; d++) {
    const v = (d < nDop / 2 ? d : d - nDop) * (lambdaOf(cfg) / (2 * nDop * cfg.chirpTime))
    velAxis[d] = v
  }
  const maxAbs = (() => { let m = 0; for (let i = 0; i < cubeRe.length; i++) { const a = Math.hypot(cubeRe[i], cubeIm[i]); if (a > m) m = a } return m || 1 })()
  // 对每个 range bin，沿 chirp 维做 FFT
  const tmpRe = new Float64Array(nDop), tmpIm = new Float64Array(nDop)
  for (let r = 0; r < rangeOut; r++) {
    tmpRe.fill(0); tmpIm.fill(0)
    for (let c = 0; c < nc; c++) { tmpRe[c] = cubeRe[c * rangeOut + r] * winD[c]; tmpIm[c] = cubeIm[c * rangeOut + r] * winD[c] }
    fft(tmpRe, tmpIm)
    for (let d = 0; d < nDop; d++) {
      if (!rd[d]) rd[d] = new Float64Array(rangeOut)
      rd[d][r] = db(Math.hypot(tmpRe[d], tmpIm[d]) / (maxAbs * ns), -140)
    }
  }
  return { rd, rows: nDop, cols: rangeOut, rangeAxis, velAxis }
}

// ---------- 3. 2D CA-CFAR (integral image) ----------
export interface CfarResult { mask: Uint8Array; threshold: Float64Array; detected: { d: number; r: number; mag: number }[] }

export function caCfar2D(rd: Float64Array[], rows: number, cols: number, guard: number, train: number, pfa = 1e-4): CfarResult {
  const flat = new Float64Array(rows * cols)
  for (let d = 0; d < rows; d++) for (let r = 0; r < cols; r++) flat[d * cols + r] = rd[d][r]
  // 积分图（按线性功率）
  const pw = new Float64Array(rows * cols)
  for (let i = 0; i < pw.length; i++) pw[i] = Math.pow(10, flat[i] / 10)
  const sat = new Float64Array((rows + 1) * (cols + 1))
  for (let d = 0; d < rows; d++) {
    let rowSum = 0
    for (let r = 0; r < cols; r++) {
      rowSum += pw[d * cols + r]
      sat[(d + 1) * (cols + 1) + (r + 1)] = sat[d * (cols + 1) + (r + 1)] + rowSum
    }
  }
  const box = (d0: number, d1: number, r0: number, r1: number) => {
    const dd0 = Math.max(0, d0), dd1 = Math.min(rows, d1), rr0 = Math.max(0, r0), rr1 = Math.min(cols, r1)
    if (dd1 <= dd0 || rr1 <= rr0) return { sum: 0, n: 0 }
    const s = sat[dd1 * (cols + 1) + rr1] - sat[dd0 * (cols + 1) + rr1] - sat[dd1 * (cols + 1) + rr0] + sat[dd0 * (cols + 1) + rr0]
    return { sum: s, n: (dd1 - dd0) * (rr1 - rr0) }
  }
  // CA-CFAR 门限因子 α = N*(Pfa^(-1/N) - 1)，N 为参考单元总数（环形近似）
  const total = (2 * (train + guard) + 1) ** 2 - (2 * guard + 1) ** 2
  const alpha = total * (Math.pow(pfa, -1 / total) - 1)
  const mask = new Uint8Array(rows * cols)
  const threshold = new Float64Array(rows * cols)
  const detected: CfarResult['detected'] = []
  for (let d = 0; d < rows; d++) {
    for (let r = 0; r < cols; r++) {
      const outer = box(d - train - guard, d + train + guard + 1, r - train - guard, r + train + guard + 1)
      const inner = box(d - guard, d + guard + 1, r - guard, r + guard + 1)
      const n = outer.n - inner.n
      const noise = n > 0 ? (outer.sum - inner.sum) / n : 0
      const th = alpha * noise
      threshold[d * cols + r] = th
      if (pw[d * cols + r] > th) { mask[d * cols + r] = 1; detected.push({ d, r, mag: flat[d * cols + r] }) }
    }
  }
  // 保留局部极大值，去掉扩展旁瓣带来的重复检测（多普勒维环形，处理快时间-慢时间边缘的环绕）
  const kept: CfarResult['detected'] = []
  for (const c of detected) {
    let best = true
    for (let dd = -2; dd <= 2 && best; dd++) for (let rr = -2; rr <= 2; rr++) {
      if (!dd && !rr) continue
      const nd = ((c.d + dd) % rows + rows) % rows, nr = c.r + rr
      if (nr < 0 || nr >= cols) continue
      const v = flat[nd * cols + nr]
      if (v > c.mag || (v === c.mag && (dd < 0 || (dd === 0 && rr < 0)))) { best = false; break }
    }
    if (best) kept.push(c)
  }
  // 去掉紧邻已保留强峰的弱检测（环绕距离 ≤ 2 bin）
  kept.sort((a, b) => b.mag - a.mag)
  const final: CfarResult['detected'] = []
  for (const c of kept) {
    let near = false
    for (const k of final) {
      const dd = Math.min(Math.abs(c.d - k.d), rows - Math.abs(c.d - k.d))
      const dr = Math.abs(c.r - k.r)
      if (dd <= 2 && dr <= 2) { near = true; break }
    }
    if (!near) final.push(c)
  }
  final.sort((a, b) => b.mag - a.mag)
  return { mask, threshold, detected: final }
  return { mask, threshold, detected: kept }
}

// ---------- 4. ULA beamforming ----------
export function arrayFactorDb(n: number, dLambda: number, thetaDeg: number, scanDeg: number, window?: Float64Array): number {
  const k = 2 * Math.PI * dLambda
  const th = (thetaDeg * Math.PI) / 180, sc = (scanDeg * Math.PI) / 180
  let re = 0, im = 0
  for (let i = 0; i < n; i++) {
    const w = window ? window[i] : 1
    const ph = k * i * (Math.sin(th) - Math.sin(sc))
    re += w * Math.cos(ph); im += w * Math.sin(ph)
  }
  let wsum = 0; for (let i = 0; i < n; i++) wsum += window ? window[i] : 1
  return 20 * Math.log10(Math.max(1e-9, Math.hypot(re, im) / wsum))
}

export function beamPattern(n: number, dLambda: number, scanDeg: number, windowName: 'rect' | 'hann' | 'hamming' | 'blackman', points = 361): { theta: Float64Array; db: Float64Array } {
  const win = windowName === 'hann' ? hann(n) : windowName === 'hamming' ? hamming(n) : windowName === 'blackman' ? blackman(n) : undefined
  const theta = new Float64Array(points), out = new Float64Array(points)
  for (let i = 0; i < points; i++) { const th = -90 + (180 * i) / (points - 1); theta[i] = th; out[i] = arrayFactorDb(n, dLambda, th, scanDeg, win) }
  return { theta, db: out }
}

export function gratingLobe(dLambda: number): number | null {
  // 栅瓣出现条件：d/λ ≥ 1/(1+|sinθ0|)
  if (dLambda >= 1) return 0
  return null
}

export function halfPowerBeamwidthDeg(n: number, dLambda: number, scanDeg: number): number {
  // 数值搜索：主瓣 -3dB 宽度
  const peak = arrayFactorDb(n, dLambda, scanDeg, scanDeg)
  let lo = scanDeg, hi = scanDeg
  for (let x = scanDeg; x >= -90; x -= 0.05) { if (arrayFactorDb(n, dLambda, x, scanDeg) >= peak - 3) lo = x; else break }
  for (let x = scanDeg; x <= 90; x += 0.05) { if (arrayFactorDb(n, dLambda, x, scanDeg) >= peak - 3) hi = x; else break }
  return Math.max(0, hi - lo)
}

// ---------- 5. MUSIC DOA (Hermitian Jacobi) ----------
export interface ComplexMatrix { re: Float64Array; im: Float64Array; n: number }

export function steeringVector(n: number, dLambda: number, thetaDeg: number): { re: Float64Array; im: Float64Array } {
  const k = 2 * Math.PI * dLambda, s = Math.sin((thetaDeg * Math.PI) / 180)
  const re = new Float64Array(n), im = new Float64Array(n)
  for (let i = 0; i < n; i++) { const ph = k * i * s; re[i] = Math.cos(ph); im[i] = Math.sin(ph) }
  return { re, im }
}

/** 由角度列表合成阵列协方差 R = Σ a(θ)a(θ)^H + σ²I */
export function synthCovariance(n: number, dLambda: number, angles: number[], snrDb: number, snapshots = 64, seed = 7): ComplexMatrix {
  const re = new Float64Array(n * n), im = new Float64Array(n * n)
  const p = Math.pow(10, snrDb / 10)
  for (const ang of angles) {
    const a = steeringVector(n, dLambda, ang)
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      // a_r * conj(a_c)
      re[r * n + c] += p * (a.re[r] * a.re[c] + a.im[r] * a.im[c])
      im[r * n + c] += p * (a.im[r] * a.re[c] - a.re[r] * a.im[c])
    }
  }
  // 噪声项 + 采样有限性（小随机扰动保持 Hermitian）
  let s = seed >>> 0 || 1
  const rand = () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296 - 0.5 }
  const jitter = 1 / Math.sqrt(snapshots) * Math.sqrt(p)
  for (let r = 0; r < n; r++) {
    re[r * n + r] += 1
    for (let c = r + 1; c < n; c++) {
      const e1 = rand() * jitter * 0.25, e2 = rand() * jitter * 0.25
      re[r * n + c] += e1; re[c * n + r] += e1
      im[r * n + c] += e2; im[c * n + r] -= e2
    }
  }
  return { re, im, n }
}

// 实对称矩阵 Jacobi 特征分解（列向量为特征向量），为 Hermitian 复特征分解提供可靠底座
export function jacobiEigenReal(aIn: Float64Array, n: number): { values: Float64Array; vectors: Float64Array } {
  const a = Float64Array.from(aIn)
  const v = new Float64Array(n * n)
  for (let i = 0; i < n; i++) v[i * n + i] = 1
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += a[p * n + q] ** 2
    if (off < 1e-26) break
    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = a[p * n + q]
        if (Math.abs(apq) < 1e-16) continue
        const theta = (a[q * n + q] - a[p * n + p]) / (2 * apq)
        const t = (theta >= 0 ? 1 : -1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1))
        const c = 1 / Math.sqrt(t * t + 1), sn = t * c
        // 旋转 A 的行
        for (let k = 0; k < n; k++) {
          const akp = a[k * n + p], akq = a[k * n + q]
          a[k * n + p] = c * akp - sn * akq
          a[k * n + q] = sn * akp + c * akq
        }
        // 旋转 A 的列
        for (let k = 0; k < n; k++) {
          const apk = a[p * n + k], aqk = a[q * n + k]
          a[p * n + k] = c * apk - sn * aqk
          a[q * n + k] = sn * apk + c * aqk
        }
        // 累积特征向量 V = V * J
        for (let k = 0; k < n; k++) {
          const vkp = v[k * n + p], vkq = v[k * n + q]
          v[k * n + p] = c * vkp - sn * vkq
          v[k * n + q] = sn * vkp + c * vkq
        }
      }
    }
  }
  const values = new Float64Array(n)
  for (let i = 0; i < n; i++) values[i] = a[i * n + i]
  return { values, vectors: v }
}

/**
 * Hermitian 矩阵特征分解：把 H = A + iB 嵌入为实对称矩阵 M = [[A, -B], [B, A]]（2n×2n），
 * 实 Jacobi 后把每个二重特征值对应的实特征向量 [x; y] 还原为复特征向量 x + iy。
 * 返回 values 升序、vectors 的列与之一一对应。
 */
export function hermitianEigen(m: ComplexMatrix): { values: Float64Array; vectors: ComplexMatrix } {
  const { n } = m
  const N2 = 2 * n
  const M = new Float64Array(N2 * N2)
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      M[r * N2 + c] = m.re[r * n + c]
      M[r * N2 + c + n] = -m.im[r * n + c]
      M[(r + n) * N2 + c] = m.im[r * n + c]
      M[(r + n) * N2 + c + n] = m.re[r * n + c]
    }
  }
  const { values: v2, vectors: u2 } = jacobiEigenReal(M, N2)
  const order = Array.from(v2.keys()).sort((a, b) => v2[a] - v2[b])
  const values = new Float64Array(n)
  const re = new Float64Array(n * n), im = new Float64Array(n * n)
  for (let j = 0; j < n; j++) {
    const idxA = order[2 * j], idxB = order[2 * j + 1]
    values[j] = (v2[idxA] + v2[idxB]) / 2
    // 取第一个实特征向量 [x; y] → z = x + iy
    let norm = 0
    for (let r = 0; r < n; r++) {
      const x = u2[r * N2 + idxA], y = u2[(r + n) * N2 + idxA]
      re[r * n + j] = x; im[r * n + j] = y
      norm += x * x + y * y
    }
    norm = Math.sqrt(norm) || 1
    for (let r = 0; r < n; r++) { re[r * n + j] /= norm; im[r * n + j] /= norm }
  }
  return { values, vectors: { re, im, n } }
}

export interface MusicResult { theta: Float64Array; spectrumDb: Float64Array; peaks: number[]; eigenvalues: Float64Array }

export function musicDoa(cov: ComplexMatrix, dLambda: number, sources: number, points = 181): MusicResult {
  const { n } = cov
  const eig = hermitianEigen(cov)
  const order = Array.from(eig.values.keys()).sort((a, b) => eig.values[a] - eig.values[b])
  const noiseCount = Math.max(1, Math.min(n - 1, n - sources))
  const theta = new Float64Array(points), spec = new Float64Array(points)
  for (let i = 0; i < points; i++) {
    const th = -90 + (180 * i) / (points - 1)
    theta[i] = th
    const a = steeringVector(n, dLambda, th)
    let denom = 0
    for (let k = 0; k < noiseCount; k++) {
      const col = order[k]
      let re = 0, im = 0
      for (let r = 0; r < n; r++) {
        const vr = eig.vectors.re[r * n + col], vi = eig.vectors.im[r * n + col]
        re += a.re[r] * vr + a.im[r] * vi
        im += a.re[r] * vi - a.im[r] * vr
      }
      denom += re * re + im * im
    }
    spec[i] = 1 / Math.max(denom, 1e-14)
  }
  const maxS = Math.max(...spec)
  const spectrumDb = new Float64Array(points)
  for (let i = 0; i < points; i++) spectrumDb[i] = 10 * Math.log10(Math.max(spec[i] / maxS, 1e-12))
  const cand: { i: number; v: number }[] = []
  for (let i = 1; i < points - 1; i++) if (spec[i] > spec[i - 1] && spec[i] >= spec[i + 1]) cand.push({ i, v: spec[i] })
  cand.sort((a, b) => b.v - a.v)
  const peaks = cand.slice(0, sources).map((c) => theta[c.i]).sort((a, b) => a - b)
  const eigenvalues = new Float64Array(n)
  for (let i = 0; i < n; i++) eigenvalues[i] = eig.values[order[n - 1 - i]]
  return { theta, spectrumDb, peaks, eigenvalues }
}

// ---------- 6. Quantization ----------
export interface QuantResult { bits: number; scale: number; sqnrDb: number; maxErr: number; q: Int32Array; deq: Float64Array }

export function quantizeSymmetric(w: ArrayLike<number>, bits: number): QuantResult {
  const levels = 2 ** (bits - 1) - 1
  let maxAbs = 0
  for (let i = 0; i < w.length; i++) maxAbs = Math.max(maxAbs, Math.abs(w[i]))
  const scale = maxAbs / (levels || 1)
  const q = new Int32Array(w.length), deq = new Float64Array(w.length)
  let sig = 0, err = 0, maxErr = 0
  for (let i = 0; i < w.length; i++) {
    const qi = scale > 0 ? Math.max(-levels, Math.min(levels, Math.round(w[i] / scale))) : 0
    q[i] = qi; deq[i] = qi * scale
    const e = w[i] - deq[i]
    sig += w[i] * w[i]; err += e * e; maxErr = Math.max(maxErr, Math.abs(e))
  }
  const sqnrDb = err > 0 ? 10 * Math.log10(sig / err) : 120
  return { bits, scale, sqnrDb, maxErr, q, deq }
}

/** 逐通道（per-channel）对称量化：把 w 视为 [channels][k]，每行独立 scale */
export function quantizePerChannel(w: Float64Array, channels: number, k: number, bits: number): { sqnrDb: number; scales: Float64Array } {
  const levels = 2 ** (bits - 1) - 1
  const scales = new Float64Array(channels)
  let sig = 0, err = 0
  for (let c = 0; c < channels; c++) {
    let maxAbs = 0
    for (let i = 0; i < k; i++) maxAbs = Math.max(maxAbs, Math.abs(w[c * k + i]))
    const scale = maxAbs / (levels || 1); scales[c] = scale
    for (let i = 0; i < k; i++) {
      const x = w[c * k + i]
      const q = scale > 0 ? Math.max(-levels, Math.min(levels, Math.round(x / scale))) : 0
      const e = x - q * scale
      sig += x * x; err += e * e
    }
  }
  return { sqnrDb: err > 0 ? 10 * Math.log10(sig / err) : 120, scales }
}

/** 确定性 PRNG（mulberry32），用于可复现的权重分布 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

export function gaussian(rng: () => number, sigma = 1): number {
  const u = Math.max(rng(), 1e-12), v = rng()
  return sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

/** 生成带离群通道的模拟权重（LLM/CNN 权重的典型重尾分布） */
export function synthWeights(channels: number, k: number, outlierIdx = [0, 3, 7], seed = 42): Float64Array {
  const rng = mulberry32(seed)
  const w = new Float64Array(channels * k)
  for (let c = 0; c < channels; c++) {
    const sigma = outlierIdx.includes(c) ? 3.4 : 1.0
    for (let i = 0; i < k; i++) w[c * k + i] = gaussian(rng, sigma) + (outlierIdx.includes(c) ? 1.2 : 0)
  }
  return w
}

/** 模拟一层 y = x W^T 的量化误差（x 为随机激活，W 为 weight，b 为偏置） */
export function quantizedLayerError(x: Float64Array, w: Float64Array, outChannels: number, inFeatures: number, bits: number, perChannel: boolean): { relError: number; cosSim: number } {
  const qr = perChannel ? null : quantizeSymmetric(w, bits)
  const levels = 2 ** (bits - 1) - 1
  let sig = 0, err = 0, dot = 0, n1 = 0, n2 = 0
  for (let o = 0; o < outChannels; o++) {
    let scale = 0; if (perChannel) { let m = 0; for (let i = 0; i < inFeatures; i++) m = Math.max(m, Math.abs(w[o * inFeatures + i])); scale = m / levels }
    let yf = 0, yq = 0
    for (let i = 0; i < inFeatures; i++) {
      const wi = w[o * inFeatures + i]
      const wq = perChannel ? Math.round(wi / scale) * scale : qr!.deq[o * inFeatures + i]
      yf += x[i] * wi; yq += x[i] * wq
    }
    const e = yf - yq; sig += yf * yf; err += e * e; dot += yf * yq; n1 += yf * yf; n2 += yq * yq
  }
  return { relError: sig > 0 ? Math.sqrt(err / sig) : 0, cosSim: dot / Math.sqrt(n1 * n2 || 1) }
}

// ---------- 7. 功耗与热预算 ----------
export interface BudgetInput { duty: number; sampleRate: number; channels: number; modelMB: number; batteryWh: number; targetHours: number }
export interface BudgetOutput { radarMw: number; micMw: number; npuMw: number; socMw: number; socleMw: number; totalMw: number; batteryLifeH: number; thermalC: number; meets: boolean; parts: { label: string; mw: number; color: string }[] }

export function powerBudget(i: BudgetInput): BudgetOutput {
  // 简化但自洽的功耗模型（数字来源于数据手册量级，用于演示趋势与预算平衡）
  const radarActiveMw = 180 * (i.channels / 4)
  const radarMw = radarActiveMw * i.duty + 4
  const micMw = (0.6 + i.sampleRate / 16000 * 1.2) * i.channels + 2
  const npuMopsPerW = 6000  // INT8 有效算力 TOPS/W 近似
  const inferMops = (i.modelMB * 1024 * 1024 * 2) / 1e6 * 20 // 每帧近似 MAC 量
  const npuMw = Math.max(8, (inferMops / npuMopsPerW) * 1000 * 0.8) + 6
  const socMw = 120 + (i.sampleRate / 16000) * 20
  const socleMw = 18
  const totalMw = radarMw + micMw + npuMw + socMw + socleMw
  const batteryLifeH = (i.batteryWh * 1000) / totalMw
  const thermalC = 28 + totalMw * 0.0065
  const parts = [
    { label: '雷达前端', mw: radarMw, color: '#22d3ee' },
    { label: '麦克风阵列', mw: micMw, color: '#818cf8' },
    { label: 'NPU 推理', mw: npuMw, color: '#fbbf24' },
    { label: 'SoC 主控', mw: socMw, color: '#f43f8e' },
    { label: 'SoC 待机', mw: socleMw, color: '#34d399' }
  ]
  return { radarMw, micMw, npuMw, socMw, socleMw, totalMw, batteryLifeH, thermalC, meets: batteryLifeH >= i.targetHours, parts }
}
