<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { Icon } from '@/components/Icon'
import { useLabStore } from '@/stores/lab'
import { useUiStore } from '@/stores/ui'

const lab = useLabStore()
const ui = useUiStore()

// ===== 手势/指令序列挑战 =====
type Cmd = 'up' | 'down' | 'left' | 'right'
const cmdLabel: Record<Cmd, string> = { up: '推', down: '拉', left: '左摆', right: '右摆' }
const cmdIcon: Record<Cmd, string> = { up: '↑', down: '↓', left: '←', right: '→' }
const challenge = ref<Cmd[]>([])
const input = ref<Cmd[]>([])
const phase = ref<'idle' | 'show' | 'input' | 'judge'>('idle')
const result = ref('')
const round = ref(1)
const bestLen = ref(0)
const timer = ref<number | null>(null)
const showIdx = ref(-1)

function rndSeq(len: number): Cmd[] { const all: Cmd[] = ['up', 'down', 'left', 'right']; return Array.from({ length: len }, () => all[Math.floor(Math.random() * 4)]) }
function startRound(reset = true) {
  if (reset) { round.value = 1; bestLen.value = 0 }
  const len = Math.min(9, 2 + round.value)
  challenge.value = rndSeq(len); input.value = []; result.value = ''
  phase.value = 'show'; showIdx.value = -1
  let i = 0
  timer.value = window.setInterval(() => {
    showIdx.value = i
    if (i >= challenge.value.length - 1) {
      window.clearInterval(timer.value!); timer.value = null
      window.setTimeout(() => { showIdx.value = -1; phase.value = 'input' }, 520)
    }
    i++
  }, 520)
}
function press(c: Cmd) {
  if (phase.value !== 'input') return
  input.value.push(c)
  if (input.value.length === challenge.value.length) judge()
}
function judge() {
  const ok = input.value.every((c, i) => c === challenge.value[i])
  if (ok) {
    result.value = '✓ 序列正确'; bestLen.value = Math.max(bestLen.value, challenge.value.length)
    lab.submitGesture(challenge.value.length)
    ui.toast('✓ 指令序列匹配成功，进入下一轮', 'ok', 1600)
    round.value++
    window.setTimeout(() => startRound(false), 900)
  } else {
    result.value = '✗ 序列不匹配，重来一次'
    phase.value = 'judge'
    ui.toast('✗ 序列不匹配', 'err', 1600)
    window.setTimeout(() => startRound(true), 900)
  }
}
function stopTimer() { if (timer.value) { clearInterval(timer.value); timer.value = null } }

