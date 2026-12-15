/** 轻量 Canvas 2D 绘图：适配 DPR、坐标轴、折线、柱状、热力格 */
export interface Box { x: number; y: number; w: number; h: number }
export function fit(cv: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr))
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
  const ctx = cv.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  return ctx
}
export const C = { ink: '#f3ead8', ink2: '#bcae96', ink3: '#857a66', line: 'rgba(243,234,216,.14)', ember: '#ff5b1a', amber: '#ffb347', gold: '#ffd27a', cyan: '#7fe3ef', green: '#74e0a4', red: '#ff6b5e', violet: '#b9a6ff' }
export function axes(ctx: CanvasRenderingContext2D, b: Box, x0: number, x1: number, y0: number, y1: number, xl?: string, yl?: string, xt = 6, yt = 4, fx?: (v: number) => string, fy?: (v: number) => string) {
  const xs = (v: number) => b.x + ((v - x0) / (x1 - x0)) * b.w
  const ys = (v: number) => b.y + b.h - ((v - y0) / (y1 - y0)) * b.h
  ctx.save(); ctx.font = '10px ui-monospace, Consolas, monospace'; ctx.fillStyle = C.ink3; ctx.strokeStyle = C.line; ctx.lineWidth = 1
  for (let i = 0; i <= xt; i++) { const v = x0 + ((x1 - x0) * i) / xt; const x = Math.round(xs(v)) + 0.5; ctx.beginPath(); ctx.moveTo(x, b.y); ctx.lineTo(x, b.y + b.h); ctx.stroke(); ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(fx ? fx(v) : String(Math.round(v * 100) / 100), x, b.y + b.h + 6) }
  for (let i = 0; i <= yt; i++) { const v = y0 + ((y1 - y0) * i) / yt; const y = Math.round(ys(v)) + 0.5; ctx.beginPath(); ctx.moveTo(b.x, y); ctx.lineTo(b.x + b.w, y); ctx.stroke(); ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(fy ? fy(v) : String(Math.round(v * 100) / 100), b.x - 8, y) }
  if (xl) { ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(xl, b.x + b.w / 2, b.y + b.h + 22) }
  if (yl) { ctx.save(); ctx.translate(b.x - 34, b.y + b.h / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText(yl, 0, 0); ctx.restore() }
  ctx.restore()
  return { xs, ys }
}
export function line(ctx: CanvasRenderingContext2D, xs: (v: number) => number, ys: (v: number) => number, pts: [number, number][], color: string, w = 1.8, dash?: number[]) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.setLineDash(dash ?? [])
  pts.forEach((p, i) => { const x = xs(p[0]), y = ys(p[1]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y) })
  ctx.stroke(); ctx.restore()
}
export function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) { ctx.save(); ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore() }
export function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) { ctx.save(); ctx.fillStyle = color; ctx.fillRect(x, y, w, h); ctx.restore() }
