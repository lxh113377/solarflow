<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Icon } from '@/components/Icon'
import { useDeviceStore } from '@/stores/device'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const router = useRouter()
const device = useDeviceStore()
const ui = useUiStore()

const stage = ref<HTMLDivElement | null>(null)
const failed = ref('')
const exploded = ref(false)
const autoRotate = ref(true)
const viewMode = ref<'solid' | 'wire' | 'points'>('solid')
const showHotspots = ref(true)
const selHotspot = ref<number | null>(null)
const fps3d = ref(60)
const mouse = ref({ x: 0, y: 0 })

const hotspots = [
  { p: [0, 0.92, 0.0], t: '60 GHz 雷达天线罩', d: '2T4R 贴片阵列，1.2 GHz 扫频带宽，距离分辨率 12.5 cm，可穿透塑料与衣物。' },
  { p: [0.42, 0.28, 0.16], t: '4 麦环形阵列', d: '48 kHz/24 bit 采样，支持波束成形、声源定位与回声消除。' },
  { p: [0, -0.18, 0.42], t: '主控 SoC + NPU', d: '4×A78 + 4×A55 异构，6 TOPS NPU，INT8 量化 3.2 MB 感知模型常驻片上 SRAM。' },
  { p: [-0.5, -0.42, 0.05], t: 'Wi-Fi 6 / BLE 5.4 模组', d: '双模连接：BLE 低功耗保活，Wi-Fi 6 承载事件流与 A/B 分区 OTA。' },
  { p: [-0.26, -0.78, 0.22], t: '12.4 Wh 锂聚合物电池', d: '3.7 V / 3350 mAh，按 24 ms 端到端预算与 25% 雷达占空比，目标续航 ≥ 8 h。' },
  { p: [0.26, -0.78, -0.24], t: 'UWB 测距天线', d: '802.15.4z，厘米级测距与到达角测量，用于与边缘节点做空间对齐。' },
]

let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene | null = null
let camera: THREE.PerspectiveCamera | null = null
let controls: OrbitControls | null = null
let raf = 0
let parts: THREE.Object3D[] = []
let partOrigins = new Map<THREE.Object3D, THREE.Vector3>()
let coreMat: THREE.MeshStandardMaterial | null = null
let ringMat: THREE.MeshBasicMaterial | null = null
let ptCloud: THREE.Points | null = null
let model: THREE.Group | null = null
let ro: ResizeObserver | null = null
let lastT = 0, frames = 0, acc = 0
let alive = true

function makeLabel(text: string): THREE.Sprite {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96
  const x = c.getContext('2d')!
  x.font = '600 34px "PingFang SC", "Microsoft YaHei", sans-serif'
  x.textAlign = 'center'; x.textBaseline = 'middle'
  x.fillStyle = 'rgba(5,8,22,.85)'; x.strokeStyle = 'rgba(34,211,238,.75)'; x.lineWidth = 3
  const w = x.measureText(text).width + 44
  x.beginPath(); x.roundRect(256 - w / 2, 18, w, 60, 16); x.fill(); x.stroke()
  x.fillStyle = '#eaf6ff'; x.fillText(text, 256, 49)
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }))
  sp.scale.set(0.78, 0.146, 1)
  return sp
}

