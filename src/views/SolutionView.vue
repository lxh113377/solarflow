<script setup lang="ts">
import { computed, reactive } from 'vue'
import PageHead from '@/components/PageHead.vue'
import { Icon } from '@/components/Icon'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
const layers = [
  { id: 'roof', no: '01', en: 'ROOF', t: '屋顶 · 光伏阵列', c: '#ffb347', lead: '18 块 620 W 单晶硅组件，倾角 25° 朝南。把太阳光变成直流电。', pts: ['单二极管模型：辐照度与组件温度决定 I-V 曲线', '组串设计：18 块串联 STC 开路电压 1000.8 V，超过 1000 V 限值 —— 工程上需拆成 2 串 × 9 块（约 500 V）或改用 800 V 机型', '每串带独立 MPPT，遮挡时损失更小', '双面组件背面还能接到地面反射的散射光'], metrics: [['11.16', 'kWp 装机'], ['9×2', '块/串 × 串'], ['25°', '最佳倾角'], ['2', '路 MPPT']] },
  { id: 'inv', no: '02', en: 'INVERTER', t: '逆变器 · 并网口', c: '#ff5b1a', lead: '把直流电逆变成 220 V / 50 Hz 交流电，同时负责 MPPT、并网保护和数据上报。', pts: ['MPPT 扰动观察法：每 200 ms 扰动一次工作电压', '效率曲线：10% 负载最低、40%–80% 最高（约 97.5%）', '孤岛保护：电网停电 0.2 s 内切断输出', '把发电功率、直流电压、温度每 5 秒上报一次'], metrics: [['10', 'kW 额定'], ['97.5', '% 峰值效率'], ['2', '路 MPPT'], ['5', 's 上报间隔']] },
  { id: 'bat', no: '03', en: 'BATTERY', t: '电池 · 磷酸铁锂', c: '#7fe3ef', lead: '10.24 kWh 电池堆，16 串 × 3.2 V。白天存中午的余电，傍晚放出来。', pts: ['OCV-SOC 曲线 + 内阻压降：电量越低电压越平', '充放电各 96% 效率，往返约 92%', 'SOC 限制在 10%–95% 之间，DoD 越深循环寿命越短', 'BMS 监控每串电压与温度，异常即断'], metrics: [['10.24', 'kWh 容量'], ['5', 'kW 充放功率'], ['51.2', 'V 标称'], ['6000', '次循环']] },
  { id: 'grid', no: '04', en: 'GRID & HOME', t: '家庭 · 电网 · 调度', c: '#74e0a4', lead: '电从逆变器出来，先给家里用；多出来的充电池，再多的上网。什么时候充放，由动态规划决定。', pts: ['自我消纳：PV 余电先充电池，不足时放电', '峰谷套利：按 24 小时电价，动态规划求最优计划', '上网电价 0.35 元/度，谷电 0.358 元/度，峰电 0.858 元/度', '所有策略实时对比，屏幕上一眼看到省了多少'], metrics: [['24', '小时调度'], ['61', 'SOC 离散状态'], ['0.3598', '元 上网价'], ['2', '种策略对比']] },
]
const budget = reactive({ selected: 0 })
const active = computed(() => layers[budget.selected] ?? layers[0])
const flow = [
  { n: '太阳光', d: '1000 W/m² 峰值', ms: 0 },
  { n: '光伏组件', d: '效率 23% · 输出 620 W/块', ms: 0.4 },
  { n: 'MPPT', d: '扰动观察法追最大功率点', ms: 0.2 },
  { n: '逆变器', d: 'DC → AC · 效率 97.5%', ms: 1.0 },
  { n: '家庭负载', d: '先满足家庭用电', ms: 0 },
  { n: '电池', d: '余电充入 · 峰值 5 kW', ms: 0 },
  { n: '电网', d: '不足时取电 · 多余时上网', ms: 0 },
  { n: '网页', d: '每 5 秒刷新遥测与账单', ms: 5.0 },
]
const dataRows = [
  { step: '辐照度', what: 'GHI / POA · W/m²', where: '逆变器采集', size: '2 个浮点', freq: '每 5 分钟' },
  { step: '直流功率', what: '组串电压 × 电流', where: 'MPPT 输出', size: '4 个浮点', freq: '每秒' },
  { step: '交流功率', what: '逆变后有效值', where: '并网口', size: '1 个浮点', freq: '每秒' },
  { step: '电池状态', what: 'SOC / 电压 / 温度 / 循环', where: 'BMS', size: '8 个浮点', freq: '每 5 秒' },
  { step: '日账单', what: '发电 / 用电 / 上网 / 省下', where: '电站后台', size: '按小时聚合', freq: '每小时' },
]
const tradeoffs = [
  { k: '倾角定 25°', v: '苏州纬度的最佳倾角附近，全年总辐射最大', cost: '比平铺多占一点屋面，风荷载更大' },
  { k: '电池 10.24 kWh', v: '整系统回收期 5.07 年，用电自给率从 25.3% 提到 43.8%', cost: '电池从 10.24 加到 15 kWh，回收期 5.07 → 5.73 年（约 +0.14 年/kWh）' },
  { k: '两路 MPPT', v: '两朝向或部分遮挡时损失更小', cost: '接线更复杂，逆变器贵一点' },
  { k: '峰谷套利优先', v: '统一 0.10 元/kWh 折旧口径下，夏至日净成本 −8.88 元 vs 自我消纳 −8.32 元', cost: 'DP 每日多省 0.56 元，吞吐量少 7.29 kWh，循环寿命更长' },
]
function exportJson() {
  const blob = new Blob([JSON.stringify({ project: '驭光 SOLARFLOW', layers: layers.map((l) => ({ id: l.id, title: l.t, metrics: l.metrics })), flow, dataRows }, null, 2)], { type: 'application/json' })
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'solarflow-solution.json'; a.click(); URL.revokeObjectURL(a.href)
  ui.toast('已导出 solarflow-solution.json', 'ok')
}
</script>

