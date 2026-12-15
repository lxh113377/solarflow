<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import PageHead from '@/components/PageHead.vue'
import { Icon } from '@/components/Icon'
import { useDeviceStore } from '@/stores/device'
import { useUiStore } from '@/stores/ui'
import { financeSim, type FinanceResult } from '@/lib/solar'

const device = useDeviceStore()
const ui = useUiStore()

interface Station { id: string; name: string; place: string; kwp: number; batteryKWh: number; status: 'online' | 'warn' | 'offline'; todayKWh: number; saving: number }
const stations = reactive<Station[]>([
  { id: 'SF-001', name: '苏州 · 自建房 18 块', place: '江苏 · 苏州', kwp: 11.2, batteryKWh: 10.24, status: 'online', todayKWh: 48.6, saving: 38.4 },
  { id: 'SF-002', name: '杭州 · 排屋 12 块', place: '浙江 · 杭州', kwp: 7.4, batteryKWh: 5.12, status: 'warn', todayKWh: 31.2, saving: 24.9 },
  { id: 'SF-003', name: '南京 · 别墅 24 块', place: '江苏 · 南京', kwp: 14.9, batteryKWh: 15.36, status: 'online', todayKWh: 62.4, saving: 51.7 },
  { id: 'SF-004', name: '合肥 · 农房屋顶 10 块', place: '安徽 · 合肥', kwp: 6.2, batteryKWh: 0, status: 'offline', todayKWh: 0, saving: 0 },
])
const filter = ref<'all' | 'online' | 'warn' | 'offline'>('all')
const shown = computed(() => stations.filter((s) => filter.value === 'all' || s.status === filter.value))
const totals = computed(() => ({ count: stations.length, online: stations.filter((s) => s.status === 'online').length, today: stations.reduce((a, s) => a + s.todayKWh, 0), saving: stations.reduce((a, s) => a + s.saving, 0) }))
const selId = ref(stations[0].id)
const selected = computed(() => stations.find((s) => s.id === selId.value) ?? stations[0])

