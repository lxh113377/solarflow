/** 轻量 Canvas 2D 绘图工具（零依赖，自动适配 DPR） */

export interface Rect { x: number; y: number; w: number; h: number }

export function fitCanvas(canvas: HTMLCanvasElement, cssW: number, cssH: number, dprLimit = 2): CanvasRenderingContext2D {
  const dpr = Math.min(window.devicePixelRatio || 1, dprLimit)
  const w = Math.max(1, Math.round(cssW * dpr)), h = Math.max(1, Math.round(cssH * dpr))
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, cssW, cssH)
  return ctx
}

export const PALETTE = { cyan: '#22d3ee', cyanHi: '#6dfefb', indigo: '#818cf8', magenta: '#f43f8e', gold: '#fbbf24', green: '#34d399', muted: '#64719a', line: 'rgba(148,163,196,.18)', ink: '#e9eefc' }

export function drawFrame(ctx: CanvasRenderingContext2D, W: number, H: number, pad: Partial<{ l: number; r: number; t: number; b: number }> = {}): Rect {
  const l = pad.l ?? 46, r = pad.r ?? 14, t = pad.t ?? 14, b = pad.b ?? 30
  ctx.save()
  ctx.fillStyle = 'rgba(4,7,20,.6)'; ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = PALETTE.line; ctx.lineWidth = 1
  ctx.strokeRect(l + 0.5, t + 0.5, W - l - r - 1, H - t - b - 1)
  ctx.restore()
  return { x: l, y: t, w: W - l - r, h: H - t - b }
}

export function niceTicks(min: number, max: number, count = 5): number[] {
  if (max === min) return [min]
  const span = max - min, step0 = span / count
  const mag = 10 ** Math.floor(Math.log10(step0))
  const norm = step0 / mag
  const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag
  const start = Math.ceil(min / step) * step
  const out: number[] = []
  for (let v = start; v <= max + step * 1e-6; v += step) out.push(Number(v.toFixed(8)))
  return out
}

export interface AxesOpts { xMin: number; xMax: number; yMin: number; yMax: number; xLabel?: string; yLabel?: string; xTicks?: number; yTicks?: number; fmtX?: (v: number) => string; fmtY?: (v: number) => string }

export function axes(ctx: CanvasRenderingContext2D, box: Rect, o: AxesOpts): { xs: (v: number) => number; ys: (v: number) => number } {
  const xs = (v: number) => box.x + ((v - o.xMin) / (o.xMax - o.xMin)) * box.w
  const ys = (v: number) => box.y + box.h - ((v - o.yMin) / (o.yMax - o.yMin)) * box.h
  ctx.save()
  ctx.font = '10px ui-monospace, Consolas, monospace'
  ctx.fillStyle = PALETTE.muted; ctx.strokeStyle = PALETTE.line; ctx.lineWidth = 1
  for (const t of niceTicks(o.xMin, o.xMax, o.xTicks ?? 6)) {
    const x = Math.round(xs(t)) + 0.5
    if (x < box.x - 1 || x > box.x + box.w + 1) continue
    ctx.beginPath(); ctx.moveTo(x, box.y); ctx.lineTo(x, box.y + box.h); ctx.stroke()
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText((o.fmtX ?? ((v) => String(v)))(t), x, box.y + box.h + 6)
  }
  for (const t of niceTicks(o.yMin, o.yMax, o.yTicks ?? 4)) {
    const y = Math.round(ys(t)) + 0.5
    if (y < box.y - 1 || y > box.y + box.h + 1) continue
    ctx.beginPath(); ctx.moveTo(box.x, y); ctx.lineTo(box.x + box.w, y); ctx.stroke()
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle'
    ctx.fillText((o.fmtY ?? ((v) => String(v)))(t), box.x - 8, y)
  }
  if (o.xLabel) { ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillStyle = PALETTE.muted; ctx.fillText(o.xLabel, box.x + box.w, box.y + box.h + 26) }
  if (o.yLabel) { ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = PALETTE.muted; ctx.fillText(o.yLabel, 6, 4) }
  ctx.restore()
  return { xs, ys }
}

