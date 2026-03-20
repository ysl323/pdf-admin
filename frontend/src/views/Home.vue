<template>
  <div class="home-page">
    <div class="hero">
      <h1>PDF资料库</h1>
      <p>个人知识管理系统 - 存储、管理、分享您的PDF文档和笔记</p>
      <el-input
        v-model="searchKeyword"
        placeholder="搜索PDF或帖子..."
        size="large"
        class="search-box"
        @keyup.enter="handleSearch"
      >
        <template #append>
          <el-button type="primary" @click="handleSearch">
            <el-icon><Search /></el-icon>
          </el-button>
        </template>
      </el-input>
    </div>
    
    <div class="container">
      <div class="section">
        <div class="section-header">
          <h2><el-icon><Document /></el-icon> 最新PDF</h2>
          <el-button text type="primary" @click="$router.push('/pdfs')">查看全部</el-button>
        </div>
        <div class="pdf-grid">
          <div v-for="pdf in recentPdfs" :key="pdf.id" class="pdf-card" @click="viewPdf(pdf)">
            <el-icon size="48" color="#409eff"><Document /></el-icon>
            <div class="pdf-info">
              <div class="pdf-name">{{ pdf.original_name }}</div>
              <div class="pdf-meta">{{ formatSize(pdf.file_size) }} · {{ formatDate(pdf.created_at) }}</div>
            </div>
          </div>
        </div>
      </div>
      
      <div class="section">
        <div class="section-header">
          <h2><el-icon><Notebook /></el-icon> 最新帖子</h2>
          <el-button text type="primary" @click="$router.push('/posts')">查看全部</el-button>
        </div>
        <div class="post-list">
          <div v-for="post in recentPosts" :key="post.id" class="post-item" @click="viewPost(post)">
            <div class="post-title">{{ post.title }}</div>
            <div class="post-meta">{{ post.author_name }} · {{ formatDate(post.created_at) }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { Search, Document, Notebook } from '@element-plus/icons-vue'
import api from '../utils/api'
import { useAuthStore } from '../stores/auth'
import { ElMessage } from 'element-plus'

const router = useRouter()
const authStore = useAuthStore()
const searchKeyword = ref('')
const recentPdfs = ref([])
const recentPosts = ref([])

const loadData = async () => {
  try {
    const [pdfRes, postRes] = await Promise.all([
      api.get('/pdf/list', { params: { pageSize: 4 } }),
      api.get('/post/list', { params: { pageSize: 5 } })
    ])
    if (pdfRes.data.success) recentPdfs.value = pdfRes.data.pdfs
    if (postRes.data.success) recentPosts.value = postRes.data.posts
  } catch (error) {
    console.error(error)
  }
}

const handleSearch = () => {
  if (searchKeyword.value.trim()) {
    router.push({ path: '/pdfs', query: { keyword: searchKeyword.value } })
  }
}

const viewPdf = (pdf) => {
  if (!authStore.isLoggedIn) {
    ElMessage.warning('请先登录后查看')
    router.push('/login')
    return
  }
  router.push({ path: '/pdfs', query: { viewId: pdf.id } })
}

const viewPost = (post) => {
  if (!authStore.isLoggedIn) {
    ElMessage.warning('请先登录后查看')
    router.push('/login')
    return
  }
  router.push({ path: '/posts', query: { viewId: post.id } })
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

onMounted(loadData)
</script>

<style scoped>
.home-page {
  min-height: calc(100vh - 140px);
}

.hero {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  padding: 60px 20px;
  text-align: center;
}

.hero h1 {
  font-size: 36px;
  margin-bottom: 16px;
}

.hero p {
  font-size: 16px;
  opacity: 0.9;
  margin-bottom: 30px;
}

.search-box {
  max-width: 600px;
  margin: 0 auto;
}

.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 40px 20px;
}

.section {
  margin-bottom: 40px;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.section-header h2 {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 20px;
  color: #303133;
}

.pdf-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 20px;
}

.pdf-card {
  background: #fff;
  border-radius: 8px;
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 16px;
  cursor: pointer;
  transition: box-shadow 0.3s;
}

.pdf-card:hover {
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
}

.pdf-info {
  flex: 1;
  min-width: 0;
}

.pdf-name {
  font-size: 15px;
  font-weight: 500;
  color: #303133;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pdf-meta {
  font-size: 13px;
  color: #909399;
  margin-top: 4px;
}

.post-list {
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
}

.post-item {
  padding: 16px 20px;
  border-bottom: 1px solid #ebeef5;
  cursor: pointer;
  transition: background 0.3s;
}

.post-item:last-child {
  border-bottom: none;
}

.post-item:hover {
  background: #f5f7fa;
}

.post-title {
  font-size: 15px;
  color: #303133;
  margin-bottom: 4px;
}

.post-meta {
  font-size: 13px;
  color: #909399;
}
</style>
