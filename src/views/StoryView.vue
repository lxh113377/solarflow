<script setup lang="ts">
import { computed, ref } from 'vue'
import PageHead from '@/components/PageHead.vue'
import { Icon } from '@/components/Icon'
import { TEAM_LINE, PROJECT } from '@/lib/team'
import { financeSim, solarAt, type FinanceResult } from '@/lib/solar'

const base = financeSim({ lat: 31.3, panels: 18, mod: JSON.parse(JSON.stringify({ pMaxW: 620, vmp: 46.2, imp: 13.42, voc: 55.6, isc: 14.2, tempCoeffP: -0.0029, tempCoeffVoc: -0.0025, cells: 144, areaM2: 2.7, efficiency: 0.23, id: 'm620', name: '620W N 型 TOPCon 双面' })), tiltDeg: 25, azimuthDeg: 180, clearness: 0.8, inverterKW: 10, loadKWh: 18, evMode: 'night', batteryKWh: 10.24, pMaxW: 5000, preset: 'js', strategy: 'tou', modulePricePerW: 0.78, inverterPricePerKW: 350, batteryPricePerKWh: 1050, installPricePerKW: 1200 })

const questions = [
  { k: 'Q1', q: '为什么是我做这个题目？', a: '我不是光伏工程师，但我是每天看电费单的人。屋顶光伏这件事最容易被讲成宣传页：贴几个数字、画几个箭头。我想把它讲成一道能算的题 —— 给定纬度、倾角和电价，到底一年省多少、几年回本。', e: '所以这个网站里所有曲线、数字都是当场算出来的，不是截图。' },
  { k: 'Q2', q: '屋顶到底能发多少电？', a: '用晴空模型算太阳高度角，再按倾角把水平面辐照折算到倾斜面。夏天正午 1000 W/m² 左右，18 块 620 W 组件装机 11.16 kWp，实际交流峰值约 5,991 W，但一天里只有中午那几小时接近峰值，全年折下来大约每千瓦 1,390 度。', e: '在「硬件实验室」拖动时间与辐照度，曲线会实时跟着变。' },
  { k: 'Q3', q: '为什么非要电池？', a: '光伏发电的中午，一家人往往都在外面；用电高峰是傍晚 7 点。没有电池，中午的余电只能按 0.3 元/度卖给电网，晚上却按 0.86 元/度买回来。电池就是把这两件事在时间上错开。', e: '10.24 kWh 电池按峰谷调度一年吞吐约 2,458 kWh，按自我消纳约 4,485 kWh —— 搬的是峰谷差价，不是白捡的电。' },
  { k: 'Q4', q: '动态规划在这里做什么？', a: '把一天 24 小时切开，每一小时电池有「充电、放电、不动」几十种选择，如果穷举是 3 的 24 次方。动态规划从 24 点倒推回 0 点：每个时刻、每个剩余电量状态，记下「从这一刻到夜里结束最多还能省多少钱」，最后回溯出一条最优充放电计划。', e: '「硬件实验室」里可以对比 自我消纳 与 峰谷套利 两种策略的收益差。' },
  { k: 'Q5', q: '这套东西对谁有用？', a: '对有三相电、装了屋顶光伏的普通家庭，也对我们这门课的评分老师 —— 因为它同时满足「业务闭环」和「硬件深度」：前端有 8 个页面、表单、路由守卫和本地持久化；后台的每条曲线背后都有物理模型。', e: '每个页面都能独立演示，也能连起来走完一条线。' },
]

const pain = [
  { t: '电费单看不懂', d: '峰谷电价、阶梯电价、上网收购价，三套价格叠在一起，普通人算不清「自发自用」到底省了哪一笔。', tag: '家庭侧' },
  { t: '发电预测靠拍脑袋', d: '「今天能发 50 度吧？」—— 光伏发电量随日照、气温、云量和组件温度波动，多数家庭没有预测工具。', tag: '发电侧' },
  { t: '电池买大了也用不上', d: '10 kWh 还是 20 kWh？装小了不够用，装大了回收期被拉长。没有工具，只能听销售推荐。', tag: '投资侧' },
  { t: '手机 App 只给数字', d: '很多逆变器 App 只报「今日发电 42 kWh」，为什么是这个数、下一步该怎么调度，它不解释。', tag: '交互侧' },
]
const who = [
  { t: '刘先生 · 杭州 · 自建房', need: '想装 10 kW 屋顶电站，想知道几年回本', use: '用「硬件实验室」比选电池容量与策略，再拿「电站后台」报表给家人看' },
  { t: '课程同伴 · 做毕业设计', need: '要把 I-V 曲线、MPPT、储能调度讲清楚', use: '直接打开 I-V 曲线与 MPPT 两个实验页，截图进报告' },
  { t: '我自己 · 组长', need: '做出一个能拿奖、能讲清、不堆概念的课程作品', use: '一个网站 + 一份 PPT + 一份说明书，三者讲同一个故事' },
]
</script>

