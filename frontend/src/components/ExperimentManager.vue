<template>
  <div class="bg-slate-800 rounded-lg p-4 border border-slate-700">
    <div class="flex items-center justify-between mb-4">
      <h3 class="text-sm font-bold text-slate-400">实验管理</h3>
      <button @click="showCreateModal = true" class="px-3 py-1 bg-cyan-600 hover:bg-cyan-500 rounded text-xs font-bold">
        + 新建实验
      </button>
    </div>

    <div v-if="store.experiments.length === 0" class="text-center py-8 text-slate-500 text-sm">
      暂无实验，点击上方按钮创建第一个实验
    </div>

    <div v-else class="space-y-2 max-h-96 overflow-y-auto">
      <div v-for="exp in store.experiments" :key="exp.id"
        @click="selectExperiment(exp)"
        :class="['cursor-pointer p-3 rounded border text-sm transition-all',
          store.currentExperiment?.id === exp.id ? 'border-cyan-500 bg-cyan-900/30' : 'border-slate-700 hover:border-slate-500'
        ]">
        <div class="flex items-start justify-between">
          <div class="flex-1">
            <div class="font-bold text-cyan-400">{{ exp.name }}</div>
            <div class="text-xs text-slate-500 mt-1">{{ exp.description }}</div>
            <div class="text-xs text-slate-600 mt-1 flex items-center gap-3">
              <span>{{ exp.groups.length }} 组对照</span>
              <span>{{ formatDate(exp.createdAt) }}</span>
            </div>
          </div>
          <div class="flex items-center gap-1 ml-2">
            <button @click.stop="editExperiment(exp)" class="p-1 text-slate-500 hover:text-cyan-400 transition-colors">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
            <button @click.stop="confirmDelete(exp)" class="p-1 text-slate-500 hover:text-red-400 transition-colors">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>

    <div v-if="showCreateModal || showEditModal" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50" @click.self="closeModal">
      <div class="bg-slate-800 border border-slate-700 rounded-lg p-6 w-full max-w-md mx-4">
        <h3 class="text-lg font-bold text-cyan-400 mb-4">{{ showCreateModal ? '新建实验' : '编辑实验' }}</h3>
        <div class="space-y-4">
          <div>
            <label class="text-xs text-slate-500 block mb-1">实验名称</label>
            <input v-model="form.name" type="text" class="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-sm focus:outline-none focus:border-cyan-500" placeholder="例如：π值估算精度对比" />
          </div>
          <div>
            <label class="text-xs text-slate-500 block mb-1">研究问题</label>
            <textarea v-model="form.problem" rows="2" class="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-sm focus:outline-none focus:border-cyan-500 resize-none" placeholder="例如：迭代次数如何影响估算精度？"></textarea>
          </div>
          <div>
            <label class="text-xs text-slate-500 block mb-1">实验描述</label>
            <textarea v-model="form.description" rows="2" class="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-sm focus:outline-none focus:border-cyan-500 resize-none" placeholder="简要描述实验目的和方案..."></textarea>
          </div>
        </div>
        <div class="flex justify-end gap-2 mt-6">
          <button @click="closeModal" class="px-4 py-2 border border-slate-600 rounded text-sm hover:bg-slate-700 transition-colors">取消</button>
          <button @click="saveExperiment" class="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 rounded text-sm font-bold">保存</button>
        </div>
      </div>
    </div>

    <div v-if="showDeleteConfirm" class="fixed inset-0 bg-black/60 flex items-center justify-center z-50" @click.self="showDeleteConfirm = false">
      <div class="bg-slate-800 border border-slate-700 rounded-lg p-6 w-full max-w-sm mx-4">
        <h3 class="text-lg font-bold text-red-400 mb-2">确认删除</h3>
        <p class="text-sm text-slate-400 mb-4">确定要删除实验「{{ deleteTarget?.name }}」吗？此操作不可撤销。</p>
        <div class="flex justify-end gap-2">
          <button @click="showDeleteConfirm = false" class="px-4 py-2 border border-slate-600 rounded text-sm hover:bg-slate-700 transition-colors">取消</button>
          <button @click="doDelete" class="px-4 py-2 bg-red-600 hover:bg-red-500 rounded text-sm font-bold">删除</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useMCStore, Experiment } from '../store/mc'

const store = useMCStore()
const showCreateModal = ref(false)
const showEditModal = ref(false)
const showDeleteConfirm = ref(false)
const deleteTarget = ref<Experiment | null>(null)
const editingId = ref<string | null>(null)

const form = reactive({
  name: '',
  description: '',
  problem: ''
})

function resetForm() {
  form.name = ''
  form.description = ''
  form.problem = ''
  editingId.value = null
}

function closeModal() {
  showCreateModal.value = false
  showEditModal.value = false
  resetForm()
}

function selectExperiment(exp: Experiment) {
  store.setCurrentExperiment(store.currentExperiment?.id === exp.id ? null : exp)
}

function editExperiment(exp: Experiment) {
  editingId.value = exp.id
  form.name = exp.name
  form.description = exp.description
  form.problem = exp.problem
  showEditModal.value = true
}

function saveExperiment() {
  if (!form.name.trim()) return
  if (showCreateModal.value) {
    store.createExperiment(form.name.trim(), form.description.trim(), form.problem.trim())
  } else if (editingId.value) {
    store.updateExperiment(editingId.value, {
      name: form.name.trim(),
      description: form.description.trim(),
      problem: form.problem.trim()
    })
  }
  closeModal()
}

function confirmDelete(exp: Experiment) {
  deleteTarget.value = exp
  showDeleteConfirm.value = true
}

function doDelete() {
  if (deleteTarget.value) {
    store.deleteExperiment(deleteTarget.value.id)
    showDeleteConfirm.value = false
    deleteTarget.value = null
  }
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('zh-CN')
}
</script>
