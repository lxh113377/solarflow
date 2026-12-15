<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useLabStore } from '@/stores/lab'
import { useUiStore } from '@/stores/ui'
import { useDeviceStore } from '@/stores/device'
import { TEAM_LINE, PROJECT } from '@/lib/team'
import { ivSummary, MODULES, solarAt, financeSim, type FinanceResult } from '@/lib/solar'
import { Icon } from '@/components/Icon'

const lab = useLabStore()
const ui = useUiStore()
const device = useDeviceStore()
onMounted(() => { device.startTelemetry() })

const mod = MODULES[1]
const iv = ivSummary(mod, 1000, 25)
const fs = computed<FinanceResult>(() => financeSim({ lat: 31.3, panels: 18, mod: MODULES[1], tiltDeg: 25, azimuthDeg: 180, clearness: 0.8, inverterKW: 10, loadKWh: 18, evMode: 'night', batteryKWh: 10.24, pMaxW: 5000, preset: 'js', strategy: 'tou', modulePricePerW: 0.78, inverterPricePerKW: 350, batteryPricePerKWh: 1050, installPricePerKW: 1200 }))
const clock = ref(12)
const sun = computed(() => solarAt(31.3, 172, clock.value, 25, 180, 0.8))
const ticks = computed(() => Math.round(fs.value.annualSaving).toLocaleString('zh-CN'))

const pillars = [
  { no: '01', t: '看天', en: 'FORECAST', c: 'var(--ember)', d: '光照、云量、气温 → 预测今天屋顶能发多少电。用晴空模型算太阳高度角，再乘倾斜面修正。', k: '太阳高度角 · 倾斜面辐照 GHI→POA · 组件温度' },
  { no: '02', t: '发电', en: 'GENERATE', c: 'var(--amber)', d: '单晶硅组件把光变成直流电。I-V 曲线会随光照和温度移动，最大功率点 MPPT 实时追着它跑。', k: '单二极管模型 · I-V / P-V 曲线 · 扰动观察 MPPT' },
  { no: '03', t: '存用', en: 'STORE', c: 'var(--cyan)', d: '白天余电先充满电池，傍晚放出来；电价便宜时充、贵时放，让每一度电花在最值钱的时间。', k: 'LFP 电池 OCV-SOC · 动态规划调度 · 峰谷套利' },
]
const chapters = [
  { no: '01', t: '项目背景', en: 'STORY', path: '/story', d: '为什么这个题目，五个必须回答的问题', icon: 'book' },
  { no: '02', t: '方案总览', en: 'SOLUTION', path: '/solution', d: '屋顶→逆变器→电池→家庭→电网', icon: 'layers' },
  { no: '03', t: '设备与电池', en: 'DEVICE', path: '/device', d: '逆变器参数、配对、固件与电池状态', icon: 'chip' },
  { no: '04', t: '硬件实验室', en: 'HW LAB', path: '/lab', d: 'I-V 曲线、MPPT、峰谷套利、选型比价', icon: 'pulse' },
  { no: '05', t: '电站后台', en: 'CONSOLE', path: '/manage', d: '电站列表、告警、报表与导出', icon: 'grid' },
  { no: '06', t: '交付与排期', en: 'DELIVERY', path: '/delivery', d: '8 周排期、验收与风险台账', icon: 'check' },
  { no: '07', t: '关于与团队', en: 'ABOUT', path: '/about', d: '小组信息、技术栈与参考', icon: 'id' },
]
const journey = [
  { s: '01', t: '读完首页', d: '30 秒看懂驭光在算什么：一片屋顶、一块电池、一张电费单。' },
  { s: '02', t: '去实验室拖滑块', d: '把辐照度从 200 拖到 1000，看 I-V 曲线和最大功率怎么动。' },
  { s: '03', t: '算一算春夏季冬', d: '在「硬件实验室」调电价和电池容量，看回收期从 5.76 年变到 4.61 年、电池加到 15 kWh 则拉到 5.73 年。' },
  { s: '04', t: '配对 + 升级固件', d: '到「设备与电池」连上逆变器，执行一次 A/B 固件升级。' },
]
</script>

