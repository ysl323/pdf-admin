import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/Login.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/',
    component: () => import('../layouts/MainLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        redirect: '/pdfs'
      },
      {
        path: 'pdfs',
        name: 'PDFList',
        component: () => import('../views/PDFList.vue')
      },
      {
        path: 'pdfs/:id',
        name: 'PDFDetail',
        component: () => import('../views/PDFDetail.vue')
      },
      {
        path: 'categories',
        name: 'Categories',
        component: () => import('../views/Categories.vue')
      },
      {
        path: 'posts',
        name: 'Posts',
        component: () => import('../views/Posts.vue')
      },
      {
        path: 'posts/create',
        name: 'PostCreate',
        component: () => import('../views/PostEdit.vue')
      },
      {
        path: 'posts/:id/edit',
        name: 'PostEdit',
        component: () => import('../views/PostEdit.vue')
      },
      {
        path: 'backup',
        name: 'Backup',
        component: () => import('../views/Backup.vue')
      }
    ]
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// 路由守卫
router.beforeEach((to, from, next) => {
  const authStore = useAuthStore()
  
  if (to.meta.requiresAuth !== false && !authStore.isLoggedIn) {
    next('/login')
  } else if (to.path === '/login' && authStore.isLoggedIn) {
    next('/')
  } else {
    next()
  }
})

export default router