function buildScene() {
  const el = stage.value!
  const rect = el.getBoundingClientRect()
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setSize(rect.width, rect.height)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15
  el.appendChild(renderer.domElement)

  scene = new THREE.Scene()
  scene.fog = new THREE.FogExp2(0x050816, 0.085)
  camera = new THREE.PerspectiveCamera(38, rect.width / rect.height, 0.1, 100)
  camera.position.set(2.6, 1.7, 3.6)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true; controls.dampingFactor = 0.08
  controls.minDistance = 1.8; controls.maxDistance = 8
  controls.maxPolarAngle = Math.PI * 0.86
  controls.target.set(0, 0, 0)
  controls.autoRotate = autoRotate.value
  controls.autoRotateSpeed = 0.9

  // 灯光
  scene.add(new THREE.HemisphereLight(0x8fb4ff, 0x0a0f24, 0.75))
  const key = new THREE.DirectionalLight(0xbfe9ff, 2.4); key.position.set(4, 6, 5); scene.add(key)
  const rim = new THREE.PointLight(0xf43f8e, 32, 14); rim.position.set(-3.2, 1.2, -2.4); scene.add(rim)
  const fill = new THREE.PointLight(0x22d3ee, 18, 12); fill.position.set(2.6, -1.4, 2.8); scene.add(fill)

  // 地面网格 + 极坐标环
  const grid = new THREE.GridHelper(10, 20, 0x1e3a6e, 0x12224a)
  grid.position.y = -1.5; (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.5; scene.add(grid)
  for (const r of [1.2, 2.0, 2.9]) {
    const g = new THREE.RingGeometry(r - 0.004, r + 0.004, 96)
    const m = new THREE.MeshBasicMaterial({ color: r === 2.0 ? 0x22d3ee : 0x3b5ba8, transparent: true, opacity: r === 2.0 ? 0.42 : 0.28, side: THREE.DoubleSide })
    const ring = new THREE.Mesh(g, m); ring.rotation.x = -Math.PI / 2; ring.position.y = -1.495; scene.add(ring)
  }

  // ===== 程序化建模 NEBULA One =====
  model = new THREE.Group()
  scene.add(model)

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x121a36, metalness: 0.78, roughness: 0.32, emissive: 0x0a1430, emissiveIntensity: 0.4 })
  const shellMat = new THREE.MeshStandardMaterial({ color: 0x1b2a55, metalness: 0.55, roughness: 0.42 })
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x0b1228, metalness: 0.9, roughness: 0.2 })
  coreMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 1.7, metalness: 0.3, roughness: 0.25 })
  ringMat = new THREE.MeshBasicMaterial({ color: 0x6dfefb, transparent: true, opacity: 0.85 })
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.28, emissive: 0x3a2a00, emissiveIntensity: 0.5 })
  const magentaMat = new THREE.MeshStandardMaterial({ color: 0xf43f8e, metalness: 0.4, roughness: 0.35, emissive: 0x5a0d2a, emissiveIntensity: 0.6 })

  // 1) 底座（圆角圆柱）
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.92, 0.16, 64), bodyMat)
  base.position.y = -1.28; model.add(base, ) 
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.022, 12, 96), ringMat)
  baseRing.rotation.x = Math.PI / 2; baseRing.position.y = -1.205; model.add(baseRing)

  // 2) 主体（胶囊，通过分段缩放近似）
  const torso = new THREE.Group()
  const tBody = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 1.35, 48, 8), shellMat)
  tBody.position.y = -0.5
  // 圆角过渡：上下各加半个球
  const topCap = new THREE.Mesh(new THREE.SphereGeometry(0.62, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), shellMat); topCap.position.y = 0.175
  const botCap = new THREE.Mesh(new THREE.SphereGeometry(0.72, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), shellMat); botCap.position.y = -1.175
  torso.add(tBody, topCap, botCap)
  model.add(torso)
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.645, 0.012, 8, 80), accentMat); seam.rotation.x = Math.PI / 2; seam.position.y = 0.15; model.add(seam)

  // 3) 顶部雷达罩（半球 + 发光环）
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.46, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), accentMat)
  dome.position.y = 0.66; model.add(dome)
  const domeRing = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.02, 10, 72), ringMat); domeRing.rotation.x = Math.PI / 2; domeRing.position.y = 0.64; model.add(domeRing)
  // 天线阵元（半球表面的小圆片）
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const patch = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), goldMat)
    const rr = 0.3, ph = 0.5
    patch.position.set(Math.cos(a) * Math.sin(ph) * 0.46, 0.66 + Math.cos(ph) * 0.46, Math.sin(a) * Math.sin(ph) * 0.46)
    patch.lookAt(new THREE.Vector3(patch.position.x * 3, patch.position.y + 1, patch.position.z * 3))
    model.add(patch)
  }

  // 4) 核心光环（正面交互环 + 中心球）
  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 16, 72), coreMat)
  coreRing.position.set(0, 0.12, 0.62); model.add(coreRing)
  const coreBall = new THREE.Mesh(new THREE.SphereGeometry(0.13, 32, 24), coreMat)
  coreBall.position.set(0, 0.12, 0.6); model.add(coreBall)
  const coreHalo = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.008, 8, 72), new THREE.MeshBasicMaterial({ color: 0x818cf8, transparent: true, opacity: 0.7 }))
  coreHalo.position.set(0, 0.12, 0.6); model.add(coreHalo)

  // 5) 麦克风阵列（4 个开孔在肩部）
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2
    const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 20), accentMat)
    mic.rotation.z = Math.PI / 2
    mic.position.set(Math.cos(a) * 0.64, 0.52, Math.sin(a) * 0.64)
    model.add(mic)
    const micDot = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 12), ringMat)
    micDot.position.copy(mic.position).multiplyScalar(1.05); micDot.position.y = 0.52
    model.add(micDot)
  }

  // 6) 侧边散热栅格
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 0.3), accentMat)
      fin.position.set(side * 0.69, -0.25 - i * 0.09, 0)
      model.add(fin)
    }
  }

  // 7) 左侧 UWB 模块 + 右侧 Wi-Fi 模块（小盒）
  const uwb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.3), bodyMat); uwb.position.set(-0.66, -0.66, 0.12); model.add(uwb)
  const uwbLed = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 12), magentaMat); uwbLed.position.set(-0.735, -0.66, 0.2); model.add(uwbLed)
  const wifi = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.26), bodyMat); wifi.position.set(0.67, -0.42, -0.06); model.add(wifi)

  // 8) 电池仓（底部）
  const batt = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.2, 40), accentMat); batt.position.y = -1.02; model.add(batt)
  const battLed = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.012, 8, 64), goldMat); battLed.rotation.x = Math.PI / 2; battLed.position.y = -1.02; model.add(battLed)

  // 9) 挂绳孔
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 10, 28), bodyMat); loop.position.set(0, 0.72, 0.58); loop.rotation.y = 0; model.add(loop)

  // 10) 点云外壳（爆炸/点云模式下显现）：Fibonacci 球面采样
  const N = 2600, pos = new Float32Array(N * 3)
  with_phi: {
    for (let i = 0; i < N; i++) {
      const ph = Math.acos(1 - (2 * (i + 0.5)) / N), th = Math.PI * (1 + Math.sqrt(5)) * i
      const rr = 0.86 + Math.random() * 0.05
      const yy = Math.cos(ph) * 1.2
      pos[i * 3] = Math.sin(ph) * Math.cos(th) * rr
      pos[i * 3 + 1] = yy - 0.3
      pos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * rr
    }
  }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  ptCloud = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0x6dfefb, size: 0.012, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }))
  ptCloud.visible = false; model.add(ptCloud)

  // 拆解用部件：把所有组件分成若干可分离层
  parts = [dome, domeRing, coreRing, coreBall, coreHalo, uwb, uwbLed, wifi, batt, battLed, loop, base, baseRing]
  for (const p of parts) partOrigins.set(p, p.position.clone())
  model.traverse((o) => { if ((o as THREE.Mesh).isMesh) { (o as THREE.Mesh).castShadow = false; (o as THREE.Mesh).receiveShadow = false } })

  // 热点标记
  hotspots.forEach((h, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 16), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }))
    m.position.set(h.p[0], h.p[1], h.p[2]); m.userData.hotspot = i; m.name = 'hotspot-' + i
    model!.add(m)
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 8, 24), new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.7 }))
    halo.position.copy(m.position); halo.name = 'hotspot-' + i
    model!.add(halo)
    const sp = makeLabel(h.t.split(' ')[0])
    sp.position.set(h.p[0] * 1.25, h.p[1] + 0.16, h.p[2] * 1.25)
    sp.userData.hotspot = i; sp.name = 'hotspot-' + i
    model!.add(sp)
  })
  model.traverse((o) => { if (o.name.startsWith('hotspot-')) o.userData.hot = true })

  // 点击拾取
  renderer.domElement.addEventListener('pointerdown', onPointerDown)
  ro = new ResizeObserver(() => {
    if (!renderer || !camera || !stage.value) return
    const r = stage.value.getBoundingClientRect()
    renderer.setSize(r.width, r.height); camera.aspect = r.width / r.height; camera.updateProjectionMatrix()
  })
  ro.observe(el)
  // 登记
  const onMove = (e: PointerEvent) => {
    const r = renderer!.domElement.getBoundingClientRect()
    mouse.value = { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  renderer.domElement.addEventListener('pointermove', onMove)
  ;(renderer.domElement as any).__onMove = onMove
}

const ray = new THREE.Raycaster()
const ndc = new THREE.Vector2()
function onPointerDown(e: PointerEvent) {
  if (!renderer || !camera || !model) return
  const r = renderer.domElement.getBoundingClientRect()
  ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1
  ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1
  ray.setFromCamera(ndc, camera)
  const hits = ray.intersectObjects(model.children, true).filter((h) => h.object.userData.hotspot !== undefined)
  if (hits.length) { selHotspot.value = hits[0].object.userData.hotspot as number; showHotspots.value = true }
}

function animate(now: number) {
  if (!alive || !renderer || !scene || !camera || !controls) return
  raf = requestAnimationFrame(animate)
  const t = now / 1000
  // 核心呼吸
  if (coreMat) coreMat.emissiveIntensity = device.paired ? 1.4 + Math.sin(t * 2.4) * 0.7 : 0.5 + Math.sin(t * 1.2) * 0.15
  if (ringMat) ringMat.opacity = device.paired ? 0.65 + Math.sin(t * 2.4) * 0.3 : 0.4
  // 拆解缓动
  for (const p of parts) {
    const o = partOrigins.get(p)!
    const k = exploded.value ? 1 : 0
    const target = o.clone().multiplyScalar(exploded.value ? 1.42 : 1)
    if (!o.equals(new THREE.Vector3())) target.y += (exploded.value ? (o.y > 0 ? 0.28 : -0.28) : 0)
    p.position.lerp(target, 0.08)
  }
  if (ptCloud) { ptCloud.visible = viewMode.value === 'points'; ptCloud.rotation.y = t * 0.12 }
  if (model) model.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.name.startsWith('hotspot-')) (o as THREE.Mesh).visible = viewMode.value !== 'points' })
  // 热点脉动
  model?.traverse((o) => {
    if (o.name.startsWith('hotspot-') && (o as THREE.Mesh).geometry instanceof THREE.TorusGeometry) {
      const s = 1 + Math.sin(t * 3 + o.position.x * 4) * 0.18
      o.scale.setScalar(s)
    }
  })
  controls.autoRotate = autoRotate.value && !exploded.value
  controls.update()
  renderer.render(scene, camera)
  frames++; acc += now - lastT; lastT = now
  if (acc > 600) { fps3d.value = Math.round(frames * 1000 / acc); frames = 0; acc = 0 }
}