<template>
  <div>
    <PageHead index="02" kicker="CHAPTER 02 · SOLUTION" title="一度电的旅程" en="SOLUTION"
      lede="太阳光落在屋顶上，变成直流电；逆变器把它变成交流电；家里先用，多的存进电池，再多的上网。这条路上有四站，每一站都有自己的物理和取舍。">
      <div class="row mt-2"><button class="btn btn-sm" type="button" @click="exportJson"><Icon name="file" :size="13" /> 导出方案 JSON</button></div>
    </PageHead>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">FOUR STATIONS · 四站</div><h2 class="sec-title">点一站，<em>看它干什么</em></h2></div><div class="sec-index"><b>01</b> / 04</div></div>
        <div class="layer-tabs">
          <button v-for="(l, i) in layers" :key="l.id" type="button" class="card layer-tab" :class="{ on: budget.selected === i }" :style="{ '--lc': l.c }" @click="budget.selected = i">
            <span class="mono dim">{{ l.no }}</span><b>{{ l.t }}</b><span class="en">{{ l.en }}</span>
          </button>
        </div>
        <div class="card mt-2" :style="{ borderLeft: '3px solid ' + active.c }" data-reveal>
          <div class="grid" style="grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:30px">
            <div><h3 style="font-size:24px">{{ active.t }}</h3><p class="muted mt-1">{{ active.lead }}</p><ul class="bullets mt-2"><li v-for="p in active.pts" :key="p">{{ p }}</li></ul></div>
            <div class="grid g2" style="gap:1px;background:var(--line);align-content:start">
              <div v-for="m in active.metrics" :key="m[1]" class="stat" style="padding:16px 14px;background:var(--bg2)"><div class="v">{{ m[0] }}</div><div class="l">{{ m[1] }}</div></div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">ENERGY FLOW · 能量流</div><h2 class="sec-title">从太阳光到<em>网页上的一行数</em></h2><p class="sec-desc">每条能量的去向都对应一个读数。下面这条线从辐照度出发，到网页的账单结束。</p></div></div>
        <div class="flow" data-reveal>
          <div v-for="(f, i) in flow" :key="f.n" class="flow-row">
            <span class="mono dim flow-no">{{ String(i + 1).padStart(2, '0') }}</span>
            <span class="flow-name"><b>{{ f.n }}</b> <span class="dim">— {{ f.d }}</span></span>
            <div class="flow-bar"><i :style="{ width: (100 - i * 11) + '%' }"></i></div>
            <span class="mono flow-ms">{{ f.ms ? f.ms.toFixed(1) + ' ms' : '—' }}</span>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">DATA · 数据每走一步</div><h2 class="sec-title">每一层<em>拿到什么数据</em></h2></div></div>
        <div class="card" style="padding:0" data-reveal><div class="table-wrap"><table class="tbl">
          <thead><tr><th>数据</th><th>是什么</th><th>在哪产生</th><th>格式</th><th>频率</th></tr></thead>
          <tbody><tr v-for="d in dataRows" :key="d.step"><td><b>{{ d.step }}</b></td><td>{{ d.what }}</td><td>{{ d.where }}</td><td class="mono">{{ d.size }}</td><td class="mono">{{ d.freq }}</td></tr></tbody>
        </table></div></div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">TRADE-OFFS · 取舍</div><h2 class="sec-title">为什么这样选，<em>代价是什么</em></h2></div></div>
        <div class="grid g2">
          <div v-for="t in tradeoffs" :key="t.k" class="card" data-reveal>
            <div class="card-s">DECISION</div><h3 style="font-size:20px;margin-top:10px">{{ t.k }}</h3>
            <p class="small mt-1"><span class="ok">✓</span> {{ t.v }}</p>
            <p class="small muted mt-1"><span class="ember">代价</span> {{ t.cost }}</p>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.layer-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.layer-tab{display:flex;flex-direction:column;align-items:flex-start;gap:6px;text-align:left;cursor:pointer;padding:16px;border-top:2px solid var(--line);transition:.18s}
.layer-tab:hover{border-top-color:var(--lc);transform:translateY(-2px)}
.layer-tab.on{border-color:var(--lc);background:linear-gradient(180deg,rgba(255,255,255,.04),rgba(255,91,26,.06))}
.layer-tab b{font-family:var(--serif);font-size:15px;line-height:1.35}
.layer-tab .en{font-family:var(--display);font-size:9.5px;letter-spacing:.18em;color:var(--ink3)}
.flow{display:flex;flex-direction:column;border-top:1px solid var(--line)}
.flow-row{display:grid;grid-template-columns:40px minmax(0,1.3fr) minmax(120px,1fr) 80px;gap:16px;align-items:center;padding:15px 0;border-bottom:1px solid var(--line)}
.flow-no{font-size:11px}.flow-name{font-size:14px}
.flow-bar{height:4px;background:rgba(243,234,216,.1)}
.flow-bar i{display:block;height:100%;background:linear-gradient(90deg,var(--ember),var(--amber));box-shadow:0 0 10px rgba(255,91,26,.5)}
.flow-ms{text-align:right;font-size:12.5px;color:var(--amber)}
@media (max-width:900px){.layer-tabs{grid-template-columns:repeat(2,1fr)}.flow-row{grid-template-columns:30px minmax(0,1fr) 70px}.flow-bar{display:none}}
</style>
