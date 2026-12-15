# 驭光 SOLARFLOW · QA 迭代记录

> 小组信息：序号15 · 刘星辉 · 25本软件8班 · 学号202599010324

## 轮次总览

| 轮次 | 范围 | 结果 | 证据 |
|---|---|---|---|
| R1 | 全站 8 路由首轮 QA | 8/8 渲染，`errors: []`、`invAfter: 0` | `草稿/qa_r1_log.json` |
| R2 | 全站 8 路由复测 | 8/8 渲染，`inv: 0`、`errors: []` | `草稿/qa_r2_log.json` |
| R3 | 交互流程：守卫跳转 → 配对 → OTA | 跳转 `/device?pair=1&next=/manage`；配对「已连接」；OTA `1.8.3`；`team_ok: true` | `草稿/qa_flow_log.txt` |
| R4 | 性能诊断 | 排除 SwiftShader 限速误判；默认无头 Chrome 3 秒 rAF 871 帧 ≈ 290 fps | 实测记录 |
| R5 | 性能优化后截图 | 顶栏徽标 158 FPS；`草稿/ppt_shots/*` 重拍 | 截图资产 |
| R6 | 模型缺陷修复 | 夜间充电窗口 `&&`→`||`；无电池基线符号 `g = -net`；测试补公平折旧口径 | `tests/solar.test.ts` 8/8 |
| R7 | 文案与口径校准 | 自给率、DP 对比、组串电压、月发电占比、回收期敏感性全部对齐模型 | 本次提交 `2cb5cdd` |

## 关键修复

1. **夜间充电桩窗口恒不成立**（`solar.ts:134`）：`hour >= 23 && hour < 6` 永不成立 → `hour >= 23 || hour < 6`。修复后凌晨 3 点负荷约 2.49 kW。
2. **无电池基线电网符号反了**（`solar.ts:237`）：`capacityKWh=0` 时把购电当上网收入 → `g = -net`。修复后无电池基线 −5.81 元/日。
3. **滚动入场永久隐藏**（`useReveal.ts`）：`seen` WeakSet 跨组件共享，路由切换后旧 IO 断开但元素仍在 `seen` → 每次 setup 新建；增加 3.5 s 兜底与 reduced-motion 全量显示。
4. **依赖与死代码**：移除 `three` / `@types/three`（`removed 8 packages`）；旧 NEBULA 的 `dsp.ts`、`plot.ts` 与测试移入回收站。
5. **文案口径**：`HomeView` 回收期示例、`StoryView` 峰值与年吞吐、`SolutionView` 组串电压/DP 状态数/回收期/策略对比、`ManageView` 月发电占比，全部按 `financeSim`/`dispatchDP` 实算值改写。

## 交付验收（R8）

- PPTX：24 页；PDF：24 页；小组信息在 PPTX 24/24 页、PDF 24/24 页命中（`草稿/verify_ppt.py`）。
- ZIP：`文档/05_交付包/15_驭光SOLARFLOW_刘星辉.zip`，35.32 MB、95 个条目，不含 `node_modules` / `.git`；解压到 `草稿/zip_verify` 后 `npm test` 8/8、`npm run build` 通过。
- 部署：提交 `2cb5cdd` 的 GitHub Actions 运行 `conclusion: success`；线上 `HomeView-BO_XWHpy.js` 已含修复后的 5.76 / 5.73 文案，旧“12 年变成 6 年”已消失。
- 线上根路径 HTTP 200，标题「驭光 SOLARFLOW · 屋顶光伏与储能一体化管理平台」。

## 当前验证状态

- `npm test`：8/8 通过。
- `npm run build`：`postbuild ok: 404.html copied, dist sanity passed`。
- dist：0.93 MB；13 个 JS 共 234.8 KB；10 个 CSS 共 30.7 KB；最大块 `vue-vendor` 109.89 KB（gzip 42.73 KB）。
- 在线：GitHub Pages 根路径 200，标题含「驭光 SOLARFLOW」；Actions run `49622419003` success。
- 已知限制：GitHub Pages 深链直开 HTTP 404（`404.html` 回退启动 SPA，站内导航正常）。

## 复现命令

```bash
cd 03_网站
npm test
npm run build
npm run preview   # http://127.0.0.1:4173/solarflow/
```

固定小组信息：序号15 · 刘星辉 · 25本软件8班 · 学号202599010324（成员仅 1 人）