let boxX: [number, number] = [0, 1]
let boxY: [number, number] = [0, 1]

export function setDomain(xMin: number, xMax: number, yMin: number, yMax: number): void { boxX = [xMin, xMax]; boxY = [yMin, yMax] }

export function plotLine(ctx: CanvasRenderingContext2D, xs: (v: number) => number, ys: (v: number) => number, x: ArrayLike<number>, y: ArrayLike<number>, color: string, lineWidth = 1.6, dash?: number[]): void {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = lineWidth; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; if (dash) ctx.setLineDash(dash)
  ctx.beginPath()
  for (let i = 0; i < x.length; i++) { const px = xs(x[i]), py = ys(y[i]); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py) }
  ctx.stroke(); ctx.restore()
}

export function fillUnder(ctx: CanvasRenderingContext2D, xs: (v: number) => number, ys: (v: number) => number, x: ArrayLike<number>, y: ArrayLike<number>, baseY: number, colorTop: string, colorBottom = 'rgba(0,0,0,0)'): void {
  ctx.save(); ctx.beginPath(); ctx.moveTo(xs(x[0]), baseY)
  for (let i = 0; i < x.length; i++) ctx.lineTo(xs(x[i]), ys(y[i]))
  ctx.lineTo(xs(x[x.length - 1]), baseY); ctx.closePath()
  const g = ctx.createLinearGradient(0, ys(Math.max(...Array.from(y))), 0, baseY)
  g.addColorStop(0, colorTop); g.addColorStop(1, colorBottom); ctx.fillStyle = g; ctx.fill(); ctx.restore()
}

export function scatter(ctx: CanvasRenderingContext2D, xs: (v: number) => number, ys: (v: number) => number, x: ArrayLike<number>, y: ArrayLike<number>, color: string, r = 2.2, alpha = 0.9): void {
  ctx.save(); ctx.fillStyle = color; ctx.globalAlpha = alpha
  for (let i = 0; i < x.length; i++) { ctx.beginPath(); ctx.arc(xs(x[i]), ys(y[i]), r, 0, Math.PI * 2); ctx.fill() }
  ctx.restore()
}

export function barPlot(ctx: CanvasRenderingContext2D, box: Rect, values: ArrayLike<number>, colors: string[] | string, yMax: number, labels?: string[]): void {
  const n = values.length; const bw = box.w / n; const gap = Math.min(8, bw * 0.22)
  ctx.save(); ctx.font = '10px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
  for (let i = 0; i < n; i++) {
    const h = Math.max(0, Math.min(1, values[i] / yMax)) * box.h
    const x = box.x + i * bw + gap / 2, y = box.y + box.h - h, w = bw - gap
    ctx.fillStyle = Array.isArray(colors) ? colors[i % colors.length] : colors
    ctx.beginPath(); const r = Math.min(4, w / 3); ctx.moveTo(x, y + h); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill()
    if (labels && labels[i]) { ctx.fillStyle = PALETTE.muted; ctx.fillText(labels[i], x + w / 2, box.y + box.h + 6) }
  }
  ctx.restore()
}

export function heatColor(t: number): [number, number, number] {
  // 0..1 → 深空蓝 → 青 → 金 → 品红（感知均匀近似）
  const stops: [number, number, number][] = [[5, 8, 22], [13, 40, 90], [22, 211, 238], [251, 191, 36], [244, 63, 142]]
  const x = Math.max(0, Math.min(0.999, t)) * (stops.length - 1)
  const i = Math.floor(x), f = x - i
  const a = stops[i], b = stops[i + 1]
  return [Math.round(a[0] + (b[0] - a[0]) * f), Math.round(a[1] + (b[1] - a[1]) * f), Math.round(a[2] + (b[2] - a[2]) * f)]
}
