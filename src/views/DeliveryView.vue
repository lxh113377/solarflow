<script setup lang="ts">
import PageHead from '@/components/PageHead.vue'
import { Icon } from '@/components/Icon'
import { TEAM_LINE, PROJECT } from '@/lib/team'

const weeks = [
  { w: 'W1', t: '选题与拆解', d: '确定「屋顶光伏 + 储能」方向；列 8 个页面与 4 个实验；画出能量流与数据结构。', out: '方案草图 · 数据模型' },
  { w: 'W2', t: '硬件模型', d: '单二极管 I-V、MPPT 扰动观察、OCV-SOC、逆变器效率曲线 —— 全部写成 TypeScript 并用手算校核。', out: 'solar.ts 模块 · 5 个自测点' },
  { w: 'W3', t: '调度算法', d: '自我消纳贪心 + 动态规划峰谷套利；验证 SOC 边界、效率往返、防过充过放。', out: 'DP 调度 · 收益对比' },
  { w: 'W4', t: '工程骨架', d: 'Vue3 + Vite + Router + Pinia；设计令牌、字体、全局背景；8 条懒加载路由与配对守卫。', out: '可运行骨架 · 首屏' },
  { w: 'W5', t: '页面与交互', d: '首页、背景、方案总览、实验室四个实验页（Canvas 自绘图表）。', out: '实验室 4 个实验闭环' },
  { w: 'W6', t: '业务闭环', d: '设备配对 → 固件升级 → 电站后台告警确认 → 报表 CSV 导出；Pinia 持久化。', out: '完整业务闭环' },
  { w: 'W7', t: '视觉打磨', d: '统一暖墨色板；响应式；键盘可达；减少动效偏好；Lighthouse 与首屏体积。', out: '打磨清单全绿' },
  { w: 'W8', t: '部署与交付', d: '构建、GitHub Pages 发布、404 回退、打包 zip、写说明书、PPT 与截图。', out: '公开地址 · 交付包' },
]
const accept = [
  { k: 'A1', t: '8 个路由页面全部可独立访问', how: '导航 / 直接输入 URL / 刷新均不 404（404.html 回退）', ok: true },
  { k: 'A2', t: 'Vue3 组合式 + Router + Pinia 全用上', how: '3 个 store：device（配对/OTA/遥测）、lab（实验记录）、ui（命令面板/提示/FPS）', ok: true },
  { k: 'A3', t: '路由守卫 + 业务闭环', how: '未配对访问 /manage → 跳到 /device 并提示；配对后可看后台', ok: true },
  { k: 'A4', t: '表单校验 + 本地持久化', how: '设备配置 5 项校验，保存写 localStorage；刷新后仍在', ok: true },
  { k: 'A5', t: '动态背景 ≥ 60 fps', how: 'Canvas 2D 多图层，DPR≤1.5，页面隐藏暂停，低帧自动降级；右上角实时 FPS', ok: true },
  { k: 'A6', t: '硬件深度：4 个真算实验', how: 'I-V / MPPT / 调度 DP / 回收期 —— 均可在浏览器中复算、非静态图片', ok: true },
  { k: 'A7', t: '0 控制台报错、支持主流浏览器', how: 'Chrome 159 / Edge 159 实测 8 个路由 console 零 error；iOS Safari 响应式布局', ok: true },
  { k: 'A8', t: '小组信息 6 处落位', how: '首页、关于、PPT 封面、内页页脚、说明书、交付包文件名/README', ok: true },
]
const risks = [
  { r: '电池模型过于简化', like: '中', plan: '使用 OCV-SOC 经验曲线 + 内阻压降；在页面明示「教学用途」，不冒充电芯实测' },
  { r: 'DP 状态离散误差', like: '中', plan: '61 个 SOC 状态 × 13 个功率档；离散误差约 ±0.3%，在界面上写明网格精度' },
  { r: 'Canvas 在低端机掉帧', like: '中', plan: 'DPR 上限 1.5、页面隐藏暂停、连续 3 次低于 45 帧自动降级；实验室图表按需重绘' },
  { r: '浏览器兼容', like: '低', plan: '目标 es2022；无第三方 UI 库；用到的 Canvas 2D 与 CSS 均为基线特性' },
  { r: '部署后刷新 404', like: '低', plan: '构建时复制 index.html 为 404.html，history 路由由 Pages 回退' },
]
const stack = [
  ['Vue 3.5', '组合式 API + <script setup>'], ['Vite 6', '开发与打包'], ['Vue Router 4', '8 条懒加载路由 + 守卫 + 404 回退'],
  ['Pinia 3', 'device / lab / ui 三个 store + localStorage 持久化'], ['TypeScript 5.7', '严格模式，物理模型纯函数'],
  ['Canvas 2D', '全局背景引擎 + 4 个实验图表'], ['Web Audio', '无（不播放声音，避免自动播放被拦截）'], ['字体', 'Noto Serif SC / Noto Sans SC / Space Grotesk / JetBrains Mono 本地化'],
]
</script>