<template>
  <div>
    <section class="hero">
      <div class="page-wrap">
        <div class="hero-kicker"><span class="dot"></span> 2026–2027 第一学期 · 《前端框架开发与应用》 · 作品 15</div>
        <h1 class="hero-display">驭光<span class="hero-en">SOLARFLOW</span></h1>
        <p class="hero-lede">一片屋顶上的 18 块单晶硅组件，晴天能发 <em>60 多度电</em>。<br />一年下来是 <em>{{ Math.round(fs.annualPVKWh).toLocaleString('zh-CN') }} 度</em>。<br />驭光要做的，是把每一度电都算清楚：什么时候发、存在哪、什么时候用、省了多少钱。</p>
        <div class="hero-meta">
          <span><b>屋顶光伏</b> 18 × 620 W</span>
          <span><b>储能</b> 10.24 kWh LFP</span>
          <span><b>逆变器</b> 10 kW 并网</span>
          <span><b>课程要求</b> Vue3 + Vite + Router + Pinia</span>
        </div>
        <div class="hero-cta">
          <RouterLink to="/lab" class="btn btn-primary"><Icon name="pulse" :size="15" /> 进入硬件实验室</RouterLink>
          <RouterLink to="/story" class="btn"><Icon name="book" :size="15" /> 先看为什么做</RouterLink>
        </div>
      </div>
      <div class="hero-marquee" aria-hidden="true"><div>SOLARFLOW · 发电 监测 存电 调度 账单 · SOLARFLOW · 发电 监测 存电 调度 账单 · SOLARFLOW · 发电 监测 存电 调度 账单 ·</div></div>
    </section>

    <section class="section tight">
      <div class="page-wrap">
        <div class="figrow" data-reveal>
          <div><div class="v">{{ ticks }}<small>元/年</small></div><div class="k">这个方案预计每年省下</div><div class="s">相对“全从电网买电”的基线 · 江苏峰谷</div></div>
          <div><div class="v">{{ fs.paybackYears.toFixed(1) }}<small>年</small></div><div class="k">静态回收期</div><div class="s">初始投入约 {{ Math.round(fs.capex).toLocaleString('zh-CN') }} 元</div></div>
          <div><div class="v">{{ iv.pmax.toFixed(0) }}<small>W</small></div><div class="k">单块组件峰值功率</div><div class="s">STC 1000 W/m² · 25 °C · FF {{ iv.ff.toFixed(2) }} · 效率 {{ (iv.eff*100).toFixed(0) }}%</div></div>
          <div><div class="v">{{ lab.totalRuns }}<small>次</small></div><div class="k">你在这里做过的实验</div><div class="s">实时 FPS {{ ui.fps }} · {{ device.paired ? '逆变器已连接' : '逆变器未连接' }}</div></div>
        </div>
        <p class="small dim mt-1" data-reveal>以上数字不是编的：光伏部分按单二极管模型逐小时模拟 12 个月，调度部分用 61 个 SOC 状态的动态规划排程，全部在浏览器里现算。换一个城市、一块电池，数字会跟着变。</p>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">THREE STEPS · 驭光每天只做三件事</div><h2 class="sec-title">看天，发电，<em>把电用在对的时候</em></h2><p class="sec-desc">一件屋顶电站的好用，取决于它能不能预测、能不能追到最大功率、能不能把电挪到最值钱的时间。</p></div></div>
        <div class="grid g3">
          <div v-for="p in pillars" :key="p.no" class="card" data-reveal :style="{ borderTop: '2px solid ' + p.c }">
            <div class="row between"><span class="mono dim">{{ p.no }} / {{ p.en }}</span><span class="tiny mono dim">{{ p.k }}</span></div>
            <h3 style="font-size:30px;margin:14px 0 8px">{{ p.t }}</h3>
            <p class="muted">{{ p.d }}</p>
            <div class="mt-2"><span class="tag" :style="{ borderColor: p.c, color: p.c }">见「硬件实验室」</span></div>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">LIVE · 此刻的太阳</div><h2 class="sec-title">拖一下时间，<em>看屋顶几点最晒</em></h2><p class="sec-desc">夏至日 · 北纬 31.3° · 组件倾角 25°。拖动滑块，看太阳高度角和倾斜面辐照怎么变。</p></div></div>
        <div class="card" data-reveal>
          <div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(280px,1fr);gap:28px;align-items:center">
            <div>
              <div class="field"><label>太阳时 <b>{{ String(clock).padStart(2,'0') }}:00</b></label><input v-model.number="clock" type="range" min="5" max="19" step="0.25" /></div>
              <div class="grid g3 mt-2">
                <div><div class="mono" style="font-size:26px">{{ (sun.alt * 180 / Math.PI).toFixed(1) }}<small class="dim">°</small></div><div class="small dim">太阳高度角</div></div>
                <div><div class="mono" style="font-size:26px">{{ sun.ghi.toFixed(0) }}<small class="dim">W/m²</small></div><div class="small dim">水平面辐照 GHI</div></div>
                <div><div class="mono ember" style="font-size:26px">{{ sun.poa.toFixed(0) }}<small class="dim">W/m²</small></div><div class="small dim">倾斜面辐照 POA</div></div>
              </div>
              <p class="small muted mt-2">{{ sun.alt <= 0.03 ? '太阳在地平线以下 —— 屋顶不发电，光伏板进入夜间待机。' : '倾斜 25° 的板面比水平面多接到 ' + ((sun.poa / Math.max(1, sun.ghi) - 1) * 100).toFixed(0) + '% 的光 —— 这就是「倾角」的意义。' }}</p>
            </div>
            <div class="sky" aria-hidden="true">
              <div class="sky-sun" :style="{ left: (10 + (clock - 5) / 14 * 80) + '%', top: (72 - Math.sin(Math.max(0, sun.alt)) * 58) + '%' }"></div>
              <div class="sky-horizon"></div><div class="sky-panel"><i v-for="n in 6" :key="n" :style="{ opacity: 0.25 + Math.max(0, Math.sin(sun.alt)) * 0.75 }" /></div>
              <div class="sky-label mono">06:00 → 18:00 · 夏至</div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">INDEX · 七个章节</div><h2 class="sec-title">从背景到交付，<em>一章一章看</em></h2></div><div class="sec-index"><b>07</b> / 07</div></div>
        <div class="chapter-grid">
          <RouterLink v-for="c in chapters" :key="c.path" :to="c.path" class="card chapter-card" data-reveal>
            <div class="row between"><span class="mono ember">{{ c.no }}</span><span class="mono tiny dim">{{ c.en }}</span></div>
            <h3>{{ c.t }}</h3><p class="small muted">{{ c.d }}</p>
            <span class="chapter-arrow"><Icon name="arrow" :size="15" /></span>
          </RouterLink>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">60 SECONDS · 只看四步</div><h2 class="sec-title">只有一分钟，<em>走这条线</em></h2></div></div>
        <div class="journey">
          <div v-for="j in journey" :key="j.s" class="journey-row" data-reveal><span class="mono ember">{{ j.s }}</span><b>{{ j.t }}</b><span class="muted">{{ j.d }}</span></div>
        </div>
      </div>
    </section>

    <section class="section tight">
      <div class="page-wrap">
        <div class="card" data-reveal>
          <div class="grid" style="grid-template-columns:minmax(0,1.4fr) minmax(240px,1fr);gap:28px;align-items:center">
            <div><div class="sec-kicker">TEAM · 小组信息</div><h2 class="sec-title" style="font-size:clamp(22px,2.6vw,34px)">一个人，四个角色</h2>
              <p class="muted mt-1">组长 / 前端开发 / 硬件建模 / PPT 与文档 —— 四个角色都由同一位同学完成。</p></div>
            <div class="team-box"><div class="mono ember">{{ TEAM_LINE }}</div><div class="small dim mt-1">{{ PROJECT.course }} · {{ PROJECT.term }}</div></div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hero{padding:clamp(52px,7vw,104px) 0 0;position:relative;overflow:hidden}
