<template>
  <div id="app">
    <el-container class="layout-container">
      <!-- 侧边栏 -->
      <el-aside :width="isCollapse ? '64px' : '200px'" class="sidebar">
        <div class="logo">
          <el-icon v-if="isCollapse" size="24"><Monitor /></el-icon>
          <template v-else>
            <el-icon size="24"><Monitor /></el-icon>
            <span class="logo-text">机器管理面板</span>
          </template>
        </div>
        
        <el-menu
          :default-active="$route.path"
          class="sidebar-menu"
          :collapse="isCollapse"
          :unique-opened="true"
          router
        >
          <el-menu-item index="/dashboard">
            <el-icon><DataBoard /></el-icon>
            <template #title>仪表盘</template>
          </el-menu-item>
          
          <el-menu-item index="/devices">
            <el-icon><Monitor /></el-icon>
            <template #title>设备管理</template>
          </el-menu-item>
          
          <el-menu-item index="/regions">
            <el-icon><Location /></el-icon>
            <template #title>地区管理</template>
          </el-menu-item>
          
          <el-menu-item index="/scripts">
            <el-icon><Document /></el-icon>
            <template #title>脚本管理</template>
          </el-menu-item>
          
          <el-menu-item index="/monitoring">
            <el-icon><DataLine /></el-icon>
            <template #title>实时监控</template>
          </el-menu-item>
        </el-menu>
      </el-aside>
      
      <!-- 主要内容区域 -->
      <el-container>
        <!-- 顶部导航栏 -->
        <el-header class="header">
          <div class="header-left">
            <el-button
              type="text"
              size="large"
              @click="toggleSidebar"
              class="collapse-btn"
            >
              <el-icon><Expand v-if="isCollapse" /><Fold v-else /></el-icon>
            </el-button>
            
            <el-breadcrumb separator="/" class="breadcrumb">
              <el-breadcrumb-item 
                v-for="item in breadcrumbItems" 
                :key="item.path"
                :to="item.path"
              >
                {{ item.title }}
              </el-breadcrumb-item>
            </el-breadcrumb>
          </div>
          
          <div class="header-right">
            <!-- 刷新按钮 -->
            <el-button
              type="text"
              size="large"
              @click="refreshCurrentPage"
              class="header-btn"
            >
              <el-icon><Refresh /></el-icon>
            </el-button>
            
            <!-- 全屏按钮 -->
            <el-button
              type="text"
              size="large"
              @click="toggleFullscreen"
              class="header-btn"
            >
              <el-icon><FullScreen /></el-icon>
            </el-button>
            
            <!-- 主题切换 -->
            <el-button
              type="text"
              size="large"
              @click="toggleTheme"
              class="header-btn"
            >
              <el-icon><Sunny v-if="isDark" /><Moon v-else /></el-icon>
            </el-button>
          </div>
        </el-header>
        
        <!-- 主要内容 -->
        <el-main class="main-content">
          <router-view v-slot="{ Component }">
            <transition name="fade" mode="out-in">
              <component :is="Component" />
            </transition>
          </router-view>
        </el-main>
      </el-container>
    </el-container>
    
    <!-- 全局加载指示器 -->
    <div v-if="globalLoading" class="global-loading">
      <el-loading-directive />
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useGlobalStore } from './stores/global'

const route = useRoute()
const router = useRouter()
const globalStore = useGlobalStore()

// 响应式数据
const isCollapse = ref(false)
const isDark = ref(false)
const globalLoading = ref(false)

// 计算属性
const breadcrumbItems = computed(() => {
  const routeMatched = route.matched.filter(item => item.meta && item.meta.title)
  const items = routeMatched.map(item => ({
    path: item.path,
    title: item.meta.title
  }))
  
  if (items.length === 0) {
    items.push({ path: '/', title: '首页' })
  }
  
  return items
})

// 方法
const toggleSidebar = () => {
  isCollapse.value = !isCollapse.value
  localStorage.setItem('sidebarCollapse', isCollapse.value.toString())
}

const toggleTheme = () => {
  isDark.value = !isDark.value
  document.documentElement.classList.toggle('dark', isDark.value)
  localStorage.setItem('theme', isDark.value ? 'dark' : 'light')
}

const toggleFullscreen = () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen()
  } else {
    document.exitFullscreen()
  }
}

const refreshCurrentPage = () => {
  router.go(0)
}

// 生命周期
onMounted(() => {
  // 恢复侧边栏状态
  const savedCollapse = localStorage.getItem('sidebarCollapse')
  if (savedCollapse !== null) {
    isCollapse.value = savedCollapse === 'true'
  }
  
  // 恢复主题状态
  const savedTheme = localStorage.getItem('theme')
  if (savedTheme === 'dark') {
    isDark.value = true
    document.documentElement.classList.add('dark')
  }
})

// 监听全局加载状态
watch(() => globalStore.loading, (newVal) => {
  globalLoading.value = newVal
})
</script>

<style lang="scss" scoped>
.layout-container {
  height: 100vh;
}

.sidebar {
  background-color: #304156;
  transition: width 0.3s ease;
  
  .logo {
    height: 60px;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: #263445;
    color: #fff;
    font-size: 16px;
    font-weight: bold;
    gap: 8px;
    
    .logo-text {
      transition: opacity 0.3s ease;
    }
  }
  
  .sidebar-menu {
    border: none;
    background-color: transparent;
    
    :deep(.el-menu-item) {
      color: #bfcbd9;
      
      &:hover {
        background-color: #263445;
        color: #409eff;
      }
      
      &.is-active {
        background-color: #409eff;
        color: #fff;
      }
    }
  }
}

.header {
  background-color: #fff;
  border-bottom: 1px solid #e4e7ed;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  
  .header-left {
    display: flex;
    align-items: center;
    gap: 16px;
    
    .collapse-btn {
      color: #606266;
      
      &:hover {
        color: #409eff;
      }
    }
    
    .breadcrumb {
      font-size: 14px;
    }
  }
  
  .header-right {
    display: flex;
    align-items: center;
    gap: 8px;
    
    .header-btn {
      color: #606266;
      
      &:hover {
        color: #409eff;
      }
    }
  }
}

.main-content {
  background-color: #f5f5f5;
  padding: 20px;
  overflow-y: auto;
}

.global-loading {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(255, 255, 255, 0.8);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
}

// 路由过渡动画
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

// 暗黑主题
:deep(.dark) {
  .header {
    background-color: #1d1e1f;
    border-bottom-color: #363637;
    color: #e5eaf3;
  }
  
  .main-content {
    background-color: #0a0a0a;
  }
  
  .global-loading {
    background-color: rgba(0, 0, 0, 0.8);
  }
}
</style>