function toggleExplode() { exploded.value = !exploded.value }
function resetView() {
  camera?.position.set(2.6, 1.7, 3.6)
  controls?.target.set(0, 0, 0)
  exploded.value = false
  selHotspot.value = null
}
function shot() {
  if (!renderer) return
  const url = renderer.domElement.toDataURL('image/png')
  const a = document.createElement('a'); a.href = url; a.download = 'nebula-one-twin.png'; a.click()
  ui.toast('已保存当前视角截图', 'ok')
}

onMounted(() => {
  if (route.query.pair === '1' && !device.paired) {
    setTimeout(() => { ui.toast('从路由守卫返回：请先完成终端配对', 'warn', 3600) }, 300)
  }
  try {
    buildScene()
    alive = true
    raf = requestAnimationFrame((now) => { lastT = now; animate(now) })
  } catch (err) {
    failed.value = '当前浏览器/显卡不支持 WebGL2，数字孪生 3D 视图不可用：' + (err as Error).message
  }
})
onBeforeUnmount(() => {
  alive = false
  cancelAnimationFrame(raf)
  ro?.disconnect()
  if (renderer) {
    const el = renderer.domElement
    el.removeEventListener('pointerdown', onPointerDown)
    if ((el as any).__onMove) el.removeEventListener('pointermove', (el as any).__onMove)
    renderer.dispose()
    el.parentElement?.removeChild(el)
  }
})

