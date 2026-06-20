<template>
  <div class="space-y-4">
    <div v-if="!exp" class="bg-slate-800 rounded-lg p-8 border border-slate-700 text-center text-slate-500">
      请先在左侧选择一个实验查看对比结果
    </div>

    <div v-else>
      <div class="bg-slate-800 rounded-lg p-4 border border-slate-700 mb-4">
        <h3 class="text-lg font-bold text-cyan-400">{{ exp.name }}</h3>
        <p class="text-sm text-slate-400 mt-1">{{ exp.description }}</p>
        <div class="mt-2 p-2 bg-slate-900/50 rounded border border-slate-700">
          <span class="text-xs text-slate-500">研究问题：</span>
          <span class="text-sm text-slate-300">{{ exp.problem }}</span>
        </div>
      </div>

      <div v-if="completedGroups.length === 0" class="bg-slate-800 rounded-lg p-8 border border-slate-700 text-center">
        <div class="text-slate-500 mb-2">暂无运行结果</div>
        <div class="text-sm text-slate-600">请在「对照组管理」中点击「批量运行」按钮</div>
      </div>

      <template v-else>
        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">收敛过程对比</h3>
          <div ref="convCompareRef" class="w-full rounded" style="height:280px;background:#0f172a;"></div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
            <h3 class="text-sm font-bold text-slate-400 mb-3">估算值对比</h3>
            <div ref="estimateRef" class="w-full rounded" style="height:220px;background:#0f172a;"></div>
          </div>
          <div v-if="hasErrors" class="bg-slate-800 rounded-lg p-4 border border-slate-700">
            <h3 class="text-sm font-bold text-slate-400 mb-3">误差对比</h3>
            <div ref="errorRef" class="w-full rounded" style="height:220px;background:#0f172a;"></div>
          </div>
        </div>

        <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">结果对比表</h3>
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead>
                <tr class="border-b border-slate-700">
                  <th class="text-left py-2 px-3 text-slate-500 font-medium">对照组</th>
                  <th class="text-left py-2 px-3 text-slate-500 font-medium">场景</th>
                  <th class="text-right py-2 px-3 text-slate-500 font-medium">迭代次数</th>
                  <th class="text-right py-2 px-3 text-slate-500 font-medium">估算值</th>
                  <th class="text-right py-2 px-3 text-slate-500 font-medium">真实值</th>
                  <th class="text-right py-2 px-3 text-slate-500 font-medium">误差</th>
                  <th class="text-right py-2 px-3 text-slate-500 font-medium">排名</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(g, idx) in rankedGroups" :key="g.id" class="border-b border-slate-700/50 hover:bg-slate-700/20">
                  <td class="py-2 px-3">
                    <div class="flex items-center gap-2">
                      <div class="w-3 h-3 rounded-full" :style="{ backgroundColor: g.color }"></div>
                      <span class="font-medium">{{ g.name }}</span>
                    </div>
                  </td>
                  <td class="py-2 px-3 text-slate-400">{{ getScenarioName(g.scenarioId) }}</td>
                  <td class="py-2 px-3 text-right font-mono">{{ g.iterations }}</td>
                  <td class="py-2 px-3 text-right font-mono text-cyan-400">{{ g.result?.estimate.toFixed(6) }}</td>
                  <td class="py-2 px-3 text-right font-mono text-green-400">{{ g.result?.trueValue?.toFixed(6) || '-' }}</td>
                  <td class="py-2 px-3 text-right font-mono" :class="getErrorClass(g.result?.error)">{{ g.result?.error?.toFixed(6) || '-' }}</td>
                  <td class="py-2 px-3 text-right">
                    <span v-if="idx === 0" class="inline-flex items-center justify-center w-6 h-6 bg-yellow-500 text-slate-900 font-bold rounded-full text-xs">1</span>
                    <span v-else-if="idx === 1" class="inline-flex items-center justify-center w-6 h-6 bg-slate-400 text-slate-900 font-bold rounded-full text-xs">2</span>
                    <span v-else-if="idx === 2" class="inline-flex items-center justify-center w-6 h-6 bg-amber-700 text-white font-bold rounded-full text-xs">3</span>
                    <span v-else class="text-slate-500">{{ idx + 1 }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div v-if="exp.anovaResult" class="bg-slate-800 rounded-lg p-4 border border-slate-700">
          <h3 class="text-sm font-bold text-slate-400 mb-3">单因素方差分析 (ANOVA)</h3>
          <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            <div class="bg-slate-900 rounded p-3 text-center">
              <div class="text-xs text-slate-500 mb-1">F 统计量</div>
              <div class="text-cyan-400 font-bold font-mono">{{ exp.anovaResult.fStatistic }}</div>
            </div>
            <div class="bg-slate-900 rounded p-3 text-center">
              <div class="text-xs text-slate-500 mb-1">p 值</div>
              <div class="font-bold font-mono" :class="exp.anovaResult.significant ? 'text-red-400' : 'text-green-400'">{{ exp.anovaResult.pValue }}</div>
            </div>
            <div class="bg-slate-900 rounded p-3 text-center">
              <div class="text-xs text-slate-500 mb-1">组间自由度</div>
              <div class="text-slate-300 font-mono">{{ exp.anovaResult.dfBetween }}</div>
            </div>
            <div class="bg-slate-900 rounded p-3 text-center">
              <div class="text-xs text-slate-500 mb-1">组内自由度</div>
              <div class="text-slate-300 font-mono">{{ exp.anovaResult.dfWithin }}</div>
            </div>
          </div>
          <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            <div class="bg-slate-900 rounded p-3 text-center">
              <div class="text-xs text-slate-500 mb-1">组间均方 MSB</div>
              <div class="text-purple-400 font-mono text-sm">{{ exp.anovaResult.msBetween }}</div>
            </div>
            <div class="bg-slate-900 rounded p-3 text-center">
              <div class="text-xs text-slate-500 mb-1">组内均方 MSW</div>
              <div class="text-purple-400 font-mono text-sm">{{ exp.anovaResult.msWithin }}</div>
            </div>
            <div class="bg-slate-900 rounded p-3 text-center">
              <div class="text-xs text-slate-500 mb-1">组间平方和 SSB</div>
              <div class="text-slate-300 font-mono text-sm">{{ exp.anovaResult.ssBetween }}</div>
            </div>
            <div class="bg-slate-900 rounded p-3 text-center">
              <div class="text-xs text-slate-500 mb-1">组内平方和 SSW</div>
              <div class="text-slate-300 font-mono text-sm">{{ exp.anovaResult.ssWithin }}</div>
            </div>
          </div>
          <div class="p-3 rounded" :class="exp.anovaResult.significant ? 'bg-red-900/20 border border-red-800' : 'bg-green-900/20 border border-green-800'">
            <div class="flex items-center gap-2">
              <div class="text-lg">{{ exp.anovaResult.significant ? '🔴' : '🟢' }}</div>
              <div>
                <div class="text-sm font-bold" :class="exp.anovaResult.significant ? 'text-red-400' : 'text-green-400'">
                  {{ exp.anovaResult.significant ? '组间差异具有统计显著性 (p < 0.05)' : '组间差异无统计显著性 (p ≥ 0.05)' }}
                </div>
                <div class="text-xs text-slate-400 mt-0.5">
                  {{ exp.anovaResult.significant
                    ? '至少有一组的均值与其他组存在显著差异，说明实验因素对结果有显著影响。'
                    : '各组均值之间没有显著差异，说明当前实验因素对结果的影响不明显。' }}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div v-else-if="completedGroups.length >= 3 && store.isRunningBatch === false" class="bg-slate-800 rounded-lg p-4 border border-slate-700 text-center">
          <div class="text-slate-500 text-sm">ANOVA 分析将在批量运行完成后自动执行（需至少3组数据）</div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import * as echarts from 'echarts'
import { useMCStore, SCENARIOS, ExperimentGroup } from '../store/mc'

const props = defineProps<{
  experimentId: string | null
}>()

const store = useMCStore()
const convCompareRef = ref<HTMLDivElement | null>(null)
const estimateRef = ref<HTMLDivElement | null>(null)
const errorRef = ref<HTMLDivElement | null>(null)
let convChart: echarts.ECharts | null = null
let estChart: echarts.ECharts | null = null
let errChart: echarts.ECharts | null = null

const exp = computed(() => {
  if (!props.experimentId) return null
  return store.experiments.find(e => e.id === props.experimentId) || null
})

const completedGroups = computed(() => {
  if (!exp.value) return []
  return exp.value.groups.filter(g => g.result)
})

const hasErrors = computed(() => {
  return completedGroups.value.some(g => g.result?.error !== undefined)
})

const rankedGroups = computed(() => {
  const groups = [...completedGroups.value]
  groups.sort((a, b) => {
    const aErr = a.result?.error
    const bErr = b.result?.error
    if (aErr !== undefined && bErr !== undefined) {
      return aErr - bErr
    }
    if (aErr !== undefined) return -1
    if (bErr !== undefined) return 1
    return 0
  })
  return groups
})

function getScenarioName(id: string): string {
  return SCENARIOS.find(s => s.id === id)?.name || id
}

function getErrorClass(error: number | undefined): string {
  if (error === undefined) return 'text-slate-500'
  if (error < 0.01) return 'text-green-400'
  if (error < 0.05) return 'text-yellow-400'
  return 'text-red-400'
}

function initCharts() {
  if (convCompareRef.value) convChart = echarts.init(convCompareRef.value, 'dark')
  if (estimateRef.value) estChart = echarts.init(estimateRef.value, 'dark')
  if (errorRef.value) errChart = echarts.init(errorRef.value, 'dark')
}

function updateCharts() {
  if (!exp.value || completedGroups.value.length === 0) return

  if (convChart) {
    const series = completedGroups.value.map(g => ({
      name: g.name,
      type: 'line',
      data: g.result!.convergence.slice(0, 200).map((v, i): [number, number] => [i, Math.round(v * 100000) / 100000]),
      smooth: true,
      lineStyle: { color: g.color, width: 2 },
      itemStyle: { color: g.color },
      symbol: 'none',
      areaStyle: { color: g.color, opacity: 0.05 }
    }))

    const legendData = completedGroups.value.map(g => g.name)

    convChart.setOption({
      backgroundColor: '#0f172a',
      legend: { data: legendData, textStyle: { color: '#94a3b8', fontSize: 10 }, top: 5 },
      grid: { top: 35, bottom: 35, left: 65, right: 20 },
      xAxis: { type: 'value', name: '迭代步数', nameTextStyle: { color: '#64748b', fontSize: 10 }, axisLabel: { color: '#94a3b8', fontSize: 10 } },
      yAxis: { type: 'value', name: '估算值', nameTextStyle: { color: '#64748b', fontSize: 10 }, axisLabel: { color: '#94a3b8', fontSize: 10 } },
      series,
      tooltip: { trigger: 'axis', backgroundColor: '#1e293b', borderColor: '#475569' }
    })
  }

  if (estChart) {
    const names = completedGroups.value.map(g => g.name)
    const colors = completedGroups.value.map(g => g.color)
    const estimates = completedGroups.value.map(g => Math.round(g.result!.estimate * 1000000) / 1000000)

    estChart.setOption({
      backgroundColor: '#0f172a',
      grid: { top: 20, bottom: 40, left: 55, right: 15 },
      xAxis: { type: 'category', data: names, axisLabel: { color: '#94a3b8', fontSize: 9, rotate: 15 } },
      yAxis: { type: 'value', axisLabel: { color: '#94a3b8', fontSize: 10 } },
      series: [{
        type: 'bar',
        data: estimates.map((v, i) => ({ value: v, itemStyle: { color: colors[i] } })),
        barWidth: '50%',
        label: { show: true, position: 'top', formatter: '{c}', color: '#e2e8f0', fontSize: 10 }
      }],
      tooltip: { trigger: 'axis', backgroundColor: '#1e293b', borderColor: '#475569' }
    })
  }

  if (errChart && hasErrors.value) {
    const groupsWithError = completedGroups.value.filter(g => g.result?.error !== undefined)
    const names = groupsWithError.map(g => g.name)
    const colors = groupsWithError.map(g => g.color)
    const errors = groupsWithError.map(g => Math.round(g.result!.error! * 1000000) / 1000000)

    errChart.setOption({
      backgroundColor: '#0f172a',
      grid: { top: 20, bottom: 40, left: 55, right: 15 },
      xAxis: { type: 'category', data: names, axisLabel: { color: '#94a3b8', fontSize: 9, rotate: 15 } },
      yAxis: { type: 'value', name: '误差', nameTextStyle: { color: '#64748b', fontSize: 10 }, axisLabel: { color: '#94a3b8', fontSize: 10 } },
      series: [{
        type: 'bar',
        data: errors.map((v, i) => ({ value: v, itemStyle: { color: colors[i] } })),
        barWidth: '50%',
        label: { show: true, position: 'top', formatter: '{c}', color: '#e2e8f0', fontSize: 10 }
      }],
      tooltip: { trigger: 'axis', backgroundColor: '#1e293b', borderColor: '#475569' }
    })
  }
}

let lastGroupCount = 0

function tryInitAndUpdate() {
  if (!exp.value || completedGroups.value.length === 0) return
  nextTick(() => {
    if (!convChart || !estChart) {
      initCharts()
    }
    nextTick(() => updateCharts())
  })
}

watch(() => exp.value, () => {
  lastGroupCount = 0
  tryInitAndUpdate()
}, { deep: true })

watch(() => completedGroups.value.length, (newCount) => {
  if (newCount > 0 && lastGroupCount === 0) {
    convChart = null
    estChart = null
    errChart = null
    tryInitAndUpdate()
  } else if (newCount > 0) {
    tryInitAndUpdate()
  }
  lastGroupCount = newCount
})

watch(() => props.experimentId, () => {
  convChart = null
  estChart = null
  errChart = null
  lastGroupCount = 0
  nextTick(() => tryInitAndUpdate())
})

onMounted(() => {
  lastGroupCount = completedGroups.value.length
  tryInitAndUpdate()
  window.addEventListener('resize', () => {
    convChart?.resize()
    estChart?.resize()
    errChart?.resize()
  })
})
</script>
