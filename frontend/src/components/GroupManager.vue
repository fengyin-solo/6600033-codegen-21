<template>
  <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
    <div class="flex items-center justify-between mb-4">
      <h3 class="text-sm font-bold text-slate-400">对照组管理</h3>
      <button @click="showAddModal = true" :disabled="!exp" class="px-3 py-1 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed rounded text-xs font-bold">
        + 添加对照组
      </button>
    </div>

    <div v-if="!exp" class="text-center py-6 text-slate-500 text-sm">
      请先在左侧选择一个实验
    </div>

    <div v-else-if="exp.groups.length === 0" class="text-center py-6 text-slate-500 text-sm">
      暂无对照组，点击上方按钮添加
    </div>

    <div v-else class="space-y-2">
      <div v-for="group in exp.groups" :key="group.id" class="p-3 rounded border border-slate-700 bg-slate-900/50">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <div class="w-3 h-3 rounded-full" :style="{ backgroundColor: group.color }"></div>
            <div>
              <div class="font-bold text-sm">{{ group.name }}</div>
              <div class="text-xs text-slate-500">
                {{ getScenarioName(group.scenarioId) }} · {{ group.iterations }} 次迭代
              </div>
            </div>
          </div>
          <div class="flex items-center gap-1">
            <div v-if="group.result" class="text-xs text-green-400 mr-2">
              ✓ 已运行
            </div>
            <button @click="editGroup(group)" class="p-1 text-slate-500 hover:text-cyan-400 transition-colors">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
            <button @click="confirmDelete(group)" class="p-1 text-slate-500 hover:text-red-400 transition-colors">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        </div>

        <div v-if="Object.keys(group.params).length > 0" class="mt-2 pt-2 border-t border-slate-700">
          <div class="text-xs text-slate-500 mb-1">参数配置：</div>
          <div class="flex flex-wrap gap-2">
            <span v-for="(v, k) in group.params" :key="k" class="text-xs bg-slate-800 px-2 py-0.5 rounded">
              {{ k }}: {{ v }}
            </span>
          </div>
        </div>

        <div v-if="group.result" class="mt-2 pt-2 border-t border-slate-700">
          <div class="text-xs text-slate-500 mb-1">模拟结果：</div>
          <div class="grid grid-cols-3 gap-2 text-xs">
            <div><span class="text-slate-500">估算值:</span> <span class="text-cyan-400 font-mono">{{ group.result.estimate.toFixed(6) }}</span></div>
            <div v-if="group.result.trueValue !== undefined"><span class="text-slate-500">真实值:</span> <span class="text-green-400 font-mono">{{ group.result.trueValue.toFixed(6) }}</span></div>
            <div v-if="group.result.error !== undefined"><span class="text-slate-500">误差:</span> <span class="text-orange-400 font-mono">{{ group.result.error.toFixed(6) }}</span></div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="exp && exp.groups.length > 0" class="mt-4 pt-4 border-t border-slate-700">
      <button @click="runBatch" :disabled="store.isRunningBatch" class="w-full py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 rounded text-sm font-bold">
        {{ store.isRunningBatch ? '批量运行中...' : '▶ 批量运行所有对照组' }}
      </button>
    </div>

    <div v-if="showAddModal || showEditModal" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50" @click.self="closeModal">
      <div class="bg-slate-800 border border-slate-700 rounded-lg p-6 w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        <h3 class="text-lg font-bold text-purple-400 mb-4">{{ showAddModal ? '添加对照组' : '编辑对照组' }}</h3>
        <div class="space-y-4">
          <div>
            <label class="text-xs text-slate-500 block mb-1">对照组名称</label>
            <input v-model="form.name" type="text" class="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-sm focus:outline-none focus:border-purple-500" placeholder="例如：高风险参数组" />
          </div>
          <div>
            <label class="text-xs text-slate-500 block mb-1">模拟场景</label>
            <select v-model="form.scenarioId" class="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-sm focus:outline-none focus:border-purple-500">
              <option v-for="s in SCENARIOS" :key="s.id" :value="s.id">{{ s.name }} - {{ s.description }}</option>
            </select>
          </div>
          <div>
            <label class="text-xs text-slate-500 block mb-1">迭代次数: {{ form.iterations }}</label>
            <input type="range" min="100" max="5000" step="100" v-model.number="form.iterations" class="w-full mt-1 accent-purple-500" />
          </div>
          <div>
            <label class="text-xs text-slate-500 block mb-2">参数配置（覆盖场景默认值）</label>
            <div v-for="param in currentScenarioParams" class="mb-2">
              <div class="flex items-center gap-2">
                <label class="text-xs text-slate-400 w-24">{{ param.key }}</label>
                <input type="number" step="any" v-model.number="form.params[param.key]" class="flex-1 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs focus:outline-none focus:border-purple-500" :placeholder="String(param.default)" />
              </div>
            </div>
          </div>
        </div>
        <div class="flex justify-end gap-2 mt-6">
          <button @click="closeModal" class="px-4 py-2 border border-slate-600 rounded text-sm hover:bg-slate-700 transition-colors">取消</button>
          <button @click="saveGroup" class="px-4 py-2 bg-purple-600 hover:bg-purple-500 rounded text-sm font-bold">保存</button>
        </div>
      </div>
    </div>

    <div v-if="showDeleteConfirm" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50" @click.self="showDeleteConfirm = false">
      <div class="bg-slate-800 border border-slate-700 rounded-lg p-6 w-full max-w-sm mx-4">
        <h3 class="text-lg font-bold text-red-400 mb-2">确认删除</h3>
        <p class="text-sm text-slate-400 mb-4">确定要删除对照组「{{ deleteTarget?.name }}」吗？</p>
        <div class="flex justify-end gap-2">
          <button @click="showDeleteConfirm = false" class="px-4 py-2 border border-slate-600 rounded text-sm hover:bg-slate-700 transition-colors">取消</button>
          <button @click="doDelete" class="px-4 py-2 bg-red-600 hover:bg-red-500 rounded text-sm font-bold">删除</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue'
