<template>
  <el-card>
    <template #header>
      <div class="card-header">
        <span>帖子管理</span>
        <el-button type="primary" @click="$router.push('/posts/create')">
          <el-icon><Plus /></el-icon>新建帖子
        </el-button>
      </div>
    </template>

    <el-form :inline="true" class="search-form">
      <el-form-item>
        <el-input v-model="keyword" placeholder="搜索标题/内容" clearable @keyup.enter="loadPosts" />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="loadPosts">搜索</el-button>
      </el-form-item>
    </el-form>

    <el-table :data="posts" v-loading="loading" stripe>
      <el-table-column prop="id" label="ID" width="80" />
      <el-table-column prop="title" label="标题" min-width="200" />
      <el-table-column prop="author_name" label="作者" width="100" />
      <el-table-column prop="pdf_name" label="关联PDF" width="150" />
      <el-table-column prop="created_at" label="创建时间" width="180">
        <template #default="{ row }">{{ formatDate(row.created_at) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button size="small" @click="viewPost(row)">查看</el-button>
          <el-button size="small" @click="editPost(row)">编辑</el-button>
          <el-button size="small" type="danger" @click="deletePost(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-pagination
      v-model:current-page="page"
      v-model:page-size="pageSize"
      :total="total"
      :page-sizes="[10, 20, 50]"
      layout="total, sizes, prev, pager, next"
      @current-change="loadPosts"
      @size-change="loadPosts"
      style="margin-top: 20px; justify-content: flex-end;"
    />
  </el-card>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../utils/api'

const router = useRouter()
const loading = ref(false)
const posts = ref([])
const keyword = ref('')
const page = ref(1)
const pageSize = ref(20)
const total = ref(0)

const loadPosts = async () => {
  loading.value = true
  const res = await api.get('/post/list', {
    params: { keyword: keyword.value, page: page.value, pageSize: pageSize.value }
  })
  posts.value = res.data.posts
  total.value = res.data.pagination.total
  loading.value = false
}

const viewPost = (post) => {
  ElMessageBox.alert(post.content || '无内容', post.title, { type: 'info' })
}

const editPost = (post) => {
  router.push(`/posts/${post.id}/edit`)
}

const deletePost = async (post) => {
  await ElMessageBox.confirm('确定删除此帖子吗？', '确认', { type: 'warning' })
  await api.delete(`/post/${post.id}`)
  ElMessage.success('删除成功')
  loadPosts()
}

const formatDate = (date) => new Date(date).toLocaleString('zh-CN')

onMounted(() => loadPosts())
</script>

<style scoped>
.card-header { display: flex; justify-content: space-between; align-items: center; }
.search-form { margin-bottom: 20px; }
</style>
