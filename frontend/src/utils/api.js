import axios from 'axios'
import { useAuthStore } from '../stores/auth'
import { ElMessage } from 'element-plus'

const api = axios.create({
  baseURL: '/api',
  timeout: 60000
})

// 请求拦截器
api.interceptors.request.use(
  config => {
    const authStore = useAuthStore()
    if (authStore.token) {
      config.headers.Authorization = `Bearer ${authStore.token}`
    }
    return config
  },
  error => Promise.reject(error)
)

// 响应拦截器
api.interceptors.response.use(
  response => response,
  error => {
    const status = error.response?.status
    const message = error.response?.data?.message
    
    // 只在特定情况下显示错误消息
    if (status === 401) {
      const authStore = useAuthStore()
      // 只有在已登录状态下的 401 才清除登录状态
      if (authStore.isLoggedIn) {
        authStore.logout()
        ElMessage.warning('登录已过期，请重新登录')
        window.location.href = '/login'
      }
      // 未登录时的 401 不显示消息，静默处理
    } else if (status === 403) {
      // 权限不足，不显示消息（由组件自己处理）
    } else if (status === 404) {
      // 资源不存在
      ElMessage.error(message || '资源不存在')
    } else if (status >= 500) {
      // 服务器错误
      ElMessage.error(message || '服务器错误，请稍后重试')
    } else if (status === 400) {
      // 请求错误
      ElMessage.error(message || '请求参数错误')
    }
    
    return Promise.reject(error)
  }
)

export default api
