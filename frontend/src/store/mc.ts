import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export interface MCScenario {
  id: string
  name: string
  description: string
  params: Record<string, number>
  category: string
}

export interface MCResult {
  scenario: string
  iterations: number
  estimate: number
  trueValue?: number
  error?: number
  samples: number[]
  convergence: number[]
}

export interface HypTestResult {
  testType: string
  statistic: number
  pValue: number
  significant: boolean
  alpha: number
  df?: number
}

export interface ExperimentGroup {
  id: string
  name: string
  scenarioId: string
  params: Record<string, number>
  iterations: number
  color: string
  result?: MCResult
}

export interface Experiment {
  id: string
  name: string
  description: string
  problem: string
  createdAt: number
  groups: ExperimentGroup[]
  anovaResult?: AnovaResult
}

export interface AnovaResult {
  testType: string
  fStatistic: number
  pValue: number
  significant: boolean
  alpha: number
  dfBetween: number
  dfWithin: number
  ssBetween: number
  ssWithin: number
  msBetween: number
  msWithin: number
}

function normalRandom(): number {
  let u = 0, v = 0
  while (u === 0) u = Math.random()
  while (v === 0) v = Math.random()
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v)
}

function runMC(scenario: MCScenario, n: number): MCResult {
  const samples: number[] = []
  const convergence: number[] = []

  if (scenario.id === 'pi') {
    let inside = 0
    for (let i = 0; i < n; i++) {
      const x = Math.random() * 2 - 1, y = Math.random() * 2 - 1
      if (x * x + y * y <= 1) inside++
      samples.push(x * x + y * y <= 1 ? 1 : 0)
      convergence.push((inside / (i + 1)) * 4)
    }
    const estimate = (inside / n) * 4
    return { scenario: 'pi', iterations: n, estimate, trueValue: Math.PI, error: Math.abs(estimate - Math.PI), samples, convergence }
  }
  if (scenario.id === 'brownian') {
    let pos = 0
    const dt = scenario.params.dt || 0.01
    for (let i = 0; i < n; i++) { pos += normalRandom() * Math.sqrt(dt); samples.push(pos) }
    convergence.push(...samples.slice(0, 200))
    return { scenario: 'brownian', iterations: n, estimate: pos, samples, convergence }
  }
  if (scenario.id === 'option') {
    const { S0 = 100, K = 105, r = 0.05, sigma = 0.2, T = 1 } = scenario.params
    let payoffSum = 0
    for (let i = 0; i < n; i++) {
      const ST = S0 * Math.exp((r - 0.5 * sigma * sigma) * T + sigma * Math.sqrt(T) * normalRandom())
      const p = Math.max(ST - K, 0); payoffSum += p; samples.push(p)
      if ((i + 1) % 50 === 0) convergence.push((payoffSum / (i + 1)) * Math.exp(-r * T))
    }
    return { scenario: 'option', iterations: n, estimate: (payoffSum / n) * Math.exp(-r * T), samples, convergence }
  }
  if (scenario.id === 'random_walk') {
    let pos = 0
    for (let i = 0; i < n; i++) { pos += Math.random() > 0.5 ? 1 : -1; samples.push(pos) }
    convergence.push(...samples.slice(0, 200))
    return { scenario: 'random_walk', iterations: n, estimate: pos, samples, convergence }
  }
  if (scenario.id === 'diffusion') {
    const { D = 1, dt = 0.01 } = scenario.params
    let x = 0, y = 0
    for (let i = 0; i < n; i++) {
      x += normalRandom() * Math.sqrt(2 * D * dt); y += normalRandom() * Math.sqrt(2 * D * dt)
      samples.push(Math.sqrt(x * x + y * y))
    }
    convergence.push(...samples.slice(0, 200))
    return { scenario: 'diffusion', iterations: n, estimate: Math.sqrt(x * x + y * y), samples, convergence }
  }
  // gambler
  const { p = 0.45, bankroll = 50, goal = 100 } = scenario.params
  let ruinCount = 0
  for (let i = 0; i < n; i++) {
    let money = bankroll
    let steps = 0
    while (money > 0 && money < goal && steps < 10000) { money += Math.random() < p ? 1 : -1; steps++ }
    if (money <= 0) ruinCount++
    samples.push(money <= 0 ? 0 : 1)
    convergence.push(ruinCount / (i + 1))
  }
  return { scenario: 'gambler', iterations: n, estimate: ruinCount / n, samples, convergence }
}