// ===== 知识闯关 =====
interface Quiz { q: string; opts: string[]; a: number; e: string }
const quiz: Quiz[] = [
  { q: 'FMCW 雷达中，距离分辨率主要由什么决定？', opts: ['扫频带宽 B', '发射功率', '天线增益', 'chirp 重复周期'], a: 0, e: 'ΔR = c / (2B)，带宽越大距离分辨率越高；本作品 1.2 GHz 带宽对应 12.5 cm。' },
  { q: '均匀线阵（ULA）阵元间距超过 1λ 会导致什么？', opts: ['主瓣变窄', '出现栅瓣（空间混叠）', '噪声消失', '分辨率无限提高'], a: 1, e: 'd/λ ≥ 1/(1+|sinθ₀|) 时出现栅瓣，DOA 估计会产生假峰；常用半波长间距避免。' },
  { q: 'INT8 量化相比 FP32，模型权重体积缩小几倍？', opts: ['2 倍', '4 倍', '8 倍', '16 倍'], a: 1, e: '32 bit → 8 bit，权重体积缩为 1/4，即缩小 4 倍。' },
  { q: 'MUSIC 算法把协方差矩阵的特征分解结果分成哪两个子空间？', opts: ['信号子空间 / 噪声子空间', '时间域 / 频域', '实部 / 虚部', '幅度 / 相位'], a: 0, e: '前 K 个特征值张成信号子空间，其余 N−K 个张成噪声子空间，用噪声子空间做正交投影搜峰。' },
  { q: 'Vue Router 的 beforeEach 导航守卫在本作品中用来做什么？', opts: ['样式主题切换', '拦截未配对终端访问硬件控制台并重定向', '预加载 Three.js', '替换 localStorage'], a: 1, e: '设备未配对时访问 /device 会被重定向到 /twin 并提示完成配对，形成路由守卫演示。' },
  { q: '2D CA-CFAR 中，保护单元（guard cell）的作用是什么？', opts: ['放大噪声', '防止目标能量泄漏抬高噪声估计', '加快 FFT', '降低多普勒分辨率'], a: 1, e: '目标主瓣及旁瓣会泄漏到邻近单元，保护单元把它们排除在噪声均值之外，避免目标“吃掉”自己的门限。' },
  { q: 'A/B 分区 OTA 的最大好处是？', opts: ['升级速度更快', '升级失败可回滚到旧分区继续启动', '不需要校验签名', '节省电池'], a: 1, e: '新固件写入备用分区，启动前校验成功才切换槽位；校验失败仍可从原分区启动。' },
  { q: '为什么把 2D FFT 放在 Web Worker 里而不是主线程？', opts: ['Worker 可以直接写 DOM', '避免阻塞主线程，保持动画 60fps 与输入响应', '只有 Worker 支持 Float64Array', '让内存占用更低'], a: 1, e: '主线程一旦被几十毫秒的同步计算阻塞，动画就会掉帧；Worker 或分片计算能把主线程释放出来。' },
]
const qi = ref(0)
const picked = ref<number | null>(null)
const revealed = ref(false)
const score = ref(0)
const finished = ref(false)
const correctCount = computed(() => score.value)
function choose(i: number) {
  if (revealed.value) return
  picked.value = i; revealed.value = true
  if (i === quiz[qi.value].a) score.value++
}
function nextQ() {
  if (qi.value >= quiz.length - 1) { finished.value = true; lab.submitQuiz(score.value); return }
  qi.value++; picked.value = null; revealed.value = false
}
function restartQuiz() { qi.value = 0; picked.value = null; revealed.value = false; score.value = 0; finished.value = false }

// ===== 遥测小游戏：把雷达点拖进目标圈？ 简化：点击移动目标测距 =====
// 指令序列面板：键盘方向键映射
function onKey(e: KeyboardEvent) {
  const map: Record<string, Cmd> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }
  if (map[e.key] && phase.value === 'input') { e.preventDefault(); press(map[e.key]) }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => { stopTimer(); window.removeEventListener('keydown', onKey) })

watch(phase, () => { /* 触发重建 */ })

// ===== 自由笔记 =====
const apiBase = ''
const notes = computed({ get: () => lab.state.notes, set: (v: string) => { lab.state.notes = v } })
const noteLen = computed(() => notes.value.length)
function clearNotes() { notes.value = ''; ui.toast('笔记已清空', 'warn') }
const savedAgo = computed(() => { if (!lab.saved) return '—'; const s = Math.round((Date.now() - lab.saved) / 1000); return s < 2 ? '刚刚' : s + ' 秒前' })
</script>

