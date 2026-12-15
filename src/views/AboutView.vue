<script setup lang="ts">
import { ref } from 'vue'
import { Icon } from '@/components/Icon'
import BrandMark from '@/components/BrandMark.vue'
import { PROJECT, TEAM, TEAM_LINE } from '@/lib/team'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
const member = { ...TEAM, role: '独立完成 · 全栈', duty: '需求分析 / 方案设计 / 前端开发 / 信号处理算法 / 硬件建模 / 文档与演示' }

const stack = [
  { g: '前端框架', items: ['Vue 3.5 <script setup> + TypeScript', 'Vite 6（路由级懒加载 + 手动分包）', 'Vue Router 4.5（history 模式 + 前置守卫）', 'Pinia 3（device / lab / ui 三个 store）'] },
  { g: '可视化与图形', items: ['Three.js r174（程序化建模 + OrbitControls）', 'Canvas 2D 自绘热力图 / 方向图 / 曲线', 'Web Audio 量级信号合成（可选）', '零 UI 框架 · 自研 CSS 设计令牌'] },
  { g: '算法内核', items: ['Radix-2 FFT（复数原地）', '2D CA-CFAR（积分图 O(1) 参考窗）', 'ULA 方向图 / 窗函数 / 栅瓣检测', 'Hermitian Jacobi 特征分解 → MUSIC DOA', '对称 / 逐通道量化 SQNR 与层误差模型', '功耗与热预算模型'] },
  { g: '工程化与交付', items: ['GitHub Actions → GitHub Pages 自动部署', 'Playwright 1440×900 真实页面截图', 'npm test：Node 原生 TS 单测（DSP 内核）', 'lighthouse 目标：性能 ≥ 90 · 可访问性 ≥ 90'] },
]

const deliverables = [
  { n: 'PPT', t: '答辩演示文稿', d: '24 页 · 基于公开获奖级模板 5923 二次改造 · 4 轮横向比对与量化评估', path: '文档/02_PPT/' },
  { n: 'WEB', t: '可交互网站', d: '9 路由 · Vue3 + Vite + Router + Pinia + Three.js · 公开部署到 GitHub Pages', path: '文档/03_网站/' },
  { n: 'DOC', t: '作品说明书', d: '系统设计 / 算法原理 / 测试记录 / 用户手册', path: '文档/04_说明书/' },
  { n: 'ZIP', t: '标准交付包', d: '15_星枢NEBULA_刘星辉.zip · 解压即运行 · 含构建产物 dist 与部署脚本', path: '文档/05_交付包/' },
]

const links = [
  { l: 'GitHub 仓库', v: PROJECT.repo, href: PROJECT.repo },
  { l: '在线访问', v: PROJECT.site, href: PROJECT.site },
  { l: '课程', v: PROJECT.course + ' · ' + PROJECT.term, href: '' },
]

async function copyTeam() {
  try { await navigator.clipboard.writeText(TEAM_LINE); ui.toast('已复制小组信息：' + TEAM_LINE, 'ok') }
  catch { ui.toast('剪贴板不可用，请手动选择文本复制', 'warn') }
}
</script>

