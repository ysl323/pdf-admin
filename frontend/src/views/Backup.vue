<template>
  <el-card>
    <template #header>
      <span>备份管理</span>
    </template>

    <el-alert type="warning" :closable="false" style="margin-bottom: 20px">
      导出备份包含所有数据：用户、分类、PDF信息、别名、帖子。PDF文件也会一同打包。
    </el-alert>

    <el-row :gutter="20">
      <el-col :span="12">
        <el-card shadow="hover" class="backup-card">
          <h3>导出备份</h3>
          <p>将所有数据导出为ZIP文件，包含数据库数据和PDF文件。</p>
          <el-button type="primary" :loading="exporting" @click="exportBackup">
            <el-icon><Download /></el-icon> 导出备份
          </el-button>
        </el-card>
      </el-col>
      <el-col :span="12">
        <el-card shadow="hover" class="backup-card">
          <h3>导入备份</h3>
          <p>从备份文件恢复数据。注意：导入将覆盖现有数据。</p>
          <el-upload
            ref="importRef"
            :auto-upload="false"
            :limit="1"
            accept=".zip"
            :on-change="handleFileChange"
            :show-file-list="false"
          >
            <el-button type="warning" :loading="importing">
              <el-icon><Upload /></el-icon> 选择备份文件
            </el-button>
          </el-upload>
        </el-card>
      </el-col>
    </el-row>

    <el-divider />

    <h3>备份历史</h3>
    <p style="color: #909399">建议定期导出备份并保存到安全位置。</p>
  </el-card>
</template>

<script setup>
import { ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../utils/api'

const exporting = ref(false)
const importing = ref(false)
const importRef = ref()

const exportBackup = async () => {
  exporting.value = true
  try {
    const response = await api.get('/backup/export', { responseType: 'blob' })
    const url = window.URL.createObjectURL(new Blob([response.data]))
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `backup_${new Date().toISOString().split('T')[0]}.zip`)
    document.body.appendChild(link)
    link.click()
    link.remove()
    ElMessage.success('导出成功')
  } finally {
    exporting.value = false
  }
}

const handleFileChange = async (file) => {
  await ElMessageBox.confirm('导入将覆盖现有数据，确定继续吗？', '警告', { type: 'warning' })
  
  importing.value = true
  const formData = new FormData()
  formData.append('file', file.raw)
  
  try {
    const res = await api.post('/backup/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
    ElMessage.success(`导入成功：${res.data.stats.pdfs}个PDF, ${res.data.stats.posts}个帖子`)
  } finally {
    importing.value = false
  }
}
</script>

<style scoped>
.backup-card {
  text-align: center;
  padding: 20px;
}
.backup-card h3 {
  margin-bottom: 15px;
}
.backup-card p {
  color: #909399;
  margin-bottom: 20px;
}
</style>