<template>
  <div class="page">
    <div class="kicker">PLAYGROUND · INTERACTIVE MINI GAMES</div>
    <h1 class="h1"><span class="grad">交互游乐场</span></h1>
    <p class="lede">三个小游戏把前面实验室里的概念变成可玩的挑战：<b class="cyan">指令序列记忆</b>、<b class="gold">知识闯关</b> 与 <b class="magenta">自由实验笔记</b>。得分会写进 Pinia 并持久化到 localStorage。</p>

    <div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;margin-top:16px">
      <div class="panel">
        <div class="panel-head"><span class="panel-title">① 端侧指令序列挑战</span><span class="panel-sub">ROUND {{ round }} · 最长 {{ bestLen }} 步</span></div>
        <p class="small muted">模拟端侧手势 / 指令解码：系统按顺序“闪”出 2–9 个指令，你要用方向键（或下方按钮）原样复现。序列逐轮变长。</p>
        <div class="seq-stage">
          <template v-if="phase === 'show'">
            <div class="seq-cmd" v-if="showIdx >= 0">{{ cmdIcon[challenge[showIdx]] }}<span>{{ cmdLabel[challenge[showIdx]] }}</span></div>
            <div v-else class="dim small">准备…</div>
            <div class="dim tiny mt-1">第 {{ showIdx + 1 }} / {{ challenge.length }} 个</div>
          </template>
          <template v-else-if="phase === 'input'">
            <div class="row" style="justify-content:center;gap:8px">
              <span v-for="(c, i) in challenge" :key="i" class="seq-slot" :class="{ filled: i < input.length }">{{ i < input.length ? cmdIcon[input[i]] : '·' }}</span>
            </div>
            <div class="dim tiny mt-2">请按顺序输入（键盘方向键可用）</div>
          </template>
          <template v-else-if="phase === 'judge'">
            <div class="seq-msg" :class="result.startsWith('✓') ? 'ok' : 'gold'">{{ result }}</div>
          </template>
          <template v-else>
            <div class="dim small">点击「开始挑战」生成第一组序列</div>
          </template>
        </div>
        <div class="pad">
          <button class="pad-btn up" :disabled="phase !== 'input'" @click="press('up')">↑</button>
          <button class="pad-btn left" :disabled="phase !== 'input'" @click="press('left')">←</button>
          <button class="pad-btn down" :disabled="phase !== 'input'" @click="press('down')">↓</button>
          <button class="pad-btn right" :disabled="phase !== 'input'" @click="press('right')">→</button>
        </div>
        <div class="row">
          <button class="btn btn-primary" @click="startRound(true)"><Icon name="play" :size="14" /> 开始挑战</button>
          <span class="pill">本地最高：{{ lab.state.gestureBest }} 步</span>
          <span class="pill" v-if="phase !== 'idle'">{{ phase === 'show' ? '展示中' : phase === 'input' ? '等待输入' : '判定中' }}</span>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head"><span class="panel-title">② 星枢知识闯关</span><span class="panel-sub">{{ finished ? '完成' : `第 ${qi + 1} / ${quiz.length} 题` }} · 得分 {{ score }}</span></div>
        <template v-if="!finished">
          <div class="q-text">{{ quiz[qi].q }}</div>
          <div class="q-opts">
            <button v-for="(o, i) in quiz[qi].opts" :key="i" class="q-opt" :class="{ correct: revealed && i === quiz[qi].a, wrong: revealed && picked === i && i !== quiz[qi].a, picked: picked === i }" @click="choose(i)">
              <span class="mono q-idx">{{ 'ABCD'[i] }}</span><span>{{ o }}</span>
            </button>
          </div>
          <div v-if="revealed" class="q-exp">
            <b :class="picked === quiz[qi].a ? 'ok' : 'gold'">{{ picked === quiz[qi].a ? '✓ 回答正确' : '✗ 再接再厉' }}</b> — {{ quiz[qi].e }}
          </div>
          <div class="row mt-2">
            <button v-if="revealed" class="btn btn-primary" @click="nextQ">{{ qi === quiz.length - 1 ? '查看成绩' : '下一题 →' }}</button>
            <span v-else class="dim tiny">选择一个选项后会立刻给出解析</span>
          </div>
        </template>
        <template v-else>
          <div class="result-box">
            <div class="v mono">{{ score }}<small>/ {{ quiz.length }}</small></div>
            <div class="l">{{ score === quiz.length ? '满分！你就是星枢首席架构师 🏆' : score >= quiz.length * 0.6 ? '不错，基础扎实' : '再来一次，把解析读透' }}</div>
            <div class="row mt-2" style="justify-content:center">
              <button class="btn btn-primary" @click="restartQuiz"><Icon name="reset" :size="14" /> 再玩一次</button>
            </div>
          </div>
          <div class="dim tiny mt-2" style="text-align:center">历史最高 {{ lab.state.quizBest }} 分 · 已作答 {{ lab.state.quizRuns }} 次</div>
        </template>
      </div>
    </div>

    <div class="panel mt-3">
      <div class="panel-head"><span class="panel-title">③ 自由实验笔记（自动保存到 localStorage）</span><span class="panel-sub">{{ noteLen }} 字 · 上次保存 {{ savedAgo }}</span></div>
      <textarea v-model="notes" class="notes" rows="5" placeholder="在这里写点实验记录、灵感或对某一页的评论…（输入即自动保存，刷新不丢）"></textarea>
      <div class="row between mt-2">
        <span class="dim tiny">持久化键：nebula.lab.v1（Pinia lab store 监听 → 250ms 防抖写入）</span>
        <div class="row">
          <button class="btn btn-sm" @click="clearNotes">清空</button>
          <button class="btn btn-sm" @click="ui.toast('当前文字已保存在 localStorage 中 · ' + noteLen + ' 字', 'ok')">确认已保存</button>
        </div>
      </div>
    </div>

    <div class="grid g3 mt-3">
      <div class="stat"><div class="v">{{ lab.state.quizBest }}<small>分</small></div><div class="l">知识闯关最高分</div></div>
      <div class="stat"><div class="v">{{ lab.state.gestureBest }}<small>步</small></div><div class="l">指令序列最长记录</div></div>
      <div class="stat"><div class="v">{{ lab.totalRuns }}<small>条</small></div><div class="l">全站实验 / 游戏记录总数</div></div>
    </div>
  </div>
