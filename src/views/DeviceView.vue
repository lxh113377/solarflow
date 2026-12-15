<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import PageHead from '@/components/PageHead.vue'
import { Icon } from '@/components/Icon'
import { useDeviceStore } from '@/stores/device'
import { useUiStore } from '@/stores/ui'
import { BATTERY, ocvOfSoc, packVoltage, cycleLifeOfDod, priceCurve } from '@/lib/solar'

const route = useRoute()
const device = useDeviceStore()
const ui = useUiStore()

const form = reactive({ name: device.config.name, location: device.config.location, endpoint: device.config.endpoint, inverterKw: device.config.inverterKw, batteryKwh: device.config.batteryKwh, strategy: device.config.strategy })
const errors = reactive<Record<string, string>>({})
const savedAt = ref(0)
function validate(): boolean {
  errors.name = form.name.trim().length < 2 ? '名称至少 2 个字符' : ''
  errors.location = !form.location.trim() ? '请填写电站位置（例如：江苏 · 苏州 · 3 号楼顶）' : ''
  errors.endpoint = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.local$/.test(form.endpoint) ? '' : '需要是 xxxx.local 形式的主机名'
  errors.inverterKw = Number.isFinite(form.inverterKw) && form.inverterKw >= 3 && form.inverterKw <= 30 ? '' : '逆变器功率需要在 3–30 kW 之间'
  errors.batteryKwh = Number.isFinite(form.batteryKwh) && form.batteryKwh >= 0 && form.batteryKwh <= 40 ? '' : '电池容量需要在 0–40 kWh 之间'
  return !Object.values(errors).some(Boolean)
}
function save() {
  if (!validate()) { ui.toast('表单有未通过校验的项，请先修正标红项', 'err'); return }
  Object.assign(device.config, form); savedAt.value = Date.now()
  device.log(`配置已保存：${form.name} · ${form.inverterKw} kW / ${form.batteryKwh} kWh`, 'ok')
  ui.toast('逆变器配置已保存到本机浏览器', 'ok')
}

const events = computed(() => device.eventLog.slice(0, 12))
const otaBusy = computed(() => ['downloading', 'verifying', 'applying'].includes(device.otaState))
const otaLabel = computed(() => device.otaState === 'idle' ? '待命' : device.otaState === 'downloading' ? '下载固件' : device.otaState === 'verifying' ? '校验签名' : device.otaState === 'applying' ? '写入 B 分区' : '升级完成')
function fmtTime(t: number) { return new Date(t).toLocaleTimeString('zh-CN', { hour12: false }) }
async function onPair() {
  if (device.paired) { device.unpair(); ui.toast('已断开逆变器', 'warn'); return }
  const ok = await device.pair(); if (ok) ui.toast('连接成功 · 遥测已开始', 'ok')
}
async function onOta() {
  if (!device.paired) { ui.toast('请先连接屋顶逆变器', 'warn'); return }
  await device.runOta()
  if (device.otaState === 'done') ui.toast('固件升级完成，已切到新版本', 'ok')
}
if (route.query.pair === '1' && !device.paired) setTimeout(() => ui.toast('请先点「扫描并连接屋顶逆变器」完成配对', 'info', 3600), 300)

/* 电池详情 */
const soc = computed(() => device.paired ? Math.round(device.battery) : 76)
const packV = computed(() => packVoltage(soc.value / 100, 2200))
const ocv = computed(() => ocvOfSoc(soc.value / 100))
const life = computed(() => cycleLifeOfDod(0.8))
const prices = priceCurve('js', 'tou')
const nowHour = new Date().getHours()
const nowPrice = computed(() => prices[nowHour] ?? 0.55)
const priceState = computed(() => nowPrice.value >= 0.8 ? '峰电' : nowPrice.value <= 0.4 ? '谷电' : '平电')
watch(() => device.battery, () => {})
</script>

