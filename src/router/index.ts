import { createRouter, createWebHashHistory, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useDeviceStore } from '@/stores/device'
import { useUiStore } from '@/stores/ui'
import { navItems } from '@/lib/nav'

export { navItems }

const viewMap: Record<string, () => Promise<unknown>> = {
  '/': () => import('../views/HomeView.vue'),
  '/story': () => import('../views/StoryView.vue'),
  '/solution': () => import('../views/SolutionView.vue'),
  '/device': () => import('../views/DeviceView.vue'),
  '/lab': () => import('../views/LabView.vue'),
  '/manage': () => import('../views/ManageView.vue'),
  '/delivery': () => import('../views/DeliveryView.vue'),
  '/about': () => import('../views/AboutView.vue'),
}

const navRoutes = navItems.map((n) => ({
  path: n.path,
  name: n.meta.en.toLowerCase().replace(/\s+/g, '-'),
  component: viewMap[n.path],
  meta: n.meta,
}))

export const routes: RouteRecordRaw[] = [
  ...(navRoutes as unknown as RouteRecordRaw[]),
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

export const router = createRouter({
  // 线上（GitHub Pages / 任意静态服务器）用 history 路由；离线单文件版（file://）用 hash 路由。
  history: __SOLARFLOW_HASH__ ? createWebHashHistory() : createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, _from, saved) {
    if (saved) return saved
    if (to.hash) return { el: to.hash, behavior: 'smooth' }
    return { top: 0 }
  },
})

router.beforeEach((to) => {
  const device = useDeviceStore()
  const ui = useUiStore()
  if (to.meta.requiresPair && !device.paired) {
    if (to.path === '/device') return true
    ui.toast('逆变器还没在后台登记：先到「设备与电池」完成一次配对', 'warn', 4200)
    return { path: '/device', query: { pair: '1', next: to.fullPath } }
  }
  return true
})

router.afterEach((to) => {
  const t = (to.meta.title as string) || '驭光 SOLARFLOW'
  document.title = `${t} · 驭光 SOLARFLOW`
})

export default router