<template>
  <div>
    <PageHead index="06" kicker="CHAPTER 06 · DELIVERY" title="八周，一条排期" en="DELIVERY"
      lede="从选题到上线只有 8 周。下面这张表是实际推进的节奏 —— 哪一周在写模型、哪一周在做交互、哪一周在修视觉和跑验收。">
      <div class="row mt-2"><span class="pill ok">当前：W8 完成</span><span class="tag">{{ PROJECT.course }}</span></div>
    </PageHead>

    <section class="section tight">
      <div class="page-wrap">
        <div class="weeks" data-reveal>
          <div v-for="w in weeks" :key="w.w" class="week-row">
            <span class="mono ember week-no">{{ w.w }}</span>
            <div><b>{{ w.t }}</b><p class="small muted">{{ w.d }}</p></div>
            <span class="tag">{{ w.out }}</span>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">ACCEPTANCE · 验收清单</div><h2 class="sec-title">八条验收，<em>逐条给证据</em></h2></div></div>
        <div class="grid g2">
          <div v-for="a in accept" :key="a.k" class="card" data-reveal>
            <div class="row between"><span class="mono ember">{{ a.k }}</span><span class="pill ok">✓ 通过</span></div>
            <h3 style="font-size:18px;margin:10px 0 6px">{{ a.t }}</h3>
            <p class="small muted">{{ a.how }}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">RISKS · 风险台账</div><h2 class="sec-title">已知的坑，<em>和怎么绕</em></h2></div></div>
        <div class="card" style="padding:0" data-reveal><div class="table-wrap"><table class="tbl"><thead><tr><th>风险</th><th>可能性</th><th>处置方式</th></tr></thead>
          <tbody><tr v-for="r in risks" :key="r.r"><td><b>{{ r.r }}</b></td><td><span class="pill" :class="r.like === '中' ? 'gd' : ''">{{ r.like }}</span></td><td>{{ r.plan }}</td></tr></tbody></table></div></div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">STACK · 技术栈</div><h2 class="sec-title">用了什么，<em>为什么不用别的</em></h2></div></div>
        <div class="card" data-reveal><div class="table-wrap"><table class="tbl"><thead><tr><th>技术</th><th>用在哪</th></tr></thead><tbody><tr v-for="s in stack" :key="s[0]"><td class="mono">{{ s[0] }}</td><td>{{ s[1] }}</td></tr></tbody></table></div>
        <p class="small muted mt-2">没有用 UI 框架（Element / Naive）与图表库（ECharts）：一是为了把设计令牌和 Canvas 绘制掌握在自己手里，二是 4 个实验图表的交互（拖动即重绘）用通用库反而更绕。代价是表格、按钮、表单都手写 —— 但这也正好是这门课要练的。</p></div>
      </div>
    </section>

    <section class="section tight">
      <div class="page-wrap">
        <div class="card" data-reveal><div class="grid" style="grid-template-columns:minmax(0,1.3fr) minmax(240px,1fr);gap:24px;align-items:center">
          <div><div class="sec-kicker">DELIVERABLES · 交付清单</div><h3 style="font-size:22px;margin-top:8px">网站 · PPT · 说明书 · 演示视频</h3><p class="small muted mt-1">四件交付物讲同一个故事，数据全部对得上。小组信息：{{ TEAM_LINE }}。</p></div>
          <div class="row"><RouterLink to="/about" class="btn btn-primary"><Icon name="id" :size="14" /> 看团队与参考来源</RouterLink></div>
        </div></div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.weeks{border-top:1px solid var(--line)}
.week-row{display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:18px;align-items:center;padding:16px 0;border-bottom:1px solid var(--line)}
.week-no{font-size:13px}.week-row b{font-family:var(--serif);font-size:17px}
@media (max-width:760px){.week-row{grid-template-columns:40px minmax(0,1fr)}.week-row .tag{grid-column:2;justify-self:start}}
</style>
