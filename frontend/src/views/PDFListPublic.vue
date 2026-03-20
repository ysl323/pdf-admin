<template>
  <div class="pdf-list-page">
    <div class="container">
      <div class="page-header">
        <h1>PDF资料</h1>
        <el-input
          v-model="keyword"
          placeholder="搜索文件名或别名..."
          style="width: 300px"
          clearable
          @keyup.enter="loadData"
          @clear="loadData"
        >
          <template #append>
            <el-button @click="loadData">
              <el-icon><Search /></el-icon>
            </el-button>
          </template>
        </el-input>
      </div>
      
      <div class="filter-bar">
        <el-select v-model="categoryId" placeholder="选择分类" clearable @change="loadData">
          <el-option v-for="cat in categories" :key="cat.id" :label="cat.name" :value="cat.id" />
        </el-select>
      </div>
      
      <el-table :data="pdfs" v-loading="loading" stripe @row-click="viewPdf" class="clickable-table">
        <el-table-column prop="original_name" label="文件名" min-width="200">
          <template #default="{ row }">
            <div class="pdf-name clickable">
              <el-icon color="#409eff"><Document /></el-icon>
              <span>{{ row.original_name }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="category_name" label="分类" width="120" />
        <el-table-column label="别名" width="200">
          <template #default="{ row }">
            <el-tag v-for="alias in row.aliases?.slice(0, 2)" :key="alias" size="small" class="alias-tag">{{ alias }}</el-tag>
            <span v-if="row.aliases?.length > 2">+{{ row.aliases.length - 2 }}</span>
          </template>
        </el-table-column>
        <el-table-column label="大小" width="100">
          <template #default="{ row }">{{ formatSize(row.file_size) }}</template>
        </el-table-column>
        <el-table-column label="上传时间" width="120">
          <template #default="{ row }">{{ formatDate(row.created_at) }}</template>
        </el-table-column>
      </el-table>
      
      <el-pagination
        v-model:current-page="page"
        :page-size="pageSize"
        :total="total"
        layout="total, prev, pager, next"
        @current-change="loadData"
        style="margin-top: 20px; justify-content: center;"
      />
    </div>
    
    <!-- PDF详情弹窗 -->
    <el-dialog v-model="showDetail" :title="currentPdf?.original_name" width="80%" top="5vh" @close="closeDetail">
      <div v-if="!authStore.isLoggedIn" class="no-permission">
        <el-icon size="64" color="#e6a23c"><WarningFilled /></el-icon>
        <p>请先登录后查看PDF内容</p>
        <el-button type="primary" @click="$router.push('/login'); showDetail = false;">去登录</el-button>
      </div>
      <div v-else-if="!hasPermission" class="no-permission">
        <el-icon size="64" color="#f56c6c"><WarningFilled /></el-icon>
        <p>您的会员已过期，请联系管理员续费后查看</p>
        <el-button type="primary" @click="showDetail = false">我知道了</el-button>
      </div>
      <div v-else-if="currentPdf" class="pdf-viewer">
        <iframe :src="pdfUrl" width="100%" height="70vh" style="border: none;"></iframe>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Search, Document, WarningFilled } from '@element-plus/icons-vue'
import { useAuthStore } from '../stores/auth'
import api from '../utils/api'

const route = useRoute()
const authStore = useAuthStore()

const keyword = ref('')
const categoryId = ref('')
const categories = ref([])
const pdfs = ref([])
const loading = ref(false)
const page = ref(1)
const pageSize = ref(20)
const total = ref(0)

const showDetail = ref(false)
const currentPdf = ref(null)
const hasPermission = ref(false)
const loadingDetail = ref(false)

const pdfUrl = computed(() => {
  if (!currentPdf.value) return ''
  return '/uploads' + currentPdf.value.file_path
})

const loadData = async () => {
  loading.value = true
  try {
    const [pdfRes, catRes] = await Promise.all([
      api.get('/pdf/list', { params: { keyword: keyword.value, categoryId: categoryId.value, page: page.value, pageSize: pageSize.value } }),
      api.get('/category/list')
    ])
    if (pdfRes.data.success) {
      pdfs.value = pdfRes.data.pdfs
      total.value = pdfRes.data.pagination.total
    }
    if (catRes.data.success) categories.value = catRes.data.categories
  } catch (error) {
    console.error(error)
  } finally {
    loading.value = false
  }
}

const viewPdf = async (pdf) => {
  currentPdf.value = pdf
  showDetail.value = true
  hasPermission.value = false
  
  if (!authStore.isLoggedIn) {
    return
  }
  
  // 检查权限
  loadingDetail.value = true
  try {
    const res = await api.get(`/pdf/${pdf.id}`)
    if (res.data.success) {
      hasPermission.value = true
      currentPdf.value = res.data.pdf
    }
  } catch (error) {
    if (error.response?.status === 403) {
      hasPermission.value = false
    }
  } finally {
    loadingDetail.value = false
  }
}

const closeDetail = () => {
  currentPdf.value = null
  hasPermission.value = false
}

const formatSize = (bytes) => {
  if (!bytes) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

const formatDate = (date) => {
  if (!date) return ''
  return new Date(date).toLocaleDateString('zh-CN')
}

// 监听路由参数，自动打开详情
watch(() => route.query.viewId, async (viewId) => {
  if (viewId) {
    const pdf = pdfs.value.find(p => p.id === parseInt(viewId))
    if (pdf) {
      viewPdf(pdf)
    }
  }
}, { immediate: true })

onMounted(() => {
  if (route.query.keyword) keyword.value = route.query.keyword
  loadData()
})
</script>

<style scoped>
.pdf-list-page {
  padding: 40px 0;
}

.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 20px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.page-header h1 {
  font-size: 24px;
  color: #303133;
}

.filter-bar {
  margin-bottom: 20px;
}

.pdf-name {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pdf-name.clickable {
  cursor: pointer;
  color: #409eff;
}

.pdf-name.clickable:hover {
  text-decoration: underline;
}

.clickable-table :deep(.el-table__row) {
  cursor: pointer;
}

.clickable-table :deep(.el-table__row:hover) {
  background-color: #ecf5ff;
}

.alias-tag {
  margin-right: 4px;
}

.no-permission {
  text-align: center;
  padding: 40px;
}

.no-permission p {
  font-size: 16px;
  color: #909399;
  margin: 20px 0;
}
</style>
