# 驭光 SOLARFLOW · 屋顶光伏与储能一体化管理平台

> 小组信息：**序号15 · 刘星辉 · 25本软件8班 · 学号202599010324**（成员仅 1 人）  
> 课程：《前端框架开发与应用》期末考试作品 · 2026-2027 学年第 1 学期

驭光 SOLARFLOW 是一个可交互、可离线、真计算的屋顶光伏 + 储能管理平台：从一片屋顶的日晒出发，
把「光伏怎么发电 → 最大功率怎么追 → 电怎么存 → 什么时候放最值钱 → 一年省多少钱」全部放进浏览器里现场算清楚。

网站不是静态展示页：**单二极管 I-V 模型、扰动观察 MPPT、LFP 电池 OCV-SOC、24 小时动态规划峰谷调度、12 个月收益与回收期**
全部由 TypeScript 纯函数实现（`src/lib/solar.ts`），页面上的每一个数字都能被手算复核。

在线地址：https://lxh113377.github.io/solarflow/  
源码仓库：https://github.com/lxh113377/solarflow  
离线单文件：直接双击 `index.html`（自动跳转同目录 `驭光SOLARFLOW_离线单文件版.html`），或双击 `文档/驭光SOLARFLOW_离线单文件版.html`

## 快速开始

```bash
# 在交付 zip 中位于 `网站/` 或 `03_网站/`
npm install
npm run dev        # http://127.0.0.1:5173/solarflow/
npm run build      # vue-tsc 类型检查 + vite 生产构建 + postbuild 自检 → dist/
npm run preview    # http://127.0.0.1:4173/solarflow/
npm run build:offline  # 离线单文件版 -> 驭光SOLARFLOW_离线单文件版.html（双击即开）
npm test           # Node 原生测试：tests/solar.test.ts（Node ≥ 22.6，直接跑 TS）
```

## 8 个路由

| 路由 | 页面 | 核心内容 |
|---|---|---|
| `/` | 首页 | 一句话讲清「看天、发电、把电用在对的时候」；日轨动态背景；实时指标（年省电费 / 回收期 / 单板峰值功率） |
| `/story` | 项目背景 | 为什么做、给谁做、三组真实痛点、五个必须回答的问题 |
| `/solution` | 方案总览 | 屋顶 → 逆变器 → 电池 → 家庭 → 电网的能量流与数据流；组件选型与系统容量 |
| `/device` | 设备与电池 | **路由守卫演示**：逆变器配对、5 项表单校验、OTA A/B 分区升级、电池 SOC/OCV 与固件版本 |
| `/lab` | 硬件实验室 | **4 个真算实验**：I-V 曲线、MPPT 扰动观察、峰谷调度（贪心 vs DP）、收益与回收期 |
| `/manage` | 电站后台 | 需配对后进入；电站列表、告警中心、收益报表与 CSV 导出 |
| `/delivery` | 交付与排期 | 8 周排期、验收标准、测试与风险台账 |
| `/about` | 关于与团队 | 小组信息、技术栈、参考来源与交付物清单 |

## 技术栈

- Vue 3.5 `<script setup>` + TypeScript 5.7（严格模式）
- Vite 6（路由级懒加载 + vue-vendor 手动分包）
- Vue Router 4（8 条路由 + 配对守卫 + 404.html 回退）
- Pinia 3（`device` 配对/OTA/遥测、`lab` 实验记录、`ui` 命令面板/提示/FPS），localStorage 持久化
- Canvas 2D：全局「日轨」动态背景（离屏 sprite 缓存、DPR≤1.5、页面隐藏暂停、低帧自动降级、`prefers-reduced-motion` 静态帧）+ 4 个实验图表
- 零 UI 框架、零图表库、零外部模型；字体全部本地化（Noto Serif SC / Noto Sans SC / Space Grotesk / JetBrains Mono）

## 跨学科硬件内容

| 模块 | 模型 / 算法 | 位置 |
|---|---|---|
| 光伏组件 | 单二极管模型、辐照/温度对 I-V 的移动、填充因子、效率 | `src/lib/solar.ts:70` `ivCurve` / `ivSummary` |
| MPPT | 扰动观察法（P&O）电压-功率轨迹，26 步收敛 | `src/lib/solar.ts:87` `mpptPerturbObserve` |
| 太阳与辐照 | 赤纬/时角/高度角，水平面 GHI → 倾斜面 POA | `src/lib/solar.ts:110` `solarAt` |
| 逐时发电 | 24h 逐时 PV → 逆变器效率曲线 → 限功率 | `src/lib/solar.ts:156` `simulateDay` |
| 电池 | LFP 16 串 OCV-SOC 经验曲线、内阻压降、DoD-循环寿命 | `src/lib/solar.ts:190` `ocvOfSoc` / `cycleLifeOfDod` |
| 调度 | 自我消纳贪心 + 动态规划峰谷套利（SOC 状态 × 功率档位） | `src/lib/solar.ts:222` `dispatchSelf` / `dispatchDP` |
| 经济性 | 12 个月逐时模拟、峰谷电价、回收期 | `src/lib/solar.ts:355` `financeSim` |

## 测试与质量

- `npm test`：8 组物理/经济模型单测（I-V 标定、曲线单调性、MPPT 收敛、太阳位置、逐时发电、电池 OCV、调度边界与 DP 不劣于贪心、全年收益）
- `npm run build`：类型检查 + 构建 + `postbuild` 自检（404.html、品牌与资源指纹）
- 全路由无头 Chrome QA：8 路由 0 console error、0 页面错误、0 个 `[data-reveal]` 永久隐身、滚动入场与命令面板正常
- 详见 `docs/QA迭代记录.md`

## 目录结构

```text
src/
  components/     SiteHeader（含实时 FPS 徽标）、CommandPalette、GlobalToast、PageHead、BrandMark、Icon
  composables/    useBackground（日轨动态背景）、useReveal（滚动入场，带兜底）
  lib/            solar.ts（物理/经济模型）、chart.ts（Canvas 图表原语）、nav.ts、team.ts、editorial.ts
  stores/         device.ts、lab.ts、ui.ts
  views/          8 个路由页面
  styles/         main.css（暖墨 EMBER EDITORIAL 设计令牌）
tests/            solar.test.ts
scripts/          postbuild.mjs
public/           favicon.svg、robots.txt、.nojekyll
```

## 部署

GitHub Actions 工作流 `.github/workflows/deploy.yml`：Node 22 构建，`SOLARFLOW_BASE=/solarflow/`，
`dist/index.html` 复制为 `dist/404.html`，经 `actions/configure-pages@v5`、`upload-pages-artifact@v3`、`deploy-pages@v4` 发布到 GitHub Pages。

## 小组信息

- 序号：15
- 姓名：刘星辉
- 班级：25本软件8班
- 学号：202599010324
- 成员：仅 1 人