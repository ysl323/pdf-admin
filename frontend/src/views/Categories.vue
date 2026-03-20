<template>
  <el-card>
    <template #header>
      <div class="card-header">
        <span>分类管理</span>
        <el-button type="primary" @click="showCreateDialog = true">
          <el-icon><Plus /></el-icon>新建分类
        </el-button>
      </div>
    </template>

    <el-table :data="categories" v-loading="loading" stripe>
      <el-table-column prop="id" label="ID" width="80" />
      <el-table-column prop="name" label="分类名称" min-width="150" />
      <el-table-column prop="parent_name" label="父分类" width="150" />
      <el-table-column prop="pdf_count" label="PDF数量" width="100" />
      <el-table-column prop="sort_order" label="排序" width="80" />
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button size="small" @click="editCategory(row)">编辑</el-button>
          <el-button size="small" type="danger" @click="deleteCategory(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <!-- 创建/编辑对话框 -->
    <el-dialog v-model="showCreateDialog" :title="editMode ? '编辑分类' : '新建分类'" width="400px">
      <el-form :model="categoryForm" label-width="80px">
        <el-form-item label="名称">
          <el-input v-model="categoryForm.name" />
        </el-form-item>
        <el-form-item label="父分类">
          <el-select v-model="categoryForm.parentId" placeholder="无" clearable>
            <el-option v-for="cat in categories.filter(c => c.id !== categoryForm.id)" :key="cat.id" :label="cat.name" :value="cat.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="categoryForm.sortOrder" :min="0" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showCreateDialog = false">取消</el-button>
        <el-button type="primary" @click="saveCategory">保存</el-button>
      </template>
    </el-dialog>
  </el-card>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../utils/api'

const loading = ref(false)
const categories = ref([])
const showCreateDialog = ref(false)
const editMode = ref(false)

const categoryForm = reactive({
  id: null,
  name: '',
  parentId: null,
  sortOrder: 0
})

const loadCategories = async () => {
  loading.value = true
  const res = await api.get('/category/list')
  categories.value = res.data.categories || []
  loading.value = false
}

const editCategory = (cat) => {
  editMode.value = true
  categoryForm.id = cat.id
  categoryForm.name = cat.name
  categoryForm.parentId = cat.parent_id
  categoryForm.sortOrder = cat.sort_order
  showCreateDialog.value = true
}

const saveCategory = async () => {
  if (!categoryForm.name) {
    ElMessage.warning('请输入分类名称')
    return
  }

  if (editMode.value) {
    await api.put(`/category/${categoryForm.id}`, categoryForm)
    ElMessage.success('更新成功')
  } else {
    await api.post('/category/create', categoryForm)
    ElMessage.success('创建成功')
  }

  showCreateDialog.value = false
  editMode.value = false
  categoryForm.id = null
  categoryForm.name = ''
  categoryForm.parentId = null
  categoryForm.sortOrder = 0
  loadCategories()
}

const deleteCategory = async (cat) => {
  await ElMessageBox.confirm('确定删除此分类吗？', '确认', { type: 'warning' })
  await api.delete(`/category/${cat.id}`)
  ElMessage.success('删除成功')
  loadCategories()
}

onMounted(() => {
  loadCategories()
})
</script>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
