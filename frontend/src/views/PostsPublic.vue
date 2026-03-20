<template>
  <div class="posts-page">
    <div class="container">
      <div class="page-header">
        <h1>文章帖子</h1>
        <el-input
          v-model="keyword"
          placeholder="搜索标题或内容..."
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
      
      <div class="post-list" v-loading="loading">
        <div v-for="post in posts" :key="post.id" class="post-card" @click="viewPost(post)">
          <h3>{{ post.title }}</h3>
          <div class="post-meta">
            <span><el-icon><User /></el-icon> {{ post.author_name }}</span>
            <span><el-icon><Calendar /></el-icon> {{ formatDate(post.created_at) }}</span>
            <span v-if="post.pdf_name"><el-icon><Document /></el-icon> {{ post.pdf_name }}</span>
          </div>
        </div>
        
        <el-empty v-if="!loading && posts.length === 0" description="暂无帖子" />
      </div>
      
      <el-pagination
        v-model:current-page="page"
        :page-size="pageSize"
        :total="total"
        layout="total, prev, pager, next"
        @current-change="loadData"
        style="margin-top: 20px; justify-content: center;"
      />
    </div>
    
    <!-- 帖子详情弹窗 -->
    <el-dialog v-model="showDetail" :title="currentPost?.title" width="70%" top="5vh">
      <div v-if="!hasPermission" class="no-permission">
        <el-icon size="64" color="#f56c6c"><WarningFilled /></el-icon>
        <p>您的会员已过期，请联系管理员续费后查看</p>
        <el-button type="primary" @click="showDetail = false">我知道了</el-button>
      </div>
      <div v-else-if="currentPost" class="post-content">
        <div class="post-info">
          <span>作者：{{ currentPost.author_name }}</span>
          <span>发布时间：{{ formatDate(currentPost.created_at) }}</span>
        </div>
        <el-divider />
        <div class="content" v-html="formatContent(currentPost.content)"></div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { Search, User, Calendar, Document, WarningFilled } from '@element-plus/icons-vue'
import { useAuthStore } from '../stores/auth'
import api from '../utils/api'
import { ElMessage } from 'element-plus'

const authStore = useAuthStore()

const keyword = ref('')
const posts = ref([])
const loading = ref(false)
const page = ref(1)
const pageSize = ref(20)
const total = ref(0)

const showDetail = ref(false)
const currentPost = ref(null)
const hasPermission = ref(false)

const loadData = async () => {
  loading.value = true
  try {
    const res = await api.get('/post/list', { params: { keyword: keyword.value, page: page.value, pageSize: pageSize.value } })
    if (res.data.success) {
      posts.value = res.data.posts
      total.value = res.data.pagination.total
    }
  } catch (error) {
    console.error(error)
  } finally {
    loading.value = false
  }
}

const viewPost = async (post) => {
  if (!authStore.isLoggedIn) {
    ElMessage.warning('请先登录后查看')
    return
  }
  
  currentPost.value = post
  showDetail.value = true
  
  try {
    const res = await api.get(`/post/${post.id}`)
    if (res.data.success) {
      hasPermission.value = true
      currentPost.value = res.data.post
    }
  } catch (error) {
    if (error.response?.status === 403) {
      hasPermission.value = false
    } else {
      ElMessage.error('获取详情失败')
      showDetail.value = false
    }
  }
}

const formatDate = (date) => {
  if (!date) return ''
  return new Date(date).toLocaleString('zh-CN')
}

const formatContent = (content) => {
  if (!content) return ''
  return content.replace(/\n/g, '<br>')
}

onMounted(loadData)
</script>

<style scoped>
.posts-page {
  padding: 40px 0;
  min-height: calc(100vh - 200px);
}

.container {
  max-width: 900px;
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

.post-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.post-card {
  background: #fff;
  border-radius: 8px;
  padding: 20px;
  cursor: pointer;
  transition: box-shadow 0.3s;
}

.post-card:hover {
  box-shadow: 0 4px 12px rgba(0,0,0,0.1);
}

.post-card h3 {
  font-size: 18px;
  color: #303133;
  margin-bottom: 10px;
}

.post-meta {
  display: flex;
  gap: 20px;
  color: #909399;
  font-size: 14px;
}

.post-meta span {
  display: flex;
  align-items: center;
  gap: 4px;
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

.post-content {
  padding: 20px;
}

.post-info {
  display: flex;
  gap: 20px;
  color: #909399;
  font-size: 14px;
}

.content {
  line-height: 1.8;
  color: #606266;
}
</style>
