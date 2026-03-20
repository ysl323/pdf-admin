<template>
  <div class="users-page">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>用户管理</span>
        </div>
      </template>
      
      <el-table :data="users" v-loading="loading" stripe>
        <el-table-column prop="id" label="ID" width="80" />
        <el-table-column prop="username" label="用户名" width="150" />
        <el-table-column prop="email" label="邮箱" width="200" />
        <el-table-column prop="role" label="角色" width="100">
          <template #default="{ row }">
            <el-tag :type="row.role === 'admin' ? 'danger' : 'info'">
              {{ row.role === 'admin' ? '管理员' : '普通用户' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="会员有效期" width="180">
          <template #default="{ row }">
            <span v-if="row.vip_expire_at">
              <el-tag v-if="isExpired(row.vip_expire_at)" type="danger">已过期</el-tag>
              <el-tag v-else type="success">{{ formatDate(row.vip_expire_at) }}</el-tag>
            </span>
            <span v-else class="text-muted">未设置</span>
          </template>
        </el-table-column>
        <el-table-column label="注册时间" width="120">
          <template #default="{ row }">{{ formatDate(row.created_at) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="250" fixed="right">
          <template #default="{ row }">
            <el-button v-if="row.role !== 'admin'" size="small" type="primary" @click="openVipDialog(row)">设置会员</el-button>
            <el-button v-if="row.role !== 'admin'" size="small" type="danger" @click="deleteUser(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
    
    <!-- 设置会员弹窗 -->
    <el-dialog v-model="vipDialogVisible" title="设置会员有效期" width="400px">
      <el-form>
        <el-form-item label="用户">
          <el-input :value="currentUser?.username" disabled />
        </el-form-item>
        <el-form-item label="会员天数">
          <el-input-number v-model="vipDays" :min="0" :max="3650" />
          <span style="margin-left: 10px; color: #909399;">天（0表示取消会员）</span>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="vipDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="setVip">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../utils/api'

const users = ref([])
const loading = ref(false)
const vipDialogVisible = ref(false)
const currentUser = ref(null)
const vipDays = ref(30)

const loadUsers = async () => {
  loading.value = true
  try {
    const res = await api.get('/auth/users')
    if (res.data.success) users.value = res.data.users
  } catch (error) {
    console.error(error)
  } finally {
    loading.value = false
  }
}

const openVipDialog = (user) => {
  currentUser.value = user
  vipDays.value = 30
  vipDialogVisible.value = true
}

const setVip = async () => {
  try {
    const res = await api.put(`/auth/users/${currentUser.value.id}/vip`, { days: vipDays.value })
    if (res.data.success) {
      ElMessage.success('设置成功')
      vipDialogVisible.value = false
      loadUsers()
    }
  } catch (error) {
    ElMessage.error('设置失败')
  }
}

const deleteUser = async (user) => {
  try {
    await ElMessageBox.confirm(`确定要删除用户 "${user.username}" 吗？`, '提示', { type: 'warning' })
    const res = await api.delete(`/auth/users/${user.id}`)
    if (res.data.success) {
      ElMessage.success('删除成功')
      loadUsers()
    }
  } catch (error) {
    if (error !== 'cancel') ElMessage.error('删除失败')
  }
}

const isExpired = (date) => {
  return new Date(date) < new Date()
}

const formatDate = (date) => {
  if (!date) return ''
  return new Date(date).toLocaleDateString('zh-CN')
}

onMounted(loadUsers)
</script>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.text-muted {
  color: #909399;
}
</style>
