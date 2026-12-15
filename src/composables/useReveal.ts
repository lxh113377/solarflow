import { onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'

/** 滚动入场：默认内容可见，仅在 IO 可用时由 html.reveal-ready 开启隐藏态，避免无 JS / 打印 / 截图场景整块空白 */
export function useReveal() {
  const route = useRoute()
  let io: IntersectionObserver | null = null
  let mo: MutationObserver | null = null
  let timer = 0
  function revealAll() { document.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-in')) }
  function setup() {
    io?.disconnect(); mo?.disconnect()
    if (typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.documentElement.classList.remove('reveal-ready'); revealAll(); return
    }
    document.documentElement.classList.add('reveal-ready')
    const seen = new WeakSet<Element>()
    const scan = () => {
      if (!io) return
      document.querySelectorAll('[data-reveal]').forEach((el) => { if (!seen.has(el)) { seen.add(el); io!.observe(el) } })
    }
    io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { (e.target as HTMLElement).classList.add('is-in'); io!.unobserve(e.target) }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 })
    scan()
    // 兜底：3.5s 后仍未入场的（高度异常/被遮挡）直接显示，绝不让内容永久隐身
    window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      document.querySelectorAll('[data-reveal]:not(.is-in)').forEach((el) => {
        const r = el.getBoundingClientRect()
        if (r.top < window.innerHeight * 1.2) el.classList.add('is-in')
      })
    }, 3500)
    mo = new MutationObserver(() => scan())
    mo.observe(document.body, { childList: true, subtree: true })
  }
  onMounted(() => { window.setTimeout(setup, 80) })
  watch(() => route.fullPath, () => { window.setTimeout(setup, 120) })
  onBeforeUnmount(() => { io?.disconnect(); mo?.disconnect(); window.clearTimeout(timer) })
}
