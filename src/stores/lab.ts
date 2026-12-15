import { defineStore } from 'pinia'
import { computed, reactive, ref, watch } from 'vue'

const KEY = 'nebula.lab.v1'

interface LabState {
  radarRuns: { t: number; targets: number; maxRange: number; cfar: string; noise: number }[]
  beamRuns: { t: number; n: number; angle: number; mode: string; peak: number; alias: number }[]
  quantRuns: { t: number; bits: number; channels: number; ratio: number; acc: number }[]
  budget: { duty: number; sampleRate: number; channels: number; modelMB: number; batteryWh: number; targetHours: number }
  quizBest: number
  quizRuns: number
  gestureBest: number
  notes: string
}

const defaults: LabState = {
  radarRuns: [], beamRuns: [], quantRuns: [],
  budget: { duty: 0.25, sampleRate: 20000, channels: 4, modelMB: 3.2, batteryWh: 12.4, targetHours: 8 },
  quizBest: 0, quizRuns: 0, gestureBest: 0, notes: ''
}

function load(): LabState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return { ...defaults, ...parsed, budget: { ...defaults.budget, ...(parsed.budget ?? {}) } }
    }
  } catch { /* ignore */ }
  return JSON.parse(JSON.stringify(defaults))
}

export const useLabStore = defineStore('lab', () => {
  const state = reactive<LabState>(load())
  const saved = ref(0)
  let t: number | undefined
  watch(state, () => {
    window.clearTimeout(t)
    t = window.setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(state)); saved.value = Date.now() } catch { /* ignore */ }
    }, 250)
  }, { deep: true })

  function addRadar(run: LabState['radarRuns'][number]) { state.radarRuns.unshift(run); state.radarRuns = state.radarRuns.slice(0, 20) }
  function addBeam(run: LabState['beamRuns'][number]) { state.beamRuns.unshift(run); state.beamRuns = state.beamRuns.slice(0, 20) }
  function addQuant(run: LabState['quantRuns'][number]) { state.quantRuns.unshift(run); state.quantRuns = state.quantRuns.slice(0, 20) }
  function submitQuiz(score: number) { state.quizRuns++; if (score > state.quizBest) state.quizBest = score }
  function submitGesture(score: number) { if (score > state.gestureBest) state.gestureBest = score }
  function resetAll() {
    const fresh = JSON.parse(JSON.stringify(defaults)) as LabState
    Object.assign(state, fresh)
  }

  const totalRuns = computed(() => state.radarRuns.length + state.beamRuns.length + state.quantRuns.length + state.quizRuns)
  return { state, saved, addRadar, addBeam, addQuant, submitQuiz, submitGesture, resetAll, totalRuns }
})
