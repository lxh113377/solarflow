import { onBeforeUnmount, onMounted, watch } from 'vue'
import { useUiStore } from '@/stores/ui'

interface Star { x: number; y: number; z: number; r: number; tw: number; hue: number }

/**
 * 星枢背景引擎 —— 原生 Canvas 2D 三层视差星野 + 星云光斑 + 流星。
 * 性能设计：
 *  1) DPR 上限 1.5，避免 4K 高分屏下像素量爆炸；
 *  2) 星云层离屏预渲染一次，主循环只 blit；
 *  3) document.visibilitychange 自动暂停，不在后台空转；
 *  4) 自适应质量：连续 2s 低于 45fps 自动减少星点数与 DPR；
 *  5) prefers-reduced-motion 时仅绘制一帧静态星空。
 */
export function useBackground() {
  const ui = useUiStore()
  let raf = 0
  let running = false
  let canvas: HTMLCanvasElement | null = null
  let ctx: CanvasRenderingContext2D | null = null
  let stars: Star[] = []
  let nebula: HTMLCanvasElement | null = null
  let w = 0, h = 0, dpr = 1
  let quality = 1
  let frames = 0, acc = 0, lastFpsPush = 0, lowStreak = 0
  let last = 0
  let shoot: { x: number; y: number; vx: number; vy: number; life: number; max: number } | null = null
  let nextShoot = 3000
  let t0 = 0

  function resize() {
    if (!canvas) return
    dpr = Math.min(window.devicePixelRatio || 1, quality >= 1 ? 1.5 : 1)
    w = window.innerWidth; h = window.innerHeight
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px'
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
    buildStars()
    buildNebula()
  }

  function buildStars() {
    const area = w * h
    const base = Math.min(240, Math.max(80, Math.round(area / 9000)))
    const count = Math.round(base * quality)
    stars = Array.from({ length: count }, () => {
      const z = Math.random()
      return {
        x: Math.random() * w, y: Math.random() * h, z,
        r: 0.35 + z * 1.35 * (Math.random() < 0.08 ? 1.9 : 1),
        tw: Math.random() * Math.PI * 2,
        hue: Math.random() < 0.22 ? 190 : Math.random() < 0.5 ? 230 : 275
      }
    })
  }

  function buildNebula() {
    const n = document.createElement('canvas')
    n.width = Math.max(320, Math.round(w / 2)); n.height = Math.max(180, Math.round(h / 2))
    const c = n.getContext('2d')!
    const blobs = [
      { x: 0.16, y: 0.22, r: 0.42, c: '34,211,238', a: 0.15 },
      { x: 0.84, y: 0.18, r: 0.4, c: '129,140,248', a: 0.17 },
      { x: 0.68, y: 0.82, r: 0.5, c: '244,63,142', a: 0.12 },
      { x: 0.26, y: 0.86, r: 0.38, c: '168,85,247', a: 0.11 }
    ]
    for (const b of blobs) {
      const cx = b.x * n.width, cy = b.y * n.height, rad = b.r * Math.max(n.width, n.height)
      const g = c.createRadialGradient(cx, cy, 0, cx, cy, rad)
      g.addColorStop(0, `rgba(${b.c},${b.a})`); g.addColorStop(0.55, `rgba(${b.c},${b.a * 0.35})`); g.addColorStop(1, 'rgba(0,0,0,0)')
      c.fillStyle = g; c.fillRect(0, 0, n.width, n.height)
    }
    nebula = n
  }

  function draw(now: number) {
    if (!ctx || !canvas) return
    const t = (now - t0) / 1000
    ctx.clearRect(0, 0, w, h)
    // 深空渐变底
    const bg = ctx.createLinearGradient(0, 0, w * 0.4, h)
    bg.addColorStop(0, '#050816'); bg.addColorStop(0.55, '#070b24'); bg.addColorStop(1, '#0a0620')
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h)
    if (nebula) {
      ctx.globalAlpha = 0.9
      ctx.drawImage(nebula, 0, 0, w, h)
      ctx.globalAlpha = 1
    }
    // 星点
    for (const s of stars) {
      const tw = 0.65 + 0.35 * Math.sin(t * (0.5 + s.z) + s.tw)
      const hue = 195 + (s.hue - 195) * 0.55
      ctx.beginPath()
      ctx.fillStyle = `hsla(${hue},85%,${72 + s.z * 16}%,${(0.35 + s.z * 0.55) * tw})`
      ctx.arc(s.x, s.y + Math.sin(t * 0.08 + s.tw) * 3 * s.z, s.r, 0, Math.PI * 2)
      ctx.fill()
    }
    // 流星
    if (t * 1000 > nextShoot && !shoot) {
      shoot = { x: w * (0.15 + Math.random() * 0.7), y: h * (0.05 + Math.random() * 0.3), vx: 520 + Math.random() * 260, vy: 220 + Math.random() * 120, life: 0, max: 0.9 }
      nextShoot = t * 1000 + 5200 + Math.random() * 5200
    }
    if (shoot) {
      shoot.life += 1 / 60
      shoot.x += shoot.vx / 60; shoot.y += shoot.vy / 60
      const a = Math.max(0, 1 - shoot.life / shoot.max)
      const lg = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.vx * 0.14, shoot.y - shoot.vy * 0.14)
      lg.addColorStop(0, `rgba(190,245,255,${a * 0.95})`); lg.addColorStop(1, 'rgba(120,200,255,0)')
      ctx.strokeStyle = lg; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(shoot.x, shoot.y); ctx.lineTo(shoot.x - shoot.vx * 0.14, shoot.y - shoot.vy * 0.14); ctx.stroke()
      if (shoot.life >= shoot.max) shoot = null
    }
  }

  function loop(now: number) {
    if (!running) return
    if (!last) last = now
    const dt = now - last; last = now
    draw(now)
    frames++; acc += dt
    if (acc >= 500) {
      const fps = Math.round((frames * 1000) / acc)
      frames = 0; acc = 0
      ui.pushFps(fps)
      if (fps < 45) { lowStreak++; if (lowStreak >= 4 && quality > 0.45) { quality = Math.max(0.4, quality * 0.72); buildStars(); lowStreak = 0 } }
      else lowStreak = 0
    }
    raf = requestAnimationFrame(loop)
  }

  function start() {
    if (running || !canvas) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) { draw(performance.now()); return }
    running = true; last = 0; t0 = performance.now(); nextShoot = 2400
    raf = requestAnimationFrame(loop)
  }
  function stop() { running = false; cancelAnimationFrame(raf) }

  function onVis() { if (document.hidden) stop(); else if (!running) { last = 0; start() } }

  onMounted(() => {
    canvas = document.getElementById('nebula-bg') as HTMLCanvasElement | null
    if (!canvas) return
    ctx = canvas.getContext('2d', { alpha: false })
    resize()
    window.addEventListener('resize', resize, { passive: true })
    document.addEventListener('visibilitychange', onVis)
    start()
  })
  onBeforeUnmount(() => {
    stop()
    window.removeEventListener('resize', resize)
    document.removeEventListener('visibilitychange', onVis)
  })
}
