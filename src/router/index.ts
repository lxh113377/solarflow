import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useDeviceStore } from '@/stores/device'
import { useUiStore } from '@/stores/ui'

export interface NavMeta { title: string; en: string; desc: string; group: string; icon: string; requiresPair?: boolean }

export const navItems: { path: string; meta: NavMeta }[] = [
  { path: '/', meta: { title: '首页', en: 'HOME', desc: '项目总览与核心指标', group: '总览', icon: 'orbit' } },
  { path: '/architecture', meta: { title: '端边云架构', en: 'ARCHITECTURE', desc: '端边云三层协同与数据流', group: '系统', icon: 'layers' } },
  { path: '/device', meta: { title: '硬件终端', en: 'DEVICE', desc: 'NEBULA One 规格、配置与 OTA', group: '系统', icon: 'cpu', requiresPair: true } },
  { path: '/twin', meta: { title: '数字孪生', en: 'DIGITAL TWIN', desc: 'Three.js 程序化建模与实时遥测', group: '系统', icon: 'cube' } },
  { path: '/radar', meta: { title: '雷达 DSP 实验台', en: 'RADAR LAB', desc: 'Range/Doppler FFT + CA-CFAR', group: '算法实验室', icon: 'radar' } },
  { path: '/beamforming', meta: { title: '阵列波束成形', en: 'BEAMFORMING', desc: '阵列因子与 MUSIC DOA 估计', group: '算法实验室', icon: 'waves' } },
  { path: '/npu', meta: { title: '端侧量化实验室', en: 'NPU QUANT', desc: 'INT8/INT4 量化误差与推理成本', group: '算法实验室', icon: 'chip' } },
  { path: '/playground', meta: { title: '交互游乐场', en: 'PLAYGROUND', desc: '指令序列挑战与知识闯关', group: '体验', icon: 'arcade' } },
  { path: '/about', meta: { title: '关于与团队', en: 'ABOUT', desc: '小组成员、技术栈与交付物', group: '体验', icon: 'id' } },
]

// 显式映射 + 显式 import 函数，保证打包器能静态分析并做路由级懒加载
const viewMap: Record<string, () => Promise<any>> = {
  '/': () => import('../views/HomeView.vue'),
  '/architecture': () => import('../views/ArchitectureView.vue'),
  '/device': () => import('../views/DeviceView.vue'),
  '/twin': () => import('../views/TwinView.vue'),
  '/radar': () => import('../views/RadarView.vue'),
  '/beamforming': () => import('../views/BeamformingView.vue'),
  '/npu': () => import('../views/NpuView.vue'),
  '/playground': () => import('../views/PlaygroundView.vue'),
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
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, _from, saved) {
    if (saved) return saved
    if (to.hash) return { el: to.hash, behavior: 'smooth' }
    return { top: 0 }
  }
})

router.beforeEach((to) => {
  const device = useDeviceStore()
  const ui = useUiStore()
  if (to.meta.requiresPair && !device.paired) {
    ui.toast('终端尚未配对 —— 先到数字孪生完成配对，再进入硬件控制台', 'warn', 4200)
    return { path: '/twin', query: { pair: '1', next: to.fullPath } }
  }
  return true
})

router.afterEach((to) => {
  const t = (to.meta.title as string) || '星枢 NEBULA'
  document.title = `${t} · 星枢 NEBULA`
})

export default router