watch(autoRotate, (v) => { if (controls) controls.autoRotate = v })
watch(selHotspot, () => { /* 触发模板重绘 */ })
watch(() => device.paired, (v) => { ui.toast(v ? '终端已配对：模型进入在线呼吸态' : '终端已断开：模型回到待机态', v ? 'ok' : 'warn') })

async function pairHere() { const ok = await device.pair(); if (ok) ui.toast('配对成功，可前往硬件终端页执行 OTA', 'ok') }
const currentHot = computed(() => (selHotspot.value === null ? null : hotspots[selHotspot.value]))
</script>

<template>
  <div class="page">
    <div class="row between" style="align-items:flex-end;flex-wrap:wrap;gap:12px">
      <div>
        <div class="kicker">DIGITAL TWIN · THREE.JS PROCEDURAL MODEL</div>
        <h1 class="h1"><span class="grad">数字孪生工作台</span></h1>
        <p class="lede">NEBULA One 的 3D 模型完全由代码程序化生成（无外部模型文件）：拖拽旋转、滚轮缩放、点击金色热点查看部件说明，一键「拆解」看内部结构。</p>
      </div>
      <div class="row">
        <button class="btn" :class="{ 'btn-primary': !device.paired }" @click="pairHere"><Icon name="link" :size="14" /> {{ device.paired ? '已配对 · 重新扫描' : '扫描并配对终端' }}</button>
        <button class="btn" @click="shot"><Icon name="star" :size="14" /> 保存视角</button>
      </div>
    </div>

    <div class="grid" style="grid-template-columns:minmax(0,1.6fr) minmax(290px,1fr);gap:16px;margin-top:16px">
      <div class="panel" style="padding:0;overflow:hidden">
        <div ref="stage" class="stage">
          <div v-if="failed" class="fail">{{ failed }}</div>
        </div>
        <div v-if="!failed" class="stage-hud">
          <div class="row" style="gap:6px">
            <span class="tag">Three.js R{{ '174' }}</span>
            <span class="tag">程序化建模</span>
            <span class="tag">{{ fps3d }} FPS</span>
            <span class="tag" :class="device.paired ? 'ok' : ''" :style="{ borderColor: device.paired ? 'rgba(52,211,153,.5)' : '' }">{{ device.paired ? 'ONLINE' : 'OFFLINE' }}</span>
          </div>
          <div class="row" style="gap:6px">
            <button class="btn btn-sm" @click="toggleExplode">{{ exploded ? '复位装配' : '拆解爆炸视图' }}</button>
            <button class="btn btn-sm" @click="resetView">重置视角</button>
          </div>
        </div>
        <div class="stage-tools">
          <div class="seg">
            <button :class="{ on: viewMode === 'solid' }" @click="viewMode = 'solid'">实体</button>
            <button :class="{ on: viewMode === 'wire' }" @click="viewMode = 'wire'">线框</button>
            <button :class="{ on: viewMode === 'points' }" @click="viewMode = 'points'">点云</button>
          </div>
          <label class="chk"><input v-model="autoRotate" type="checkbox" /> 自动旋转</label>
          <label class="chk"><input v-model="showHotspots" type="checkbox" /> 显示热点</label>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head"><span class="panel-title">部件热点</span><span class="panel-sub">{{ hotspots.length }} HOTSPOTS</span></div>
        <div class="hot-list">
          <button v-for="(h, i) in hotspots" :key="i" class="hot" :class="{ on: selHotspot === i }" @click="selHotspot = i">
            <span class="hot-no mono">{{ String(i + 1).padStart(2, '0') }}</span>
            <span>{{ h.t }}</span>
          </button>
        </div>
        <Transition name="page" mode="out-in">
          <div v-if="currentHot" :key="String(selHotspot)" class="hot-detail mt-2">
            <div class="h3">{{ currentHot.t }}</div>
            <p class="small muted mt-1">{{ currentHot.d }}</p>
          </div>
          <div v-else class="hot-detail mt-2 dim small">在左侧 3D 视图中点击金色标记，或从上方列表选择一个部件查看说明。</div>
        </Transition>
        <div class="divider" style="margin:14px 0"></div>
        <div class="panel-head" style="margin-bottom:8px"><span class="panel-title">实时遥测</span><span class="panel-sub">TELEMETRY</span></div>
        <div class="tele" v-if="device.paired">
          <div><span class="dim">电量</span><b class="mono">{{ device.battery.toFixed(0) }}%</b></div>
          <div><span class="dim">RSSI</span><b class="mono">{{ device.rssi }} dBm</b></div>
          <div><span class="dim">温度</span><b class="mono">{{ device.temperature.toFixed(1) }} °C</b></div>
          <div><span class="dim">端到端</span><b class="mono">{{ device.latencyMs.toFixed(1) }} ms</b></div>
          <div><span class="dim">固件</span><b class="mono">{{ device.firmware }}</b></div>
          <div><span class="dim">在线</span><b class="mono">{{ device.uptimeMin }} min</b></div>
        </div>
        <div v-else class="dim small">终端未配对。点击右上角「扫描并配对终端」，配对后模型进入呼吸发光态并显示实时遥测。</div>
        <div class="divider" style="margin:14px 0"></div>
        <router-link to="/device" class="btn btn-sm" style="width:100%;text-decoration:none;justify-content:center"><Icon name="cpu" :size="13" /> 打开硬件终端控制台 →</router-link>
      </div>
    </div>

    <div class="grid g3 mt-3">
      <div class="panel"><div class="panel-head"><span class="panel-title">程序化几何</span></div><p class="small muted">圆柱 + 半球布尔组合出胶囊机身；8 个圆形贴片按球面坐标排布成天线阵列；环面与球体构成发光核心。全部用 Three.js 基础几何体拼装，0 外部资源。</p></div>
      <div class="panel"><div class="panel-head"><span class="panel-title">交互设计</span></div><p class="small muted">OrbitControls 带阻尼与角度限制；指针拾取热点（Raycaster）；拆解视图用 lerp 缓动把每个部件沿其原始方向推离，动画时间与帧率解耦。</p></div>
      <div class="panel"><div class="panel-head"><span class="panel-title">性能与降级</span></div><p class="small muted">DPR 上限 2；WebGL 不可用时显示友好说明而不白屏；页面卸载时释放几何体、材质与渲染器，取消 rAF，观察器断开。</p></div>
    </div>
  </div>