export const SCENARIOS: MCScenario[] = [
  { id: 'pi', name: '圆周率π估算', description: '随机投点估算π值，观察收敛过程', params: {}, category: '基础' },
  { id: 'brownian', name: '布朗运动模拟', description: '粒子热运动随机路径模拟', params: { dt: 0.01 }, category: '物理' },
  { id: 'option', name: '欧式期权定价', description: 'Black-Scholes期权价格蒙特卡洛估算', params: { S0: 100, K: 105, r: 0.05, sigma: 0.2, T: 1 }, category: '金融' },
  { id: 'random_walk', name: '随机游走', description: '一维离散随机游走轨迹模拟', params: {}, category: '基础' },
  { id: 'diffusion', name: '粒子扩散', description: '二维粒子随机扩散位移分析', params: { D: 1, dt: 0.01 }, category: '物理' },
  { id: 'gambler', name: '赌徒破产', description: '不利赌局下资金耗尽概率估算', params: { p: 0.45, bankroll: 50, goal: 100 }, category: '概率' }
]

const GROUP_COLORS = ['#06b6d4', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444', '#ec4899', '#6366f1', '#84cc16']

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2)
}

function runANOVA(groups: number[][]): AnovaResult | null {
  const k = groups.length
  if (k < 3) return null
  const allData = groups.flat()
  const N = allData.length
  const grandMean = allData.reduce((a, b) => a + b, 0) / N

  let ssBetween = 0, ssWithin = 0
  const groupMeans = groups.map(g => g.reduce((a, b) => a + b, 0) / g.length)

  for (let i = 0; i < k; i++) {
    const group = groups[i]
    const mean = groupMeans[i]
    ssBetween += group.length * (mean - grandMean) ** 2
    for (const x of group) {
      ssWithin += (x - mean) ** 2
    }
  }

  const dfBetween = k - 1
  const dfWithin = N - k
  const msBetween = ssBetween / dfBetween
  const msWithin = ssWithin / dfWithin
  const fStatistic = msBetween / msWithin

  const pValue = fDistributionCDF(fStatistic, dfBetween, dfWithin)
  const significant = pValue < 0.05

  return {
    testType: '单因素方差分析 (One-way ANOVA)',
    fStatistic: Math.round(fStatistic * 1000) / 1000,
    pValue: Math.round(pValue * 10000) / 10000,
    significant,
    alpha: 0.05,
    dfBetween,
    dfWithin,
    ssBetween: Math.round(ssBetween * 1000) / 1000,
    ssWithin: Math.round(ssWithin * 1000) / 1000,
    msBetween: Math.round(msBetween * 1000) / 1000,
    msWithin: Math.round(msWithin * 1000) / 1000
  }
}

function fDistributionCDF(f: number, d1: number, d2: number): number {
  if (f <= 0) return 1
  const x = (d1 * f) / (d1 * f + d2)
  return 1 - regularizedIncompleteBeta(x, d1 / 2, d2 / 2)
}

function regularizedIncompleteBeta(x: number, a: number, b: number): number {
  const bt = x === 0 || x === 1 ? 0 : Math.exp(gammaLn(a + b) - gammaLn(a) - gammaLn(b) + a * Math.log(x) + b * Math.log(1 - x))
  if (x < (a + 1) / (a + b + 2)) {
    return bt * betaCF(x, a, b) / a
  } else {
    return 1 - bt * betaCF(1 - x, b, a) / b
  }
}

