<template>
  <el-card v-loading="loading">
    <template #header>
      <div class="card-header">
        <span>{{ pdf?.original_name }}</span>
        <el-button @click="$router.back()">返回</el-button>
      </div>
    </template>

    <div v-if="pdf" class="pdf-detail">
      <el-descriptions :column="2" border>
        <el-descriptions-item label="文件名">{{ pdf.original_name }}</el-descriptions-item>
        <el-descriptions-item label="分类">{{ pdf.category_name || '未分类' }}</el-descriptions-item>
        <el-descriptions-item label="大小">{{ formatSize(pdf.file_size) }}</el-descriptions-item>
        <el-descriptions-item label="上传时间">{{ formatDate(pdf.created_at) }}</el-descriptions-item>
        <el-descriptions-item label="别名" :span="2">
          <el-tag v-for="alias in pdf.aliases" :key="alias" style="margin-right: 5px">{{ alias }}</el-tag>
          <span v-if="!pdf.aliases?.length">无</span>
        </el-descriptions-item>
      </el-descriptions>

      <div class="pdf-viewer">
        <iframe :src="`/uploads${pdf.file_path}`" width="100%" height="600px" />
      </div>
    </div>
  </el-card>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import api from '../utils/api'

const route = useRoute()
const loading = ref(false)
const pdf = ref(null)

const loadPDF = async () => {
  loading.value = true
  const res = await api.get(`/pdf/${route.params.id}`)
  pdf.value = res.data.pdf
  loading.value = false
}

const formatSize = (bytes) => {
  if (!bytes) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

const formatDate = (date) => new Date(date).toLocaleString('zh-CN')

onMounted(() => loadPDF())
</script>

<style scoped>
.card-header { display: flex; justify-content: space-between; align-items: center; }
.pdf-detail { margin-top: 20px; }
.pdf-viewer { margin-top: 20px; border: 1px solid #dcdfe6; border-radius: 4px; overflow: hidden; }
</style>