<template>
  <div>
    <PageHead index="01" kicker="CHAPTER 01 · STORY & MOTIVATION" title="为什么做它" en="THE WHY"
      lede="屋顶光伏不是新东西，但把它讲成一个普通人能算、能懂、能下单的方案，这件事还没有被做透。驭光想做的，是把「一片屋顶的日晒」翻译成「一张电费单」。" />

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">THE PROBLEM · 四个痛点</div><h2 class="sec-title">家里装了光伏，<em>却算不清账</em></h2><p class="sec-desc">这不是技术难题，是「信息断层」：模型在工程师的电脑里，账单在用户的手机里。</p></div></div>
        <div class="grid g2">
          <div v-for="p in pain" :key="p.t" class="card" data-reveal>
            <div class="row between"><span class="tag">{{ p.tag }}</span></div>
            <h3 style="font-size:22px;margin:12px 0 6px">{{ p.t }}</h3><p class="muted">{{ p.d }}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">USERS · 三个会用它的人</div><h2 class="sec-title">谁会用驭光</h2></div></div>
        <div class="who">
          <div v-for="u in who" :key="u.t" class="who-row" data-reveal>
            <b>{{ u.t }}</b><span class="muted"><span class="dim tiny">需要</span> {{ u.need }}</span><span class="muted"><span class="dim tiny">在这里</span> {{ u.use }}</span>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">FIVE QUESTIONS · 五个必须回答的问题</div><h2 class="sec-title">答辩前想清楚的<em>五件事</em></h2><p class="sec-desc">每个问题都配一句「所以网站里怎么看」—— 不让答案停留在文字上。</p></div></div>
        <div class="qa">
          <div v-for="q in questions" :key="q.k" class="qa-row" data-reveal>
            <div class="qa-k mono ember">{{ q.k }}</div>
            <div><h3>{{ q.q }}</h3><p class="muted mt-1">{{ q.a }}</p><div class="qa-e mono small mt-1">{{ q.e }}</div></div>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">SCOPE · 项目边界</div><h2 class="sec-title">做什么，<em>不做什么</em></h2></div></div>
        <div class="grid g2">
          <div class="card" data-reveal><div class="card-s">DO · 做</div><ul class="bullets"><li>一个可交互的屋顶光伏 + 储能模型：I-V 曲线、MPPT、调度、回收期全是真算</li><li>一台逆变器的模拟设备：配对、固件升级、遥测、告警</li><li>一个电站管理后台：多电站、告警筛选确认、报表导出 CSV</li><li>一套完整的工程化前端：Vue3 组合式、Pinia、Router 懒加载与守卫</li><li>一份和网站同数据的 PPT 与说明书</li></ul></div>
          <div class="card" data-reveal><div class="card-s">DON'T · 不做</div><ul class="bullets"><li>不接真实的逆变器与真实电网（没有真实硬件，也不装）</li><li>不做电价预测的机器学习模型，用固定峰谷与晴空模型近似</li><li>不接支付、不做登录体系 —— 单机演示，数据存浏览器</li><li>不搬运大厂 App 的界面，设计语言自己定义</li></ul></div>
        </div>
      </div>
    </section>

    <section class="section tight">
      <div class="page-wrap">
        <div class="card" data-reveal>
          <div class="grid" style="grid-template-columns:minmax(0,1.4fr) minmax(240px,1fr);gap:24px">
            <div><div class="sec-kicker">BASELINE · 基准案例</div><h3 style="font-size:24px;margin-top:8px">江苏苏州 · 18 块 620 W · 10 kWh 电池</h3>
              <div class="grid g3 mt-2"><div><div class="mono" style="font-size:24px">{{ Math.round(base.annualPVKWh) }}<small class="dim">度</small></div><div class="small dim">预计年发电</div></div><div><div class="mono" style="font-size:24px">{{ Math.round(base.annualSaving) }}<small class="dim">元</small></div><div class="small dim">预计年节省</div></div><div><div class="mono" style="font-size:24px">{{ base.paybackYears.toFixed(1) }}<small class="dim">年</small></div><div class="small dim">静态回收期</div></div></div>
            </div>
            <div class="team-box"><div class="mono ember">{{ TEAM_LINE }}</div><div class="small dim mt-1">{{ PROJECT.cn }} · {{ PROJECT.course }}</div></div>
          </div>
        </div>
        <div class="row mt-2" data-reveal><RouterLink to="/lab" class="btn btn-primary"><Icon name="pulse" :size="14" /> 去实验室亲手算一次</RouterLink><RouterLink to="/solution" class="btn"><Icon name="layers" :size="14" /> 看方案总览</RouterLink></div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.who{border-top:1px solid var(--line)}
.who-row{display:grid;grid-template-columns:minmax(160px,1.1fr) minmax(0,1.4fr) minmax(0,1.6fr);gap:22px;padding:18px 0;border-bottom:1px solid var(--line);font-size:14px}
.who-row b{font-family:var(--serif);font-size:17px;font-weight:600}
.qa{border-top:1px solid var(--line)}
.qa-row{display:grid;grid-template-columns:64px minmax(0,1fr);gap:18px;padding:24px 0;border-bottom:1px solid var(--line)}
.qa-k{font-size:13px;letter-spacing:.1em}
.qa-row h3{font-family:var(--serif);font-size:clamp(20px,2vw,25px)}
.qa-e{color:var(--amber);border-left:2px solid var(--ember);padding-left:12px}
.team-box{padding:18px 20px;border:1px solid var(--line);border-left:3px solid var(--ember);background:rgba(255,91,26,.05)}
@media (max-width:820px){.who-row{grid-template-columns:1fr;gap:6px}}
</style>