</template>

<style scoped>
.seq-stage{height:132px;display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:12px;border:1px dashed var(--line2);background:rgba(4,7,20,.55);margin:12px 0}
.seq-cmd{font-size:46px;line-height:1;color:var(--cyan);display:flex;align-items:center;gap:12px;text-shadow:0 0 24px rgba(34,211,238,.6);animation:pop .25s ease both}
.seq-cmd span{font-size:15px;color:var(--muted);text-shadow:none}
@keyframes pop{from{transform:scale(.8);opacity:0}to{transform:scale(1);opacity:1}}
.seq-slot{width:34px;height:34px;border-radius:9px;border:1px solid var(--line2);display:inline-flex;align-items:center;justify-content:center;font-size:17px;color:var(--dim)}
.seq-slot.filled{color:var(--gold);border-color:rgba(251,191,36,.55);background:rgba(251,191,36,.1)}
.seq-msg{font-size:16px}.seq-msg.ok{color:var(--ok)}.seq-msg.gold{color:var(--gold)}
.pad{display:grid;grid-template-columns:repeat(3,52px);grid-template-rows:repeat(2,42px);justify-content:center;gap:6px;margin-bottom:12px}
.pad-btn{border-radius:10px;border:1px solid var(--line2);background:rgba(12,18,46,.8);font-size:18px;cursor:pointer;transition:.15s}
.pad-btn:hover:not(:disabled){border-color:var(--cyan);color:var(--cyan)}
.pad-btn:disabled{opacity:.35;cursor:default}
.pad-btn.up{grid-column:2;grid-row:1}.pad-btn.left{grid-column:1;grid-row:2}.pad-btn.down{grid-column:2;grid-row:2}.pad-btn.right{grid-column:3;grid-row:2}
.q-text{font-size:15.5px;font-weight:600;line-height:1.5;min-height:48px}
.q-opts{display:flex;flex-direction:column;gap:8px;margin-top:10px}
.q-opt{display:flex;align-items:center;gap:10px;text-align:left;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:rgba(10,15,40,.5);color:var(--muted);font-size:13.5px;cursor:pointer;transition:.16s}
.q-opt:hover{border-color:rgba(34,211,238,.5);color:var(--ink)}
.q-opt.correct{border-color:var(--ok);background:rgba(52,211,153,.1);color:var(--ink)}
.q-opt.wrong{border-color:var(--warn);background:rgba(251,113,133,.1)}
.q-idx{width:22px;height:22px;border-radius:6px;border:1px solid var(--line2);display:inline-flex;align-items:center;justify-content:center;font-size:10.5px;flex:none}
.q-exp{margin-top:12px;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:rgba(4,7,20,.55);font-size:12.5px;color:var(--muted);line-height:1.7}
.result-box{text-align:center;padding:26px 10px}
.result-box .v{font-size:52px;background:linear-gradient(120deg,#fff,#6dfefb);-webkit-background-clip:text;background-clip:text;color:transparent}
.result-box .v small{font-size:16px;color:var(--muted);-webkit-text-fill-color:var(--muted);margin-left:4px}
.result-box .l{color:var(--muted);font-size:14px;margin-top:6px}
.notes{width:100%;padding:12px 14px;border-radius:12px;border:1px solid var(--line2);background:rgba(5,9,26,.75);color:var(--ink);font:inherit;font-size:13.5px;line-height:1.7;resize:vertical}
.notes:focus{outline:none;border-color:var(--cyan);box-shadow:0 0 0 3px rgba(34,211,238,.14)}
</style>
