# 星枢 NEBULA —— 端边云协同的具身智能交互系统

> 作品编号：序号15 · 刘星辉 · 25本软件8班 · 学号202599010324  
> 《前端框架开发与应用》课程期末考试作品 · 2026-2027 学年第 1 学期

星枢 NEBULA 是一个「端边云协同」的具身智能交互系统作品：端侧是一台带 60 GHz FMCW 雷达与 4 麦阵列的感知终端 **NEBULA One**，边缘是 **星枢 OS** 端侧运行时，云端是 **星枢数字孪生工作台**（Vue 3 单页应用，就是本仓库）。

本仓库中的网站全部可交互、可离线运行：9 个路由、4 个真实计算的算法实验室、3 个 3D 数字孪生互动、3 个小游戏，零 UI 框架、零图表库、零外部模型文件。

## 快速开始

```bash
cd 文档/03_网站            # 在交付 zip 中为 `网站/` 或 `03_网站/`
npm install
npm run dev               # http://127.0.0.1:5173/xingshu-nebula/
npm run build             # 类型检查 + 生产构建 → dist/
npm run preview           # 本地预览 dist/
npm test                  # Node 原生运行的 DSP 内核单测（ts 直接运行，Node ≥ 22.6）
```

在线访问：https://lxh113377.github.io/xingshu-nebula/

## 9 个路由

| 路由 | 页面 | 核心内容 |
|---|---|---|
| `/` | 首页 | 项目总览、三大支柱、60 秒体验路径 |
| `/architecture` | 端边云架构 | 三层协同、延迟预算时间条、故障降级矩阵 |
| `/device` | 硬件终端 | **路由守卫演示**；设备配置表单校验、OTA（A/B 分区）模拟、功耗/热预算模型、BOM |
| `/twin` | 数字孪生 | Three.js **程序化建模** NEBULA One；OrbitControls、6 个热点、拆解、线框/点云、遥测 |
| `/radar` | 雷达 DSP 实验台 | FMCW 合成 → 加窗 → Range FFT → Doppler FFT → **2D CA-CFAR**（积分图 O(1)），热力图悬停读数 |
| `/beamforming` | 阵列波束成形 | ULA 方向图、窗函数、栅瓣检测、**MUSIC DOA**（Hermitian Jacobi 特征分解） |
| `/npu` | 端侧量化实验室 | 对称 / 逐通道量化、SQNR 与 6 dB/bit 理论线、8 通道权重热力图、INT8/INT4 体积与吞吐 |
| `/playground` | 交互游乐场 | 指令序列记忆挑战、8 题知识闯关、自由实验笔记（自动保存） |
| `/about` | 关于与团队 | 固定小组信息、技术栈、交付物清单、项目链接 |

## 技术栈

- Vue 3.5 `<script setup>` + TypeScript 5.7
- Vite 6（路由级懒加载 + `three` / `vue-vendor` 手动分包）
- Vue Router 4.5（history 模式 + 全局前置守卫）
- Pinia 3（`device` / `lab` / `ui` 三个 store）
- Three.js r174（程序化建模，无外部 glTF）
- 原生 Canvas 2D 自绘全部图表（热力图 / 剖面 / 方向图 / 直方图 / 曲线）
- 自研 CSS 设计令牌系统（深空 `#050816`、星云青 `#22d3ee`、电光紫 `#818cf8`、品红 `#f43f8e`、星芒金 `#fbbf24`）

## 目录结构

```text
03_网站/
├─ .github/workflows/deploy.yml   GitHub Pages 自动部署
├─ public/                        favicon / robots / .nojekyll
├─ src/
│  ├─ components/                 ShellBar / TopBar / CommandPalette / GlobalToast / Icon / BrandMark
│  ├─ composables/useBackground.ts 60fps 三层视差星空背景（DPR 上限、可见性暂停、自适应降级）
│  ├─ lib/                        dsp.ts（FFT/CFAR/阵列/MUSIC/量化/功耗）· plot.ts · team.ts
│  ├─ router/index.ts             9 路由 + 路由守卫
│  ├─ stores/                     device.ts · lab.ts · ui.ts
│  ├─ styles/main.css             设计令牌 + 组件类 + 响应式
│  └─ views/                      9 个页面组件
├─ tests/dsp_sanity.ts            DSP 内核数值自检
├─ index.html  vite.config.ts  tsconfig.json  package.json
```

## 设计与性能要点

- **背景引擎**：Canvas 2D 三层视差星野 + 星云光斑（离屏预渲染一次）+ 流星；DPR 上限 1.5，页面隐藏自动暂停，连续 2s 低于 45fps 自动降采样星点；`prefers-reduced-motion` 只画一帧静态星空。
- **可访问性**：语义化标签、`aria-label`、`:focus-visible` 可见焦点、`aria-live` toast。
- **响应式**：≤1080px 侧栏变顶部横向导航；≤720px 全部单列。
- **路由守卫**：未配对访问 `/device` → 重定向 `/twin?pair=1&next=/device` 并 toast 提示；配对状态持久化到 `localStorage`。
- **命令面板**：`Ctrl/⌘ + K` 打开，支持页面跳转与配对/OTA/清空记录等动作。
- **本地持久化**：设备配置、配对状态、实验记录、游戏最佳成绩、笔记全部写入 `localStorage`。

## 部署（GitHub Pages）

1. 仓库 Settings → Pages → Source 选择 **GitHub Actions**；
2. push 到 `main` 触发 `.github/workflows/deploy.yml`；
3. 构建时 `NEBULA_BASE=/xingshu-nebula/`，并复制 `dist/index.html` 为 `dist/404.html` 以支持 history 路由深链回退；
4. 站点地址：https://lxh113377.github.io/xingshu-nebula/ 。

## 本地算法自检

```text
FFT peak bin (expect 3): 3
CFAR detections: 2  → 2.25 m / 1.95 m/s，5.12 m / -1.95 m/s
MUSIC peaks (expect -20, 15): -20.0, 15.0
SPNR: 8-bit 45.0 dB · 4-bit 19.75 dB（逐通道）
```

## 小组信息

| 项目 | 内容 |
|---|---|
| 序号 | 15 |
| 姓名 | 刘星辉 |
| 班级 | 25本软件8班 |
| 学号 | 202599010324 |

## 许可

课程作业作品，仅供学习交流；如引用算法与代码请注明出处。