<template>
  <div class="page">
    <div class="kicker">ABOUT · TEAM &amp; DELIVERABLES</div>
    <h1 class="h1"><span class="grad">关于作品与团队</span></h1>
    <p class="lede">{{ PROJECT.full }}。{{ PROJECT.course }} · {{ PROJECT.term }}。本页标注全部固定信息，并列出技术栈与交付清单。</p>

    <div class="panel mt-3 id-card">
      <div class="row between" style="align-items:flex-start;gap:24px;flex-wrap:wrap">
        <div class="row" style="gap:20px;align-items:center">
          <div class="avatar"><BrandMark :size="56" /></div>
          <div>
            <div class="row" style="gap:8px"><span class="tag">小组成员（仅 1 人）</span><span class="tag">{{ member.index }}</span></div>
            <h2 class="h2" style="margin:8px 0 2px">{{ member.name }}</h2>
            <div class="muted small">{{ member.className }} · {{ member.studentId }}</div>
            <div class="cyan mono small mt-1">{{ TEAM_LINE }}</div>
          </div>
        </div>
        <button class="btn btn-sm" @click="copyTeam"><Icon name="book" :size="13" /> 复制小组信息</button>
      </div>
      <div class="divider" style="margin:18px 0 14px"></div>
      <div class="grid g3">
        <div><div class="tiny dim">角色</div><div class="mt-1">{{ member.role }}</div></div>
        <div><div class="tiny dim">分工（一人分饰多角）</div><div class="mt-1 small">{{ member.duty }}</div></div>
        <div><div class="tiny dim">作品编号</div><div class="mt-1 mono cyan">No. {{ member.index.replace('序号', '') }}</div></div>
      </div>
    </div>

    <div class="grid g2 mt-3">
      <div class="panel">
        <div class="panel-head"><span class="panel-title">技术栈与开源组件</span><span class="panel-sub">TECH STACK</span></div>
        <div v-for="s in stack" :key="s.g" class="stack-group">
          <div class="tag">{{ s.g }}</div>
          <ul class="bullets mt-1"><li v-for="it in s.items" :key="it" class="small muted">{{ it }}</li></ul>
        </div>
      </div>
      <div class="panel">
        <div class="panel-head"><span class="panel-title">交付物清单</span><span class="panel-sub">DELIVERABLES</span></div>
        <div v-for="d in deliverables" :key="d.n" class="deliv">
          <span class="deliv-n mono">{{ d.n }}</span>
          <div><b>{{ d.t }}</b><div class="small muted mt-1">{{ d.d }}</div><div class="tiny dim mono mt-1">{{ d.path }}</div></div>
        </div>
        <div class="divider" style="margin:14px 0"></div>
        <div class="small muted">参考的开源项目与组件</div>
        <div class="legend mt-1" style="font-size:11.5px;line-height:1.9">
          <span>Vue.js · Vite · Vue Router · Pinia · Three.js · OrbitControls</span>
          <span>Canvas 2D 自绘图表 · Playwright（截图与 QA）· GitHub Actions / Pages</span>
        </div>
      </div>
    </div>

    <div class="grid g3 mt-3">
      <div class="panel"><div class="panel-head"><span class="panel-title">项目定位</span></div><p class="small muted">端边云协同的具身智能交互系统：端侧感知终端 + 端侧运行时 + 云端数字孪生工作台，用一个可交互网站把信号处理到前端工程化的完整链路讲清楚。</p></div>
      <div class="panel"><div class="panel-head"><span class="panel-title">设计理念</span></div><p class="small muted">“少即是多”：零 UI 框架、零图表库、零外部模型；一切视觉用 CSS 令牌与 Canvas/Three.js 自绘，保证全站风格统一、可控、可解释。</p></div>
      <div class="panel"><div class="panel-head"><span class="panel-title">现实意义</span></div><p class="small muted">把 60 GHz 雷达感知、端侧 NPU 量化与前端可视化的门槛降下来：学生与开发者可以在浏览器里直接“看见”信号处理与量化的每一步。</p></div>
    </div>

    <div class="panel mt-3">
      <div class="panel-head"><span class="panel-title">项目链接</span><span class="panel-sub">LINKS</span></div>
      <table class="table">
        <tbody>
          <tr v-for="l in links" :key="l.l"><td style="width:160px"><b>{{ l.l }}</b></td><td><a v-if="l.href" :href="l.href" target="_blank" rel="noopener">{{ l.v }}</a><span v-else>{{ l.v }}</span></td></tr>
        </tbody>
      </table>
      <p class="tiny dim mt-2">注：仓库地址与在线地址以最终部署后的实际 GitHub Pages 链接为准；若首次访问需要几十秒构建，请稍候重试。</p>
    </div>
  </div>
</template>

<style scoped>
.id-card{border-left:3px solid var(--cyan)}
.avatar{width:76px;height:76px;border-radius:20px;display:flex;align-items:center;justify-content:center;background:rgba(34,211,238,.08);border:1px solid rgba(34,211,238,.3)}
.stack-group{margin-bottom:14px}
.bullets{display:flex;flex-direction:column;gap:5px}
.bullets li{position:relative;padding-left:16px}
.bullets li::before{content:'';position:absolute;left:0;top:8px;width:6px;height:6px;border-radius:2px;background:var(--cyan);transform:rotate(45deg)}
.deliv{display:flex;gap:14px;padding:10px 0;border-bottom:1px dashed var(--line)}
.deliv:last-of-type{border-bottom:none}
.deliv-n{width:44px;height:32px;border-radius:8px;border:1px solid rgba(34,211,238,.35);display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--cyan);flex:none;letter-spacing:.06em}
</style>