.hero-kicker{font-family:var(--mono);font-size:10.5px;letter-spacing:.2em;text-transform:uppercase;color:var(--ink3);display:flex;align-items:center;gap:10px}
.hero-kicker .dot{width:7px;height:7px;border-radius:50%;background:var(--ember);box-shadow:0 0 12px var(--ember)}
.hero-display{font-family:var(--serif);font-weight:600;font-size:clamp(72px,14.5vw,190px);line-height:.92;letter-spacing:-.04em;margin:18px 0 0;background:linear-gradient(100deg,var(--ink) 5%,var(--gold) 38%,var(--ember) 72%,var(--amber) 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.hero-en{display:block;font-family:var(--display);font-weight:500;font-size:clamp(13px,2.1vw,24px);letter-spacing:.42em;color:var(--ember2);margin-top:18px;-webkit-text-fill-color:var(--ember2)}
.hero-lede{max-width:62ch;margin-top:26px;font-size:clamp(15px,1.35vw,19px);line-height:1.95;color:var(--ink2)}
.hero-lede em{font-style:normal;color:var(--gold);font-family:var(--mono)}
.hero-meta{display:flex;flex-wrap:wrap;gap:8px 26px;margin-top:26px;font-size:12.5px;color:var(--ink3)}
.hero-meta b{color:var(--ink);font-weight:500;margin-right:6px}
.hero-cta{display:flex;flex-wrap:wrap;gap:12px;margin-top:30px}
.hero-marquee{margin-top:56px;border-top:1px solid var(--line);border-bottom:1px solid var(--line);overflow:hidden;white-space:nowrap;background:rgba(255,255,255,.015)}
.hero-marquee div{display:inline-block;padding:11px 0;font-family:var(--display);font-size:11px;letter-spacing:.34em;color:var(--ink3);animation:marq 26s linear infinite}
@keyframes marq{from{transform:translateX(0)}to{transform:translateX(-50%)}}
.figrow{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid var(--line);background:rgba(20,17,12,.5)}
.figrow>div{padding:22px;border-right:1px solid var(--line)}
.figrow>div:last-child{border-right:none}
.figrow .v{font-family:var(--mono);font-size:clamp(26px,3.1vw,40px);line-height:1;color:var(--ink)}
.figrow .v small{font-family:var(--display);font-size:.34em;letter-spacing:.14em;color:var(--ink3);margin-left:5px;text-transform:uppercase}
.figrow .k{font-size:13px;color:var(--ink);margin-top:10px}
.figrow .s{font-size:11px;color:var(--ink3);font-family:var(--mono);margin-top:4px}
.sky{position:relative;height:270px;border:1px solid var(--line);background:linear-gradient(180deg,#1a1208 0%,#2a170a 42%,#4a2408 60%,#7a3d0d 74%,#120d08 76%,#0b0a08 100%);overflow:hidden}
.sky-sun{position:absolute;width:44px;height:44px;border-radius:50%;transform:translate(-50%,-50%);background:radial-gradient(circle,#fff3c4 0%,#ffd27a 30%,#ff8a2a 62%,rgba(255,91,26,0) 75%);box-shadow:0 0 60px 22px rgba(255,138,42,.45);transition:left .15s linear,top .15s linear}
.sky-horizon{position:absolute;left:0;right:0;top:76%;height:1px;background:rgba(255,179,71,.35)}
.sky-panel{position:absolute;left:50%;bottom:0;width:46%;height:20%;transform:translateX(-50%) skewX(-22deg);display:grid;grid-template-columns:repeat(3,1fr);gap:2px;background:#0c0a07;border:1px solid rgba(255,179,71,.4);padding:2px}
.sky-panel i{display:block;background:linear-gradient(160deg,#2a1f14,#1a130b);border:1px solid rgba(255,179,71,.18);transition:opacity .2s}
.sky-label{position:absolute;left:12px;bottom:10px;font-size:10px;letter-spacing:.16em;color:rgba(243,234,216,.6)}
.chapter-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.chapter-card{position:relative;display:flex;flex-direction:column;gap:10px;padding:24px;min-height:180px;text-decoration:none;color:inherit;transition:.2s}
.chapter-card:hover{transform:translateY(-4px);border-color:var(--line2);background:linear-gradient(180deg,rgba(255,255,255,.03),rgba(255,91,26,.05))}
.chapter-card h3{font-family:var(--serif);font-size:22px;margin-top:6px}
.chapter-card p{flex:1}
.chapter-arrow{position:absolute;right:20px;bottom:18px;color:var(--ember);opacity:.6;transition:.2s}
.chapter-card:hover .chapter-arrow{opacity:1;transform:translateX(4px)}
.journey{border-top:1px solid var(--line)}
.journey-row{display:grid;grid-template-columns:44px 200px minmax(0,1fr);gap:18px;align-items:baseline;padding:16px 0;border-bottom:1px solid var(--line)}
.journey-row b{font-family:var(--serif);font-size:17px}
.team-box{padding:18px 20px;border:1px solid var(--line);border-left:3px solid var(--ember);background:rgba(255,91,26,.05)}
@media (max-width:900px){.figrow{grid-template-columns:repeat(2,1fr)}.figrow>div:nth-child(2){border-right:none}.figrow>div:nth-child(-n+2){border-bottom:1px solid var(--line)}.chapter-grid{grid-template-columns:repeat(2,1fr)}.journey-row{grid-template-columns:34px 1fr}.journey-row .muted{grid-column:2}}
@media (max-width:620px){.chapter-grid{grid-template-columns:1fr}}
</style>