function betaCF(x: number, a: number, b: number): number {
  const maxIter = 200, eps = 3e-7
  let qab = a + b, qap = a + 1, qam = a - 1
  let c = 1, d = 1 - qab * x / qap, h = d
  for (let i = 1; i <= maxIter; i++) {
    const m = i, t1 = m * (b - m) * x / ((qam + 2 * m) * (a + 2 * m))
    d = 1 / (1 + t1 * d), c = 1 + t1 / c, h *= d * c
    const t2 = -(a + m) * (qab + m) * x / ((a + 2 * m) * (qap + 2 * m))
    d = 1 / (1 + t2 * d), c = 1 + t2 / c, h *= d * c
    if (Math.abs(1 - d * c) < eps) break
  }
  return h
}

function gammaLn(x: number): number {
  const cof = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]
  let y = x, tmp = x + 5.5, ser = 1.000000000190015
  tmp -= (x + 0.5) * Math.log(tmp)
  for (let j = 0; j < 6; j++) ser += cof[j] / ++y
  return -tmp + Math.log(2.5066282746310005 * ser / x)
}

function precomputedPIResult(seed: number, iterations: number): MCResult {
  let inside = 0
  const samples: number[] = []
  const convergence: number[] = []
  let s = seed
  function pseudoRandom() {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
  for (let i = 0; i < iterations; i++) {
    const x = pseudoRandom() * 2 - 1, y = pseudoRandom() * 2 - 1
    const hit = x * x + y * y <= 1 ? 1 : 0
    inside += hit
    samples.push(hit)
    convergence.push((inside / (i + 1)) * 4)
  }
  const estimate = (inside / iterations) * 4
  return { scenario: 'pi', iterations, estimate, trueValue: Math.PI, error: Math.abs(estimate - Math.PI), samples, convergence }
}

function precomputedOptionResult(seed: number, iterations: number, sigma: number): MCResult {
  const S0 = 100, K = 105, r = 0.05, T = 1
  let payoffSum = 0
  const samples: number[] = []
  const convergence: number[] = []
  let s = seed
  function normal() {
    let u = 0, v = 0
    while (u === 0) { s = (s * 9301 + 49297) % 233280; u = s / 233280 }
    while (v === 0) { s = (s * 9301 + 49297) % 233280; v = s / 233280 }
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v)
  }
  for (let i = 0; i < iterations; i++) {
    const ST = S0 * Math.exp((r - 0.5 * sigma * sigma) * T + sigma * Math.sqrt(T) * normal())
    const p = Math.max(ST - K, 0)
    payoffSum += p
    samples.push(p)
    if ((i + 1) % Math.max(1, Math.floor(iterations / 200)) === 0) {
      convergence.push((payoffSum / (i + 1)) * Math.exp(-r * T))
    }
  }
  return { scenario: 'option', iterations, estimate: (payoffSum / iterations) * Math.exp(-r * T), samples, convergence }
}

const SAMPLE_PI_EXPERIMENT: Experiment = {
  id: 'demo-pi-exp',
  name: 'π值估算精度对比实验',
  description: '比较不同迭代次数对π值估算精度的影响',
  problem: '如何通过增加迭代次数提高蒙特卡洛估算π值的精度？',
  createdAt: Date.now(),
  groups: [
    { id: 'demo-pi-g1', name: '1000次迭代', scenarioId: 'pi', params: {}, iterations: 1000, color: GROUP_COLORS[0], result: precomputedPIResult(12345, 1000) },
    { id: 'demo-pi-g2', name: '2000次迭代', scenarioId: 'pi', params: {}, iterations: 2000, color: GROUP_COLORS[1], result: precomputedPIResult(23456, 2000) },
    { id: 'demo-pi-g3', name: '5000次迭代', scenarioId: 'pi', params: {}, iterations: 5000, color: GROUP_COLORS[2], result: precomputedPIResult(34567, 5000) }
  ],
  anovaResult: undefined
}

SAMPLE_PI_EXPERIMENT.anovaResult = (() => {
  const samples = SAMPLE_PI_EXPERIMENT.groups.map(g => g.result!.samples.slice(0, 100))
  return runANOVA(samples) || undefined
})()

