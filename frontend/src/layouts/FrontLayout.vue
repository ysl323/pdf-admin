<template>
  <div class="front-layout">
    <header class="front-header">
      <div class="container">
        <div class="logo" @click="$router.push('/')">
          <el-icon size="24"><Document /></el-icon>
          <span>PDF资料库</span>
        </div>
        <nav class="front-nav">
          <router-link to="/">首页</router-link>
          <router-link to="/pdfs">PDF资料</router-link>
          <router-link to="/posts">文章帖子</router-link>
        </nav>
        <div class="user-area">
          <template v-if="authStore.isLoggedIn">
            <el-dropdown>
              <span class="user-info">
                <el-avatar :size="32">{{ authStore.user?.username?.charAt(0)?.toUpperCase() }}</el-avatar>
                <span>{{ authStore.user?.username }}</span>
              </span>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item v-if="authStore.user?.role === 'admin'" @click="$router.push('/admin')">
                    <el-icon><Setting /></el-icon>后台管理
                  </el-dropdown-item>
                  <el-dropdown-item divided @click="handleLogout">
                    <el-icon><SwitchButton /></el-icon>退出登录
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </template>
          <template v-else>
            <el-button type="primary" @click="$router.push('/login')">登录</el-button>
            <el-button @click="$router.push('/register')">注册</el-button>
          </template>
        </div>
      </div>
    </header>
    <main class="front-main">
      <router-view />
    </main>
    <footer class="front-footer">
      <p>&copy; 2026 PDF资料库 - 个人知识管理系统</p>
    </footer>
  </div>
</template>

<script setup>
import { useAuthStore } from '../stores/auth'
import { useRouter } from 'vue-router'
import { Document, Setting, SwitchButton } from '@element-plus/icons-vue'

const authStore = useAuthStore()
const router = useRouter()

const handleLogout = () => {
  authStore.logout()
  router.push('/')
}
</script>

<style scoped>
.front-layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.front-header {
  background: #fff;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
  position: sticky;
  top: 0;
  z-index: 100;
}

.front-header .container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 20px;
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.logo {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 18px;
  font-weight: bold;
  color: #409eff;
  cursor: pointer;
}

.front-nav {
  display: flex;
  gap: 30px;
}

.front-nav a {
  color: #606266;
  text-decoration: none;
  font-size: 15px;
  transition: color 0.3s;
}

.front-nav a:hover,
.front-nav a.router-link-active {
  color: #409eff;
}

.user-area {
  display: flex;
  align-items: center;
  gap: 10px;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.front-main {
  flex: 1;
  background: #f5f7fa;
}

.front-footer {
  background: #303133;
  color: #909399;
  text-align: center;
  padding: 20px;
  font-size: 14px;
}
</style>
