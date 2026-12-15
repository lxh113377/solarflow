export interface NavMeta { title: string; en: string; desc: string; group: string; icon: string; requiresPair?: boolean }

export const navItems: { path: string; meta: NavMeta }[] = [
  { path: '/', meta: { title: '首页', en: 'HOME', desc: '驭光是什么、解决什么问题、从这里开始', group: '总览', icon: 'home' } },
  { path: '/story', meta: { title: '项目背景', en: 'STORY', desc: '为什么做、给谁做、五个要回答的问题', group: '总览', icon: 'book' } },
  { path: '/solution', meta: { title: '方案总览', en: 'SOLUTION', desc: '屋顶 → 逆变器 → 电池 → 家庭 → 电网，一条数据流', group: '总览', icon: 'layers' } },
  { path: '/device', meta: { title: '设备与电池', en: 'DEVICE', desc: '逆变器配置、电池状态与固件升级', group: '实现', icon: 'chip' } },
  { path: '/lab', meta: { title: '硬件实验室', en: 'HW LAB', desc: 'I-V 曲线、MPPT、峰谷调度、选型比价 —— 全部真算', group: '实现', icon: 'pulse' } },
  { path: '/manage', meta: { title: '电站后台', en: 'CONSOLE', desc: '电站列表、告警中心、收益报表与数据导出', group: '实现', icon: 'grid', requiresPair: true } },
  { path: '/delivery', meta: { title: '交付与排期', en: 'DELIVERY', desc: '8 周排期、验收标准、测试与风险台账', group: '落地', icon: 'check' } },
  { path: '/about', meta: { title: '关于与团队', en: 'ABOUT', desc: '小组信息、技术栈与参考来源', group: '落地', icon: 'id' } },
]

export function findNav(path: string) { return navItems.find((n) => n.path === path) }