const SAMPLE_OPTION_EXPERIMENT: Experiment = {
  id: 'demo-option-exp',
  name: '欧式期权定价波动率对比',
  description: '测试不同波动率参数下的期权价格敏感性',
  problem: '波动率σ如何影响欧式看涨期权的蒙特卡洛定价结果？',
  createdAt: Date.now(),
  groups: [
    { id: 'demo-opt-g1', name: '低波动率 σ=0.1', scenarioId: 'option', params: { S0: 100, K: 105, r: 0.05, sigma: 0.1, T: 1 }, iterations: 2000, color: GROUP_COLORS[0], result: precomputedOptionResult(11111, 2000, 0.1) },
    { id: 'demo-opt-g2', name: '中波动率 σ=0.2', scenarioId: 'option', params: { S0: 100, K: 105, r: 0.05, sigma: 0.2, T: 1 }, iterations: 2000, color: GROUP_COLORS[1], result: precomputedOptionResult(22222, 2000, 0.2) },
    { id: 'demo-opt-g3', name: '高波动率 σ=0.3', scenarioId: 'option', params: { S0: 100, K: 105, r: 0.05, sigma: 0.3, T: 1 }, iterations: 2000, color: GROUP_COLORS[2], result: precomputedOptionResult(33333, 2000, 0.3) }
  ],
  anovaResult: undefined
}

SAMPLE_OPTION_EXPERIMENT.anovaResult = (() => {
  const samples = SAMPLE_OPTION_EXPERIMENT.groups.map(g => g.result!.samples.slice(0, 100))
  return runANOVA(samples) || undefined
})()