<template>
  <div>
    <PageHead index="03" kicker="CHAPTER 03 · DEVICE" title="屋顶逆变器与电池" en="THE DEVICE"
      lede="这是逆变器的控制台：登记它的参数、连上它、给它升级固件。连上之后，遥测数据才会刷新，管理后台的电站列表也才会认这台设备。">
      <div class="row mt-2"><span class="pill" :class="{ ok: device.paired }">{{ device.paired ? '已连接 · 遥测中' : '未连接' }}</span><span class="tag">{{ device.firmware }}（A/B 分区）</span><span class="tag">Wi-Fi / BLE / RS485</span></div>
    </PageHead>

    <section class="section tight">
      <div class="page-wrap">
        <div class="figrow" data-reveal>
          <div><div class="v">{{ device.paired ? soc + '%' : '—' }}</div><div class="k">电池 SOC</div><div class="s">{{ device.paired ? '组端 ' + packV.toFixed(1) + ' V' : '未连接 · 不刷新' }}</div></div>
          <div><div class="v">{{ device.paired ? device.rssi + ' dBm' : '—' }}</div><div class="k">Wi-Fi 信号</div><div class="s">TLS 1.3 加密上报</div></div>
          <div><div class="v">{{ device.paired ? device.temperature.toFixed(1) + ' °C' : '—' }}</div><div class="k">逆变器温度</div><div class="s">过温保护 85 °C</div></div>
          <div><div class="v">{{ device.firmware }}</div><div class="k">当前固件</div><div class="s">{{ device.paired ? '已运行 ' + device.uptimeMin + ' 分钟' : '未连接' }}</div></div>
        </div>
        <div class="row mt-2" data-reveal>
          <button class="btn btn-primary" type="button" @click="onPair"><Icon name="link" :size="14" /> {{ device.paired ? '断开连接' : '扫描并连接屋顶逆变器' }}</button>
          <span class="small dim">配对是进入「电站后台」的前置条件 —— 路由守卫会检查它</span>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="grid" style="grid-template-columns:minmax(0,1.2fr) minmax(300px,1fr);gap:18px">
          <div class="card" data-reveal>
            <div class="card-h"><span class="card-t">逆变器配置</span><span class="card-s">表单校验 → 本地保存</span></div>
            <div class="grid g2">
              <div class="field" :class="{ err: errors.name }"><label>设备名称 <span class="dim tiny">必填</span></label><input v-model="form.name" type="text" placeholder="例如：驭光 · 屋顶逆变器" @blur="validate" /><span class="msg">{{ errors.name }}</span></div>
              <div class="field" :class="{ err: errors.location }"><label>电站位置 <span class="dim tiny">必填</span></label><input v-model="form.location" type="text" placeholder="例如：江苏 · 苏州 · 3 号楼顶" @blur="validate" /><span class="msg">{{ errors.location }}</span></div>
              <div class="field" :class="{ err: errors.endpoint }"><label>逆变器主机名 <span class="dim tiny">*.local</span></label><input v-model="form.endpoint" type="text" placeholder="solarflow-home.local" @blur="validate" /><span class="msg">{{ errors.endpoint }}</span></div>
              <div class="field" :class="{ err: errors.inverterKw }"><label>逆变器额定功率 <b>{{ form.inverterKw }} kW</b></label><input v-model.number="form.inverterKw" type="number" min="3" max="30" step="1" @blur="validate" /><span class="msg">{{ errors.inverterKw }}</span></div>
              <div class="field" :class="{ err: errors.batteryKwh }"><label>电池容量 <b>{{ form.batteryKwh }} kWh</b></label><input v-model.number="form.batteryKwh" type="number" min="0" max="40" step="0.5" @blur="validate" /><span class="msg">{{ errors.batteryKwh }}</span></div>
              <div class="field"><label>调度策略</label><div class="seg"><button type="button" :class="{ on: form.strategy === 'self' }" @click="form.strategy = 'self'">自我消纳</button><button type="button" :class="{ on: form.strategy === 'tou' }" @click="form.strategy = 'tou'">峰谷套利</button></div><span class="hint">策略决定电池什么时候充电、什么时候放电</span></div>
            </div>
            <div class="row"><button class="btn btn-primary" type="button" @click="save"><Icon name="check" :size="14" /> 校验并保存配置</button><span v-if="savedAt" class="dim tiny">已保存于 {{ fmtTime(savedAt) }}</span></div>
          </div>

          <div class="card" data-reveal>
            <div class="card-h"><span class="card-t">固件升级</span><span class="card-s">A/B 分区 · 失败回滚</span></div>
            <div class="row between" style="margin-bottom:10px"><span class="mono small">{{ device.firmware }} <span class="dim">→</span> <span class="ember">{{ device.targetFirmware }}</span></span><span class="pill" :class="device.otaState === 'done' ? 'ok' : device.otaState === 'idle' ? '' : 'gd'">{{ otaLabel }}</span></div>
            <div class="meter" :class="device.otaState === 'done' ? 'ok' : ''"><i :style="{ width: device.otaProgress + '%' }"></i></div>
            <div class="row between mt-1"><span class="tiny mono dim">{{ device.otaProgress }}%</span><span class="tiny dim">签名校验失败自动退回旧分区</span></div>
            <button class="btn btn-primary mt-2" style="width:100%" type="button" :disabled="!device.paired || otaBusy" @click="onOta"><Icon name="bolt" :size="14" /> {{ otaBusy ? '升级中…' : !device.paired ? '请先连接逆变器' : '开始固件升级' }}</button>
            <div class="divider"></div>
            <div class="small muted mb-2">设备事件（最近 12 条）</div>
            <div class="log mono"><div v-if="!events.length" class="dim">还没有事件。点「扫描并连接屋顶逆变器」开始。</div><div v-for="(e, i) in events" :key="i" class="log-row"><span class="dim">{{ fmtTime(e.t) }}</span><span :class="e.level === 'ok' ? 'ok' : e.level === 'warn' ? 'gold' : 'ember'">{{ e.text }}</span></div></div>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="page-wrap">
        <div class="sec-head" data-reveal><div><div class="sec-kicker">BATTERY · 磷酸铁锂电池</div><h2 class="sec-title">现在这块电池<em>什么状态</em></h2><p class="sec-desc">三组数字都来自同一个真实公式：16 串 × 3.2 V 的 OCV-SOC 曲线，加上内阻压降。</p></div></div>
        <div class="grid g3">
          <div class="card" data-reveal><div class="card-s">SOC · 荷电状态</div><div class="mono" style="font-size:52px;line-height:1.1">{{ soc }}<small style="font-size:18px;color:var(--ink3)">%</small></div><div class="meter mt-1"><i :style="{ width: soc + '%' }"></i></div><p class="small muted mt-1">限制在 10%–95% 之间，当前还剩 {{ (soc / 100 * BATTERY.capacityKWh).toFixed(1) }} kWh 可用。</p></div>
          <div class="card" data-reveal><div class="card-s">OCV · 开路电压</div><div class="mono" style="font-size:44px;line-height:1.1">{{ ocv.toFixed(1) }}<small style="font-size:16px;color:var(--ink3)">V</small></div><p class="small muted mt-1">16 串 LFP。SOC 在 30%–80% 之间时电压曲线很平 —— 所以 BMS 算 SOC 要靠安时积分，不能只测电压。</p><div class="mt-2"><span class="tag">{{ (BATTERY.capacityKWh).toFixed(2) }} kWh</span><span class="tag">51.2 V 标称</span></div></div>
          <div class="card" data-reveal><div class="card-s">DEGRADATION · 循环寿命</div><div class="mono" style="font-size:44px;line-height:1.1">{{ life.toLocaleString('zh-CN') }}<small style="font-size:14px;color:var(--ink3)"> 次</small></div><p class="small muted mt-1">80% 放电深度（DoD）下约 {{ life.toLocaleString('zh-CN') }} 次，每天一充一放 ≈ {{ (life / 365).toFixed(0) }} 年寿命。</p><div class="mt-2"><span class="tag">充放电效率 96%</span><span class="tag">往返 92%</span></div></div>
        </div>
        <div class="card mt-2" data-reveal><div class="card-h"><span class="card-t">当前电价时段</span><span class="card-s">江苏居民峰谷 · 实时读取本机时间</span></div>
          <div class="row between"><span><span class="pill" :class="priceState === '峰电' ? 'er' : priceState === '谷电' ? 'ok' : ''">{{ priceState }}</span> <span class="mono ember" style="font-size:20px">{{ nowPrice.toFixed(3) }} 元/度</span></span><span class="small dim">{{ nowHour }}:00 的电价 —— 电池此时{{ priceState === '峰电' ? '应该放电，替家里省钱' : priceState === '谷电' ? '应该充电（若还有余量）' : '视 SOC 与 PV 余电情况决定' }}</span></div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.figrow{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid var(--line);background:rgba(20,17,12,.5)}
.figrow>div{padding:22px;border-right:1px solid var(--line)}.figrow>div:last-child{border-right:none}
.figrow .v{font-family:var(--mono);font-size:clamp(26px,3vw,38px);line-height:1.1}
.figrow .k{font-size:13px;color:var(--ink);margin-top:10px}.figrow .s{font-size:11px;color:var(--ink3);font-family:var(--mono);margin-top:4px}
.log{max-height:190px;overflow:auto;font-size:11px;line-height:1.7;padding:10px 12px;border:1px solid var(--line);background:rgba(4,4,3,.6);color:var(--ink2)}
.log-row{display:flex;gap:8px;border-bottom:1px dashed rgba(243,234,216,.1);padding:2px 0}
@media (max-width:820px){.figrow{grid-template-columns:repeat(2,1fr)}.figrow>div:nth-child(2){border-right:none}.figrow>div:nth-child(-n+2){border-bottom:1px solid var(--line)}}
</style>
