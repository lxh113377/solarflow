/** 全局动态背景：暖色「日轨」—— 太阳光晕 + 缓慢旋转的光线 + 浮尘 + 视差。
 *  性能要点：光线扇与浮尘全部预渲染为离屏 sprite，逐帧只做 drawImage + 旋转/位移，零每帧渐变创建、零每帧字符串拼接；
 *  DPR 上限 1.5，页面隐藏暂停，连续 3 次低于 45fps 自动降级，prefers-reduced-motion 时只画静态一帧。 */
import { onBeforeUnmount, onMounted } from 'vue'
import { useUiStore } from '@/stores/ui'

interface Dust { x: number; y: number; z: number; r: number; vx: number; vy: number; a: number; phase: number }

const DUST_TONES = 4

export function useBackground() {
  const ui = useUiStore()
  let raf = 0; let canvas: HTMLCanvasElement | null = null; let ctx: CanvasRenderingContext2D | null = null
  let W = 0, H = 0, dpr = 1
  let t0 = performance.now(), last = t0, frames = 0, acc = 0, fps = 60, lowStreak = 0, quality = 1
  let mouseX = 0.5, mouseY = 0.5, smoothX = 0.5, smoothY = 0.5
  let dust: Dust[] = []
  let off: HTMLCanvasElement | null = null
  let raySprite: HTMLCanvasElement | null = null
  let dustSprites: HTMLCanvasElement[] = []
  let reduced = false

  function resize() {
    canvas = document.getElementById('bg-canvas') as HTMLCanvasElement | null
    if (!canvas) return
    dpr = Math.min(window.devicePixelRatio || 1, quality < 0.8 ? 1 : 1.5)
    W = window.innerWidth; H = window.innerHeight
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr)
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px'
    ctx = canvas.getContext('2d', { alpha: false })
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    prerender()
    prerenderRays()
    prerenderDust()
    spawnDust()
    if (reduced) drawStatic()
  }

  /** 静态底：渐变夜空 + 太阳光晕 + 底部冷调，只在尺寸/降级变化时重绘一次 */
  function prerender() {
    off = document.createElement('canvas')
    off.width = Math.max(2, Math.round(W / 2)); off.height = Math.max(2, Math.round(H / 2))
    const o = off.getContext('2d')!
    const g = o.createLinearGradient(0, 0, off.width, off.height)
    g.addColorStop(0, '#0b0a08'); g.addColorStop(0.45, '#140f0a'); g.addColorStop(1, '#1a1108')
    o.fillStyle = g; o.fillRect(0, 0, off.width, off.height)
    const sg = o.createRadialGradient(off.width * 0.78, off.height * 0.18, 0, off.width * 0.78, off.height * 0.18, off.width * 0.55)
    sg.addColorStop(0, 'rgba(255,150,60,0.34)'); sg.addColorStop(0.35, 'rgba(255,91,26,0.15)'); sg.addColorStop(1, 'rgba(255,91,26,0)')
    o.fillStyle = sg; o.fillRect(0, 0, off.width, off.height)
    const cg = o.createRadialGradient(off.width * 0.12, off.height * 0.9, 0, off.width * 0.12, off.height * 0.9, off.width * 0.6)
    cg.addColorStop(0, 'rgba(60,90,120,0.22)'); cg.addColorStop(1, 'rgba(60,90,120,0)')
    o.fillStyle = cg; o.fillRect(0, 0, off.width, off.height)
  }

  /** 光线扇：一次画好 9 条线性渐变锥形，之后整张旋转复用 */
  function prerenderRays() {
    const rays = 9
    const R = Math.max(W, H) * 0.75
    const size = Math.ceil(R * 2)
    const sp = document.createElement('canvas')
    sp.width = size; sp.height = size
    const o = sp.getContext('2d')!
    o.translate(size / 2, size / 2)
    const rg = o.createLinearGradient(0, 0, R, 0)
    rg.addColorStop(0, 'rgba(255,150,60,0.10)'); rg.addColorStop(1, 'rgba(255,150,60,0)')
    o.fillStyle = rg
    for (let i = 0; i < rays; i++) {
      const ang = (i * Math.PI * 2) / rays
      o.save(); o.rotate(ang)
      o.beginPath(); o.moveTo(0, 0); o.lineTo(R, -R * 0.035); o.lineTo(R, R * 0.035); o.closePath(); o.fill()
      o.restore()
    }
    raySprite = sp
  }

  /** 浮尘 sprite：4 种暖色 × 3 档半径，预渲染成小圆点，逐帧只 drawImage */
  function prerenderDust() {
    dustSprites = []
    const radii = [1.4, 2.4, 3.6]
    for (let t = 0; t < DUST_TONES; t++) {
      for (let ri = 0; ri < radii.length; ri++) {
        const r = radii[ri]
        const s = Math.ceil(r * 2 + 2)
        const c = document.createElement('canvas')
        c.width = s * 2; c.height = s * 2
        const o = c.getContext('2d')!
        o.scale(2, 2)
        const g = o.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, r)
        const hue = 150 + t * 22
        g.addColorStop(0, `rgba(255,${hue},${60 + t * 12},0.95)`)
        g.addColorStop(0.55, `rgba(255,${hue},${60 + t * 12},0.35)`)
        g.addColorStop(1, `rgba(255,${hue},${60 + t * 12},0)`)
        o.fillStyle = g
        o.beginPath(); o.arc(s / 2, s / 2, r, 0, Math.PI * 2); o.fill()
        dustSprites.push(c)
      }
    }
  }

  function spawnDust() {
    const n = Math.round((W * H) / 26000 * quality)
    dust = Array.from({ length: Math.max(20, Math.min(140, n)) }, () => ({
      x: Math.random() * W, y: Math.random() * H, z: 0.3 + Math.random() * 0.7,
      r: 0.5 + Math.random() * 1.8, vx: (Math.random() - 0.5) * 0.12, vy: -0.05 - Math.random() * 0.12,
      a: 0.15 + Math.random() * 0.5, phase: Math.random() * 6.283,
    }))
  }

  function drawDust(t: number, ox: number, oy: number) {
    if (!ctx || !dustSprites.length) return
    ctx.save(); ctx.globalCompositeOperation = 'lighter'
    for (const d of dust) {
      const idx = (Math.min(DUST_TONES - 1, Math.floor(d.z * DUST_TONES)) * 3) + Math.min(2, Math.floor(d.r * 1.4))
      const sp = dustSprites[idx]
      if (!sp) continue
      const tw = 0.55 + 0.45 * Math.sin(t * 0.7 + d.phase)
      const size = sp.width * (0.6 + d.r * 0.25)
      ctx.globalAlpha = d.a * tw
      ctx.drawImage(sp, d.x + ox * 0.2 * d.z - size / 2, d.y + oy * 0.2 * d.z - size / 2, size, size)
    }
    ctx.restore()
  }

  /** reduced-motion / 无 rAF：只画一帧静态画面 */
  function drawStatic() {
    if (!ctx || !off) return
    ctx.globalAlpha = 1
    ctx.drawImage(off, 0, 0, W, H)
    drawDust(0, 0, 0)
  }

  function frame(now: number) {
    const dt = Math.min(64, now - last); last = now
    frames++; acc += dt
    if (acc >= 500) {
      fps = Math.round((frames * 1000) / acc); frames = 0; acc = 0
      ui.pushFps(fps)
      if (fps < 45) { if (++lowStreak >= 3) { quality = Math.max(0.35, quality - 0.15); lowStreak = 0; resize() } }
      else lowStreak = 0
    }
    if (ctx && off) {
      const t = (now - t0) / 1000
      // 平滑指针视差，避免鼠标移动带来的跳变
      smoothX += (mouseX - smoothX) * 0.06; smoothY += (mouseY - smoothY) * 0.06
      const ox = (smoothX - 0.5) * 18, oy = (smoothY - 0.5) * 12
      ctx.globalAlpha = 1
      ctx.drawImage(off, 0, 0, W, H)
      if (raySprite) {
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.translate(W * 0.78 + ox * 0.3, H * 0.18 + oy * 0.3)
        ctx.rotate(t * 0.02)
        const s = raySprite.width
        ctx.drawImage(raySprite, -s / 2, -s / 2, s, s)
        ctx.restore()
      }
      for (const d of dust) {
        d.x += d.vx * (0.4 + d.z) + ox * 0.0008 * d.z; d.y += d.vy * (0.4 + d.z)
        if (d.y < -10) { d.y = H + 10; d.x = Math.random() * W }
        if (d.x < -10) d.x = W + 10; if (d.x > W + 10) d.x = -10
      }
      drawDust(t, ox, oy)
    }
    raf = requestAnimationFrame(frame)
  }

  function onMove(e: PointerEvent) { mouseX = e.clientX / Math.max(1, window.innerWidth); mouseY = e.clientY / Math.max(1, window.innerHeight) }
  function onVis() { if (document.hidden) { cancelAnimationFrame(raf); raf = 0 } else if (!raf && !reduced) { last = performance.now(); raf = requestAnimationFrame(frame) } }

  onMounted(() => {
    reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    resize(); spawnDust()
    if (reduced) { drawStatic() } else { last = performance.now(); raf = requestAnimationFrame(frame) }
    window.addEventListener('resize', resize); window.addEventListener('pointermove', onMove, { passive: true }); document.addEventListener('visibilitychange', onVis)
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(raf); window.removeEventListener('resize', resize); window.removeEventListener('pointermove', onMove); document.removeEventListener('visibilitychange', onVis)
  })
}