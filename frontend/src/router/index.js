import { createRouter, createWebHistory } from 'vue-router'

// 路由配置
const routes = [
  {
    path: '/',
    redirect: '/dashboard'
  },
  {
    path: '/dashboard',
    name: 'Dashboard',
    component: () => import('../views/Dashboard.vue'),
    meta: {
      title: '仪表盘'
    }
  },
  {
    path: '/devices',
    name: 'Devices',
    component: () => import('../views/Devices.vue'),
    meta: {
      title: '设备管理'
    }
  },
  {
    path: '/devices/:id',
    name: 'DeviceDetail',
    component: () => import('../views/DeviceDetail.vue'),
    meta: {
      title: '设备详情'
    }
  },
  {
    path: '/regions',
    name: 'Regions',
    component: () => import('../views/Regions.vue'),
    meta: {
      title: '地区管理'
    }
  },
  {
    path: '/scripts',
    name: 'Scripts',
    component: () => import('../views/Scripts.vue'),
    meta: {
      title: '脚本管理'
    }
  },
  {
    path: '/monitoring',
    name: 'Monitoring',
    component: () => import('../views/Monitoring.vue'),
    meta: {
      title: '实时监控'
    }
  },
  {
    path: '/ssh/:deviceId',
    name: 'SSH',
    component: () => import('../views/SSH.vue'),
    meta: {
      title: 'SSH终端'
    }
  },
  {
    path: '/ping/:deviceId',
    name: 'Ping',
    component: () => import('../views/Ping.vue'),
    meta: {
      title: 'Ping监控'
    }
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('../views/NotFound.vue'),
    meta: {
      title: '页面未找到'
    }
  }
]

// 创建路由实例
const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition
    } else {
      return { top: 0 }
    }
  }
})

// 全局前置守卫
router.beforeEach((to, from, next) => {
  // 设置页面标题
  document.title = to.meta.title 
    ? `${to.meta.title} - 阿里云机器管理面板` 
    : '阿里云机器管理面板'
  
  next()
})

// 全局后置钩子
router.afterEach((to, from) => {
  // 可以在这里添加页面访问统计等逻辑
})

export default router
