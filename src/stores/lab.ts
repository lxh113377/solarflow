import { defineStore } from 'pinia'
import { computed, reactive, ref, watch } from 'vue'

const KEY = 'solarflow.lab.v1'

interface LabState {
  ivRuns: { t: number; panel: string; g: number; tc: number; pmax: number; ff: number }[]
  mpptRuns: { t: number; steps: number; converged: number; loss: number }[]
  dispRuns: { t: number; strategy: string; saving: number; payback: number; socMin: number }[]
  quizBest: number; quizRuns: number; notes: string
}

const defaults: LabState = {
  ivRuns: [], mpptRuns: [], dispRuns: [],
  quizBest: 0, quizRuns: 0, notes: '',
}
function load(): LabState {
  try { const raw = localStorage.getItem(KEY); if (raw) return { ...defaults, ...JSON.parse(raw) } } catch { /* ignore */ }
  return JSON.parse(JSON.stringify(defaults))
}

export const useLabStore = defineStore('lab', () => {
  const state = reactive<LabState>(load())
  const saved = ref(0)
  let t: number | undefined
  watch(state, () => {
    window.clearTimeout(t)
    t = window.setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); saved.value = Date.now() } catch { /* ignore */ } }, 250)
  }, { deep: true })

  function addIv(run: LabState['ivRuns'][number]) { state.ivRuns.unshift(run); state.ivRuns = state.ivRuns.slice(0, 20) }
  function addMppt(run: LabState['mpptRuns'][number]) { state.mpptRuns.unshift(run); state.mpptRuns = state.mpptRuns.slice(0, 20) }
  function addDisp(run: LabState['dispRuns'][number]) { state.dispRuns.unshift(run); state.dispRuns = state.dispRuns.slice(0, 20) }
  function submitQuiz(score: number) { state.quizRuns++; if (score > state.quizBest) state.quizBest = score }
  function resetAll() { Object.assign(state, JSON.parse(JSON.stringify(defaults)) as LabState) }

  const totalRuns = computed(() => state.ivRuns.length + state.mpptRuns.length + state.dispRuns.length + state.quizRuns)
  return { state, saved, addIv, addMppt, addDisp, submitQuiz, resetAll, totalRuns }
})
