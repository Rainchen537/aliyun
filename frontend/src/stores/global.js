import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useGlobalStore = defineStore('global', () => {
  // 状态
  const loading = ref(false)
  const theme = ref('light')
  const sidebarCollapsed = ref(false)
  
  // 操作
  const setLoading = (status) => {
    loading.value = status
  }
  
  const setTheme = (newTheme) => {
    theme.value = newTheme
    localStorage.setItem('theme', newTheme)
  }
  
  const setSidebarCollapsed = (collapsed) => {
    sidebarCollapsed.value = collapsed
    localStorage.setItem('sidebarCollapse', collapsed.toString())
  }
  
  return {
    // 状态
    loading,
    theme,
    sidebarCollapsed,
    
    // 操作
    setLoading,
    setTheme,
    setSidebarCollapsed
  }
})