export const useMCStore = defineStore('mc', () => {
  const currentScenario = ref<MCScenario>(SCENARIOS[0])
  const iterations = ref(1000)
  const result = ref<MCResult | null>(null)
  const testResult = ref<HypTestResult | null>(null)
  const isRunning = ref(false)

  const experiments = ref<Experiment[]>([SAMPLE_PI_EXPERIMENT, SAMPLE_OPTION_EXPERIMENT])
  const currentExperiment = ref<Experiment | null>(SAMPLE_PI_EXPERIMENT)
  const isRunningBatch = ref(false)

  function runSimulation() {
    isRunning.value = true
    setTimeout(() => { result.value = runMC(currentScenario.value, iterations.value); isRunning.value = false }, 10)
  }

  function runTest(g1: number[], g2: number[]) {
    const n1 = g1.length, n2 = g2.length
    const m1 = g1.reduce((a, b) => a + b, 0) / n1
    const m2 = g2.reduce((a, b) => a + b, 0) / n2
    const v1 = g1.reduce((s, x) => s + (x - m1) ** 2, 0) / (n1 - 1)
    const v2 = g2.reduce((s, x) => s + (x - m2) ** 2, 0) / (n2 - 1)
    const se = Math.sqrt(v1 / n1 + v2 / n2)
    const t = (m1 - m2) / se
    const df = Math.round((v1 / n1 + v2 / n2) ** 2 / ((v1 / n1) ** 2 / (n1 - 1) + (v2 / n2) ** 2 / (n2 - 1)))
    const pValue = 2 * (1 - Math.min(0.9999, Math.abs(t) / (Math.abs(t) + Math.sqrt(df))))
    testResult.value = { testType: 'Welch T检验', statistic: Math.round(t * 1000) / 1000, pValue: Math.round(pValue * 10000) / 10000, significant: pValue < 0.05, alpha: 0.05, df }
  }

  function setScenario(s: MCScenario) { currentScenario.value = s; result.value = null }

  const convergenceData = computed(() => {
    if (!result.value) return [] as [number, number][]
    return result.value.convergence.slice(0, 200).map((v, i): [number, number] => [i, Math.round(v * 100000) / 100000])
  })

  const histogramData = computed(() => {
    if (!result.value) return { xAxis: [] as number[], data: [] as number[] }
    const s = result.value.samples.slice(0, 1000)
    const mn = Math.min(...s), mx = Math.max(...s)
    const bins = 20, bs = (mx - mn) / bins || 1
    const counts = new Array(bins).fill(0)
    s.forEach(v => { counts[Math.min(bins - 1, Math.floor((v - mn) / bs))]++ })
    return { xAxis: Array.from({ length: bins }, (_, i) => Math.round((mn + i * bs) * 100) / 100), data: counts }
  })

  function createExperiment(name: string, description: string, problem: string) {
    const exp: Experiment = {
      id: generateId(),
      name,
      description,
      problem,
      createdAt: Date.now(),
      groups: []
    }
    experiments.value.push(exp)
    return exp
  }

  function updateExperiment(id: string, updates: Partial<Experiment>) {
    const idx = experiments.value.findIndex(e => e.id === id)
    if (idx >= 0) {
      experiments.value[idx] = { ...experiments.value[idx], ...updates }
      if (currentExperiment.value?.id === id) {
        currentExperiment.value = experiments.value[idx]
      }
    }
  }

  function deleteExperiment(id: string) {
    const idx = experiments.value.findIndex(e => e.id === id)
    if (idx >= 0) {
      experiments.value.splice(idx, 1)
      if (currentExperiment.value?.id === id) {
        currentExperiment.value = null
      }
    }
  }

  function setCurrentExperiment(exp: Experiment | null) {
    currentExperiment.value = exp
  }

  function addGroup(expId: string, name: string, scenarioId: string, params: Record<string, number>, iterations: number) {
    const exp = experiments.value.find(e => e.id === expId)
    if (!exp) return
    const color = GROUP_COLORS[exp.groups.length % GROUP_COLORS.length]
    const group: ExperimentGroup = {
      id: generateId(),
      name,
      scenarioId,
      params,
      iterations,
      color
    }
    exp.groups.push(group)
    if (currentExperiment.value?.id === expId) {
      currentExperiment.value = { ...exp }
    }
    return group
  }

  function updateGroup(expId: string, groupId: string, updates: Partial<ExperimentGroup>) {
    const exp = experiments.value.find(e => e.id === expId)
    if (!exp) return
    const idx = exp.groups.findIndex(g => g.id === groupId)
    if (idx >= 0) {
      exp.groups[idx] = { ...exp.groups[idx], ...updates }
      if (currentExperiment.value?.id === expId) {
        currentExperiment.value = { ...exp }
      }
    }
  }

  function deleteGroup(expId: string, groupId: string) {
    const exp = experiments.value.find(e => e.id === expId)
    if (!exp) return
    const idx = exp.groups.findIndex(g => g.id === groupId)
    if (idx >= 0) {
      exp.groups.splice(idx, 1)
      exp.groups.forEach((g, i) => { g.color = GROUP_COLORS[i % GROUP_COLORS.length] })
      if (currentExperiment.value?.id === expId) {
        currentExperiment.value = { ...exp }
      }
    }
  }

  async function runBatchSimulation(expId: string) {
    const exp = experiments.value.find(e => e.id === expId)
    if (!exp || exp.groups.length === 0) return

    isRunningBatch.value = true
    for (const group of exp.groups) {
      const scenario = SCENARIOS.find(s => s.id === group.scenarioId)
      if (scenario) {
        const mergedParams = { ...scenario.params, ...group.params }
        const fullScenario = { ...scenario, params: mergedParams }
        const result = runMC(fullScenario, group.iterations)
        group.result = result
      }
      await new Promise(resolve => setTimeout(resolve, 50))
    }

    const completedGroups = exp.groups.filter(g => g.result)
    if (completedGroups.length >= 3) {
      const samples = completedGroups.map(g => g.result!.samples.slice(0, 100))
      const anova = runANOVA(samples)
      if (anova) exp.anovaResult = anova
    }

    if (currentExperiment.value?.id === expId) {
      currentExperiment.value = { ...exp }
    }
    isRunningBatch.value = false
  }

  return {
    currentScenario, iterations, result, testResult, isRunning,
    experiments, currentExperiment, isRunningBatch,
    convergenceData, histogramData,
    runSimulation, runTest, setScenario,
    createExperiment, updateExperiment, deleteExperiment, setCurrentExperiment,
    addGroup, updateGroup, deleteGroup, runBatchSimulation
  }
})
