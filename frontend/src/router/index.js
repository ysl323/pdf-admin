import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const routes = [
  // ===== 前台页面（公开） =====
  {
    path: '/',
    component: () => import('../layouts/FrontLayout.vue'),
    children: [
      {
        path: '',
        name: 'Home',
        component: () => import('../views/Home.vue')
      },
      {
        path: 'pdfs',
        name: 'PDFListPublic',
        component: () => import('../views/PDFListPublic.vue')
      },
      {
        path: 'posts',
        name: 'PostsPublic',
        component: () => import('../views/PostsPublic.vue')
      },
      {
        path: 'login',
        name: 'Login',
        component: () => import('../views/Login.vue'),
        meta: { guest: true }
      },
      {
        path: 'register',
        name: 'Register',
        component: () => import('../views/Register.vue'),
        meta: { guest: true }
      }
    ]
  },
  // ===== 后台管理（需登录） =====
  {
    path: '/admin',
    component: () => import('../layouts/AdminLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        redirect: '/admin/pdfs'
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
        path: 'users',
        name: 'Users',
        component: () => import('../views/Users.vue'),
        meta: { requiresAdmin: true }
      },
      {
        path: 'backup',
        name: 'Backup',
        component: () => import('../views/Backup.vue'),
        meta: { requiresAdmin: true }
      }
    ]
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to, from, next) => {
  const authStore = useAuthStore()
  
  if (to.meta.requiresAuth && !authStore.isLoggedIn) {
    next('/login')
  } else if (to.meta.guest && authStore.isLoggedIn) {
    next('/admin')
  } else if (to.meta.requiresAdmin && authStore.user?.role !== 'admin') {
    next('/admin')
  } else {
    next()
  }
})

export default router
