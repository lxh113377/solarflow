<script setup lang="ts">
import PageHead from '@/components/PageHead.vue'
import { Icon } from '@/components/Icon'
import { TEAM, TEAM_LINE, PROJECT } from '@/lib/team'
import { useUiStore } from '@/stores/ui'
import { useLabStore } from '@/stores/lab'

const ui = useUiStore()
const lab = useLabStore()
const roles = [
  { r: '组长', d: '拆题、定方向、排期，对最终交付负责' },
  { r: '前端开发', d: 'Vue3 组合式、Router、Pinia、Canvas 背景与图表、响应式' },
  { r: '硬件建模', d: '单二极管 I-V、MPPT、OCV-SOC、DP 调度、收益模型' },
  { r: 'PPT 与文档', d: 'PPT 模板改造、说明书、截图与答辩节奏' },
]
const refs = [
  { t: 'Vue 3 官方文档', u: 'https://vuejs.org/', d: '组合式 API、<script setup>、响应式基础' },
  { t: 'Vue Router 4', u: 'https://router.vuejs.org/', d: '懒加载路由、导航守卫、history 模式' },
  { t: 'Pinia', u: 'https://pinia.vuejs.org/', d: 'store 定义、setup store、订阅持久化' },
  { t: 'Vite', u: 'https://vite.dev/', d: '构建、base 路径、manualChunks 分包' },
  { t: 'PVLib / pvlib-python 思路', u: 'https://pvlib-python.readthedocs.io/', d: '单二极管模型与晴空模型的公开实现参考' },
  { t: '单二极管模型（De Soto 等）', u: 'https://doi.org/10.1109/PVSC.2006.295414', d: '五参数单二极管模型，本页 I-V 曲线参数取自该模型简化形式' },
  { t: 'Open-Meteo', u: 'https://open-meteo.com/', d: '气象数据来源（网站离线演示时不请求）' },
  { t: 'Noto Sans / Serif SC · Space Grotesk · JetBrains Mono', u: 'https://fonts.google.com/', d: '全站本地化字体（SIL OFL）' },
]
function copyLine() { navigator.clipboard?.writeText(TEAM_LINE).then(() => ui.toast('已复制小组信息', 'ok')).catch(() => ui.toast('复制失败，请手动选择', 'warn')) }
</script>

<template>
  <div>
    <PageHead index="07" kicker="CHAPTER 07 · ABOUT" title="关于作品与团队" en="TEAM · STACK · REFERENCES"
      lede="一个课程作品，一个人完成四个角色。这里写清楚是谁做的、用了什么、参考了哪些公开资料。">
    </PageHead>

    <section class="section">
      <div class="page-wrap">
        <div class="grid" style="grid-template-columns:minmax(0,1.1fr) minmax(300px,1fr);gap:18px">
          <div class="card" data-reveal>
            <div class="card-h"><span class="card-t">小组信息</span><span class="card-s">固定信息 · 逐字一致</span></div>
            <div class="team-id"><div class="mono ember" style="font-size:19px;line-height:1.9">{{ TEAM_LINE }}</div>
              <div class="id-grid mt-2"><div><span class="dim tiny">序号</span><b>{{ TEAM.index }}</b></div><div><span class="dim tiny">姓名</span><b>{{ TEAM.name }}</b></div><div><span class="dim tiny">班级</span><b>{{ TEAM.className }}</b></div><div><span class="dim tiny">学号</span><b>{{ TEAM.studentId }}</b></div></div>
            </div>
            <div class="row mt-2"><button class="btn btn-sm" type="button" @click="copyLine"><Icon name="copy" :size="13" /> 复制小组信息</button><span class="dim tiny">小组成员仅 1 人：刘星辉</span></div>
          </div>
          <div class="card" data-reveal>
            <div class="card-h"><span class="card-t">项目</span><span class="card-s">PROJECT</span></div>
            <h3 style="font-size:22px">{{ PROJECT.cn }}</h3><p class="muted small mt-1">{{ PROJECT.full }}</p>
            <div class="divider"></div>
            <div class="row between"><span class="small dim">课程</span><span class="small">{{ PROJECT.course }}</span></div>
            <div class="row between mt-1"><span class="small dim">学期</span><span class="small">{{ PROJECT.term }}</span></div>
            <div class="row between mt-1"><span class="small dim">作品编号</span><span class="mono">15</span></div>
            <div class="row between mt-1"><span class="small dim">在线地址</span><span class="mono small ember">{{ PROJECT.site }}</span></div>
            <div class="row between mt-1"><span class="small dim">本地实验记录</span><span class="mono">{{ lab.totalRuns }} 次</span></div>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">ROLES · 一个人四个角色</div><h2 class="sec-title">没有分工表，<em>只有轮班表</em></h2></div></div>
        <div class="grid g4">
          <div v-for="(r, i) in roles" :key="r.r" class="card" data-reveal><div class="mono ember">{{ String(i + 1).padStart(2, '0') }}</div><h3 style="font-size:19px;margin:10px 0 6px">{{ r.r }}</h3><p class="small muted">{{ r.d }}</p></div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">REFERENCES · 公开资料与开源项目</div><h2 class="sec-title">站在谁的<em>肩膀上</em></h2><p class="sec-desc">模型与实现参考的公开资料，以及本网站使用的开源项目与字体许可。</p></div></div>
        <div class="refs" data-reveal>
          <a v-for="r in refs" :key="r.t" class="ref-row" :href="r.u" target="_blank" rel="noopener noreferrer"><b>{{ r.t }}</b><span class="muted">{{ r.d }}</span><span class="mono tiny dim">{{ r.u.replace('https://', '') }}</span></a>
        </div>
      </div>
    </section>

    <section class="section tight">
      <div class="page-wrap">
        <div class="card" data-reveal><div class="card-s">HONESTY · 一句实话</div><p class="mt-1" style="font-size:17px;line-height:1.9">这不是一个真实产品的官网，是一份课程作品。模型做了教学级简化（晴空模型、无云、无阴影、无温度场），调度的离散化会带来约 0.3% 的误差；但所有数字都能在页面里复算、能对得上公式，这就够了。若要做真实电站的调度决策，请结合现场气象与实测 I-V 标定。</p></div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.team-id{padding:18px 20px;border:1px solid var(--line);border-left:3px solid var(--ember);background:rgba(255,91,26,.05)}
.id-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.id-grid>div{display:flex;flex-direction:column;gap:2px;padding:10px 12px;border:1px solid var(--line);background:rgba(11,10,8,.5)}
.id-grid b{font-family:var(--serif);font-size:17px}
.refs{display:flex;flex-direction:column;border-top:1px solid var(--line)}
.ref-row{display:grid;grid-template-columns:minmax(180px,1fr) minmax(0,1.6fr) minmax(0,1fr);gap:18px;align-items:baseline;padding:14px 0;border-bottom:1px solid var(--line);text-decoration:none;color:inherit;transition:.15s}
.ref-row:hover{background:rgba(255,255,255,.02)}.ref-row b{font-size:14px}
.ref-row .dim{text-align:right;word-break:break-all}
@media (max-width:820px){.id-grid{grid-template-columns:repeat(2,1fr)}.ref-row{grid-template-columns:1fr;gap:4px}.ref-row .dim{text-align:left}}
</style>
