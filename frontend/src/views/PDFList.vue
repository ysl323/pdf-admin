<template>
  <div class="pdf-list-page">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>PDF文档列表</span>
          <el-button type="primary" @click="showUploadDialog = true">
            <el-icon><Upload /></el-icon>
            上传PDF
          </el-button>
        </div>
      </template>

      <!-- 搜索栏 -->
      <el-form :inline="true" class="search-form">
        <el-form-item label="关键词">
          <el-input v-model="searchForm.keyword" placeholder="搜索文件名/别名" clearable @keyup.enter="loadPDFs" />
        </el-form-item>
        <el-form-item label="分类">
          <el-select v-model="searchForm.categoryId" placeholder="全部分类" clearable>
            <el-option
              v-for="cat in categories"
              :key="cat.id"
              :label="cat.name"
              :value="cat.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadPDFs">搜索</el-button>
        </el-form-item>
      </el-form>

      <!-- 表格 -->
      <el-table :data="pdfs" v-loading="loading" stripe>
        <el-table-column prop="original_name" label="文件名" min-width="200" />
        <el-table-column label="别名" min-width="150">
          <template #default="{ row }">
            <el-tag v-for="alias in row.aliases" :key="alias" size="small" style="margin-right: 5px">
              {{ alias }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="category_name" label="分类" width="120" />
        <el-table-column label="大小" width="100">
          <template #default="{ row }">
            {{ formatSize(row.file_size) }}
          </template>
        </el-table-column>
        <el-table-column prop="created_at" label="上传时间" width="180">
          <template #default="{ row }">
            {{ formatDate(row.created_at) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button size="small" @click="previewPDF(row)">查看</el-button>
            <el-button size="small" @click="editPDF(row)">编辑</el-button>
            <el-button size="small" type="danger" @click="deletePDF(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页 -->
      <el-pagination
        v-model:current-page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :total="pagination.total"
        :page-sizes="[10, 20, 50]"
        layout="total, sizes, prev, pager, next"
        @current-change="loadPDFs"
        @size-change="loadPDFs"
        style="margin-top: 20px; justify-content: flex-end;"
      />
    </el-card>

    <!-- 上传对话框 -->
    <el-dialog v-model="showUploadDialog" title="上传PDF" width="500px">
      <el-form :model="uploadForm" label-width="80px">
        <el-form-item label="文件">
          <el-upload
            ref="uploadRef"
            :auto-upload="false"
            :limit="1"
            accept=".pdf"
            :on-change="handleFileChange"
          >
            <el-button type="primary">选择PDF文件</el-button>
          </el-upload>
        </el-form-item>
        <el-form-item label="分类">
          <el-select v-model="uploadForm.categoryId" placeholder="选择分类" clearable>
            <el-option v-for="cat in categories" :key="cat.id" :label="cat.name" :value="cat.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="别名">
          <el-tag
            v-for="alias in uploadForm.aliases"
            :key="alias"
            closable
            @close="removeAlias(alias)"
            style="margin-right: 5px"
          >
            {{ alias }}
          </el-tag>
          <el-input
            v-model="newAlias"
            placeholder="输入别名后回车"
            @keyup.enter="addAlias"
            style="width: 150px; margin-left: 10px"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showUploadDialog = false">取消</el-button>
        <el-button type="primary" :loading="uploading" @click="uploadPDF">上传</el-button>
      </template>
    </el-dialog>

    <!-- 编辑对话框 -->
    <el-dialog v-model="showEditDialog" title="编辑PDF" width="500px">
      <el-form :model="editForm" label-width="80px">
        <el-form-item label="文件名">
          <el-input v-model="editForm.originalName" />
        </el-form-item>
        <el-form-item label="分类">
          <el-select v-model="editForm.categoryId" placeholder="选择分类" clearable>
            <el-option v-for="cat in categories" :key="cat.id" :label="cat.name" :value="cat.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="别名">
          <el-tag
            v-for="alias in editForm.aliases"
            :key="alias"
            closable
            @close="editForm.aliases = editForm.aliases.filter(a => a !== alias)"
            style="margin-right: 5px"
          />
          <el-input
            v-model="newEditAlias"
            placeholder="输入别名后回车"
            @keyup.enter="editForm.aliases.push(newEditAlias); newEditAlias = ''"
            style="width: 150px; margin-left: 10px"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showEditDialog = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="savePDF">保存</el-button>
      </template>
    </el-dialog>

    <!-- PDF预览对话框 -->
    <el-dialog v-model="showPreviewDialog" title="PDF预览" width="80%" top="5vh">
      <iframe :src="previewUrl" style="width: 100%; height: 70vh; border: none" />
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../utils/api'

const loading = ref(false)
const pdfs = ref([])
const categories = ref([])

const searchForm = reactive({
  keyword: '',
  categoryId: ''
})

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
})

// 上传
const showUploadDialog = ref(false)
const uploadRef = ref()
const uploading = ref(false)
const uploadForm = reactive({
  file: null,
  categoryId: '',
  aliases: []
})
const newAlias = ref('')

// 编辑
const showEditDialog = ref(false)
const saving = ref(false)
const editForm = reactive({
  id: null,
  originalName: '',
  categoryId: '',
  aliases: []
})
const newEditAlias = ref('')

// 预览
const showPreviewDialog = ref(false)
const previewUrl = ref('')

const loadCategories = async () => {
  const res = await api.get('/category/list')
  categories.value = res.data.categories || []
}

const loadPDFs = async () => {
  loading.value = true
  try {
    const res = await api.get('/pdf/list', {
      params: {
        keyword: searchForm.keyword,
        categoryId: searchForm.categoryId,
        page: pagination.page,
        pageSize: pagination.pageSize
      }
    })
    pdfs.value = res.data.pdfs
    pagination.total = res.data.pagination.total
  } finally {
    loading.value = false
  }
}

const handleFileChange = (file) => {
  uploadForm.file = file.raw
}

const addAlias = () => {
  if (newAlias.value.trim()) {
    uploadForm.aliases.push(newAlias.value.trim())
    newAlias.value = ''
  }
}

const removeAlias = (alias) => {
  uploadForm.aliases = uploadForm.aliases.filter(a => a !== alias)
}

const uploadPDF = async () => {
  if (!uploadForm.file) {
    ElMessage.warning('请选择PDF文件')
    return
  }

  uploading.value = true
  const formData = new FormData()
  formData.append('file', uploadForm.file)
  if (uploadForm.categoryId) {
    formData.append('categoryId', uploadForm.categoryId)
  }
  formData.append('aliases', JSON.stringify(uploadForm.aliases))

  try {
    await api.post('/pdf/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
    ElMessage.success('上传成功')
    showUploadDialog.value = false
    uploadForm.file = null
    uploadForm.categoryId = ''
    uploadForm.aliases = []
    uploadRef.value?.clearFiles()
    loadPDFs()
  } finally {
    uploading.value = false
  }
}

const editPDF = (pdf) => {
  editForm.id = pdf.id
  editForm.originalName = pdf.original_name
  editForm.categoryId = pdf.category_id || ''
  editForm.aliases = pdf.aliases || []
  showEditDialog.value = true
}

const savePDF = async () => {
  saving.value = true
  try {
    await api.put(`/pdf/${editForm.id}`, {
      originalName: editForm.originalName,
      categoryId: editForm.categoryId || null,
      aliases: editForm.aliases
    })
    ElMessage.success('保存成功')
    showEditDialog.value = false
    loadPDFs()
  } finally {
    saving.value = false
  }
}

const deletePDF = async (pdf) => {
  await ElMessageBox.confirm('确定删除此PDF吗？', '确认', { type: 'warning' })
  await api.delete(`/pdf/${pdf.id}`)
  ElMessage.success('删除成功')
  loadPDFs()
}

const previewPDF = (pdf) => {
  previewUrl.value = `/uploads${pdf.file_path}`
  showPreviewDialog.value = true
}

const formatSize = (bytes) => {
  if (!bytes) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

const formatDate = (date) => {
  return new Date(date).toLocaleString('zh-CN')
}

onMounted(() => {
  loadCategories()
  loadPDFs()
})
</script>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.search-form {
  margin-bottom: 20px;
}
</style>