import { useMCStore, SCENARIOS, ExperimentGroup } from '../store/mc'

const props = defineProps<{
  experimentId: string | null
}>()

const store = useMCStore()
const showAddModal = ref(false)
const showEditModal = ref(false)
const showDeleteConfirm = ref(false)
const deleteTarget = ref<ExperimentGroup | null>(null)
const editingId = ref<string | null>(null)

const form = reactive({
  name: '',
  scenarioId: 'pi',
  iterations: 1000,
  params: {} as Record<string, number>
})

const exp = computed(() => {
  if (!props.experimentId) return null
  return store.experiments.find(e => e.id === props.experimentId) || null
})

const currentScenarioParams = computed(() => {
  const scenario = SCENARIOS.find(s => s.id === form.scenarioId)
  if (!scenario) return []
  return Object.entries(scenario.params).map(([key, value]) => ({
    key,
    default: value
  }))
})

watch(() => form.scenarioId, (scenarioId) => {
  const scenario = SCENARIOS.find(s => s.id === scenarioId)
  if (scenario) {
    form.params = { ...scenario.params }
  }
})

function resetForm() {
  form.name = ''
  form.scenarioId = 'pi'
  form.iterations = 1000
  form.params = {}
  editingId.value = null
}

function closeModal() {
  showAddModal.value = false
  showEditModal.value = false
  resetForm()
}

function getScenarioName(id: string): string {
  return SCENARIOS.find(s => s.id === id)?.name || id
}

function editGroup(group: ExperimentGroup) {
  editingId.value = group.id
  form.name = group.name
  form.scenarioId = group.scenarioId
  form.iterations = group.iterations
  form.params = { ...group.params }
  showEditModal.value = true
}

function saveGroup() {
  if (!form.name.trim() || !props.experimentId) return
  const cleanedParams: Record<string, number> = {}
  Object.entries(form.params).forEach(([k, v]) => {
    if (v !== undefined && !isNaN(v)) {
      cleanedParams[k] = v
    }
  })
  if (showAddModal.value) {
    store.addGroup(props.experimentId, form.name.trim(), form.scenarioId, cleanedParams, form.iterations)
  } else if (editingId.value) {
    store.updateGroup(props.experimentId, editingId.value, {
      name: form.name.trim(),
      scenarioId: form.scenarioId,
      iterations: form.iterations,
      params: cleanedParams
    })
  }
  closeModal()
}

function confirmDelete(group: ExperimentGroup) {
  deleteTarget.value = group
  showDeleteConfirm.value = true
}

function doDelete() {
  if (deleteTarget.value && props.experimentId) {
    store.deleteGroup(props.experimentId, deleteTarget.value.id)
    showDeleteConfirm.value = false
    deleteTarget.value = null
  }
}

async function runBatch() {
  if (!props.experimentId) return
  await store.runBatchSimulation(props.experimentId)
}
</script>