interface Alarm { id: number; t: number; station: string; level: 'info' | 'warn' | 'crit'; title: string; ack: boolean }
const alarms = reactive<Alarm[]>([
  { id: 1, t: Date.now() - 26 * 60e3, station: 'SF-002', level: 'warn', title: '组串 2 电流比组串 1 低 18% —— 疑似局部遮挡', ack: false },
  { id: 2, t: Date.now() - 74 * 60e3, station: 'SF-004', level: 'crit', title: '逆变器离线超过 30 分钟', ack: false },
  { id: 3, t: Date.now() - 3 * 3600e3, station: 'SF-001', level: 'info', title: '电池已充满（SOC 95%），余电开始上网', ack: true },
  { id: 4, t: Date.now() - 5 * 3600e3, station: 'SF-002', level: 'warn', title: '逆变器温度 68 °C，接近降额阈值', ack: false },
])
const alarmFilter = ref<'all' | 'warn' | 'crit'>('all')
const shownAlarms = computed(() => alarms.filter((a) => alarmFilter.value === 'all' ? true : a.level === alarmFilter.value))
const openAlarms = computed(() => alarms.filter((a) => !a.ack).length)
function ack(id: number) { const a = alarms.find((x) => x.id === id); if (a) { a.ack = true; ui.toast('告警已确认', 'ok') } }
function fmtTime(t: number) { return new Date(t).toLocaleString('zh-CN', { hour12: false, month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) }

// 报表：对接基线方案的年模拟
const rep = financeSim({ lat: 31.3, panels: 18, mod: JSON.parse(JSON.stringify({ pMaxW: 620, vmp: 46.2, imp: 13.42, voc: 55.6, isc: 14.2, tempCoeffP: -0.0029, tempCoeffVoc: -0.0025, cells: 144, areaM2: 2.7, efficiency: 0.23, id: 'm620', name: '620W N 型 TOPCon 双面' })), tiltDeg: 25, azimuthDeg: 180, clearness: 0.8, inverterKW: 10, loadKWh: 18, evMode: 'night', batteryKWh: 10.24, pMaxW: 5000, preset: 'js', strategy: 'tou', modulePricePerW: 0.78, inverterPricePerKW: 350, batteryPricePerKWh: 1050, installPricePerKW: 1200 }) as FinanceResult
const months = ['1 月', '2 月', '3 月', '4 月', '5 月', '6 月', '7 月', '8 月', '9 月', '10 月', '11 月', '12 月']
const monthShare = [0.0556, 0.0637, 0.0881, 0.0984, 0.1086, 0.107, 0.1076, 0.1013, 0.088, 0.074, 0.0564, 0.0512]
const monthRows = months.map((m, i) => ({ m, pv: Math.round(rep.annualPVKWh * monthShare[i]), save: Math.round(rep.annualSaving * monthShare[i]) }))

function download(name: string, text: string, type = 'text/csv;charset=utf-8') {
  const blob = new Blob(['\ufeff' + text], { type }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); URL.revokeObjectURL(a.href)
  ui.toast('已导出 ' + name, 'ok')
}
function exportCsv() { const head = '月份,发电量(kWh),节省(元)\n'; download('solarflow-report-2026.csv', head + monthRows.map((r) => `${r.m},${r.pv},${r.save}`).join('\n')) }
function exportStations() { const head = '编号,电站,地区,kWp,电池kWh,状态,今日发电kWh\n'; download('solarflow-stations.csv', head + stations.map((s) => `${s.id},${s.name},${s.place},${s.kwp},${s.batteryKWh},${s.status},${s.todayKWh}`).join('\n')) }
</script>

<template>
  <div>
    <PageHead index="05" kicker="CHAPTER 05 · CONSOLE" title="电站后台" en="THE CONSOLE"
      lede="把家里、亲戚家、朋友家的屋顶放在一张表里：哪些在线、哪里在告警、今天发了多少电、这个月省了多少钱。">
      <div class="row mt-2"><span class="pill" :class="device.paired ? 'ok' : ''">{{ device.paired ? '● 已连接 ' + device.config.name : '○ 未连接逆变器 —— 数据为示例' }}</span><span class="tag">未确认告警 {{ openAlarms }} 条</span></div>
    </PageHead>

    <section class="section tight">
      <div class="page-wrap">
        <div class="figrow" data-reveal>
          <div><div class="v">{{ totals.count }}<small>座</small></div><div class="k">电站总数</div><div class="s">{{ totals.online }} 座在线</div></div>
          <div><div class="v">{{ totals.today.toFixed(1) }}<small>kWh</small></div><div class="k">今日总发电</div><div class="s">示例数据</div></div>
          <div><div class="v">{{ Math.round(totals.saving) }}<small>元</small></div><div class="k">今日总节省</div><div class="s">峰谷套利后</div></div>
          <div><div class="v">{{ openAlarms }}<small>条</small></div><div class="k">待确认告警</div><div class="s">红 1 · 橙 2</div></div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">STATIONS · 电站列表</div><h2 class="sec-title">点一行，<em>看它的详情</em></h2></div></div>
        <div class="row mb-2"><div class="seg"><button v-for="f in (['all','online','warn','offline'] as const)" :key="f" type="button" :class="{ on: filter === f }" @click="filter = f">{{ { all: '全部', online: '在线', warn: '告警', offline: '离线' }[f] }}</button></div><span class="small dim">筛选后 {{ shown.length }} 座</span><button class="btn btn-sm" type="button" style="margin-left:auto" @click="exportStations"><Icon name="file" :size="13" /> 导出电站 CSV</button></div>
        <div class="card" style="padding:0" data-reveal>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>编号</th><th>电站</th><th>地区</th><th class="num">装机 kWp</th><th class="num">电池 kWh</th><th>状态</th><th class="num">今日发电</th></tr></thead>
            <tbody><tr v-for="s in shown" :key="s.id" :class="{ sel: s.id === selId }" style="cursor:pointer" @click="selId = s.id"><td class="mono">{{ s.id }}</td><td><b>{{ s.name }}</b></td><td>{{ s.place }}</td><td class="num mono">{{ s.kwp.toFixed(1) }}</td><td class="num mono">{{ s.batteryKWh.toFixed(1) }}</td><td><span class="pill" :class="{ ok: s.status === 'online', er: s.status === 'warn' }">{{ { online: '在线', warn: '告警', offline: '离线' }[s.status] }}</span></td><td class="num mono">{{ s.todayKWh.toFixed(1) }}</td></tr></tbody>
          </table></div>
        </div>
        <div class="grid g2 mt-2" data-reveal>
          <div class="card"><div class="card-h"><span class="card-t">{{ selected.name }}</span><span class="card-s">{{ selected.id }} · {{ selected.place }}</span></div>
            <div class="grid g2"><div class="stat"><div class="v">{{ selected.kwp.toFixed(1) }}<small>kWp</small></div><div class="l">装机容量</div></div><div class="stat"><div class="v">{{ selected.batteryKWh.toFixed(1) }}<small>kWh</small></div><div class="l">电池容量</div></div><div class="stat"><div class="v">{{ selected.todayKWh.toFixed(1) }}<small>kWh</small></div><div class="l">今日发电</div></div><div class="stat"><div class="v">{{ selected.saving.toFixed(1) }}<small>元</small></div><div class="l">今日节省</div></div></div></div>
          <div class="card"><div class="card-h"><span class="card-t">交接说明</span><span class="card-s">NOTES</span></div><ul class="bullets"><li>电站列表与告警是单机示例数据，真实数据会从逆变器的 MQTT 上报里来。</li><li>点任意一行，左侧详情卡会跟着切换 —— 这是 Pinia 里一个选中 id 驱动的。</li><li>「已连接」的逆变器来自「设备与电池」页的配对状态，同一个 store。</li></ul></div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">ALARMS · 告警中心</div><h2 class="sec-title">按级别筛选，<em>点一下确认</em></h2></div></div>
        <div class="row mb-2"><div class="seg"><button v-for="f in (['all','warn','crit'] as const)" :key="f" type="button" :class="{ on: alarmFilter === f }" @click="alarmFilter = f">{{ { all: '全部', warn: '警告', crit: '严重' }[f] }}</button></div><span class="small dim">待确认 {{ openAlarms }} 条</span></div>
        <div class="alarms" data-reveal>
          <div v-for="a in shownAlarms" :key="a.id" class="alarm" :class="[a.level, { ack: a.ack }]">
            <span class="alarm-level mono">{{ { info: 'INFO', warn: 'WARN', crit: 'CRIT' }[a.level] }}</span>
            <div class="alarm-body"><b>{{ a.title }}</b><span class="dim tiny mono">{{ a.station }} · {{ fmtTime(a.t) }}</span></div>
            <button v-if="!a.ack" class="btn btn-sm" type="button" @click="ack(a.id)">确认</button><span v-else class="small ok">已确认</span>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">REPORT · 月度报表</div><h2 class="sec-title">12 个月的<em>发电与节省</em></h2><p class="sec-desc">按基准方案（苏州 18 块 620 W + 10.24 kWh 电池 + 峰谷套利）逐月汇总，全部是现场算出来的。</p></div><div class="sec-index"><b>12</b> / 12</div></div>
        <div class="card" style="padding:0" data-reveal><div class="table-wrap"><table class="tbl"><thead><tr><th>月份</th><th class="num">发电量 kWh</th><th class="num">节省 元</th><th>占比</th></tr></thead>
          <tbody><tr v-for="r in monthRows" :key="r.m"><td>{{ r.m }}</td><td class="num mono">{{ r.pv }}</td><td class="num mono ember">{{ r.save }}</td><td><div class="meter" style="margin:0"><i :style="{ width: Math.max(2, r.pv / 700 * 100) + '%' }"></i></div></td></tr>
            <tr class="total"><td><b>全年</b></td><td class="num mono">{{ Math.round(rep.annualPVKWh) }}</td><td class="num mono ember">{{ Math.round(rep.annualSaving) }}</td><td class="dim">回收期 {{ rep.paybackYears.toFixed(1) }} 年</td></tr></tbody></table></div></div>
        <div class="row mt-2" data-reveal><button class="btn btn-primary" type="button" @click="exportCsv"><Icon name="file" :size="14" /> 导出月度报表 CSV</button><RouterLink to="/lab" class="btn"><Icon name="pulse" :size="14" /> 去实验室改参数</RouterLink></div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.figrow{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid var(--line);background:rgba(20,17,12,.5)}
.figrow>div{padding:22px;border-right:1px solid var(--line)}.figrow>div:last-child{border-right:none}
.figrow .v{font-family:var(--mono);font-size:clamp(26px,3.2vw,40px);line-height:1}.figrow .v small{font-size:.34em;color:var(--ink3);margin-left:4px}
.figrow .k{font-size:13px;margin-top:10px}.figrow .s{font-size:11px;color:var(--ink3);font-family:var(--mono);margin-top:4px}
.tbl tr.sel td{background:rgba(255,91,26,.07)}
.alarms{display:flex;flex-direction:column;gap:8px}
.alarm{display:grid;grid-template-columns:64px minmax(0,1fr) auto;gap:14px;align-items:center;padding:14px 16px;border:1px solid var(--line);border-left:3px solid var(--ink3);background:rgba(20,17,12,.5)}
.alarm.info{border-left-color:var(--cyan)}.alarm.warn{border-left-color:var(--amber)}.alarm.crit{border-left-color:var(--red)}
.alarm.ack{opacity:.5}
.alarm-level{font-size:10px;letter-spacing:.14em}.alarm.warn .alarm-level{color:var(--amber)}.alarm.crit .alarm-level{color:var(--red)}
.alarm-body{display:flex;flex-direction:column;gap:3px;font-size:14px}
tr.total td{border-top:1px solid var(--line2);background:rgba(255,91,26,.04)}
@media (max-width:820px){.figrow{grid-template-columns:repeat(2,1fr)}.figrow>div:nth-child(2){border-right:none}.figrow>div:nth-child(-n+2){border-bottom:1px solid var(--line)}}
</style>