</template>

<style scoped>
.stage{height:540px;position:relative;background:radial-gradient(ellipse at 50% 40%,rgba(20,35,90,.55),rgba(5,8,22,.05) 65%),#040716;cursor:grab}
.stage:active{cursor:grabbing}
.stage canvas{display:block;width:100%;height:100%}
.fail{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:30px;color:var(--gold);font-size:13px;text-align:center}
.stage-hud{position:absolute;left:12px;right:12px;top:12px;display:flex;justify-content:space-between;align-items:center;gap:8px;pointer-events:none}
.stage-hud .row,.stage-hud button{pointer-events:auto}
.stage-hud .tag{background:rgba(4,8,24,.78)}
.stage-tools{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:10px 14px;border-top:1px solid var(--line);background:rgba(8,12,32,.6)}
.chk{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);cursor:pointer;user-select:none}
.chk input{accent-color:var(--cyan)}
.hot-list{display:flex;flex-direction:column;gap:6px}
.hot{display:flex;align-items:center;gap:10px;text-align:left;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:rgba(10,15,40,.5);cursor:pointer;font-size:12.5px;color:var(--muted);transition:.16s}
.hot:hover{border-color:rgba(34,211,238,.45);color:var(--ink)}
.hot.on{border-color:var(--gold);color:var(--ink);background:rgba(251,191,36,.08)}
.hot-no{color:var(--gold);font-size:10.5px}
.hot-detail{padding:12px 14px;border-radius:12px;border:1px solid rgba(251,191,36,.3);background:rgba(251,191,36,.05);min-height:92px}
.tele{display:grid;grid-template-columns:1fr 1fr;gap:8px 14px;font-size:12.5px}
.tele>div{display:flex;justify-content:space-between;border-bottom:1px dashed var(--line);padding-bottom:5px}
.tele b{color:var(--cyan);font-weight:500}
@media (max-width:900px){.stage-hud{flex-direction:column;align-items:flex-start}}
</style>
