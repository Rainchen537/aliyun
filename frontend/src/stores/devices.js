import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { deviceApi } from '../api/devices'

export const useDevicesStore = defineStore('devices', () => {
  // 状态
  const devices = ref([])
  const loading = ref(false)
  const currentDevice = ref(null)
  
  // 计算属性
  const deviceCount = computed(() => devices.value.length)
  
  const onlineDevices = computed(() => 
    devices.value.filter(device => device.status === 'online')
  )
  
  const offlineDevices = computed(() => 
    devices.value.filter(device => device.status === 'offline')
  )
  
  const errorDevices = computed(() => 
    devices.value.filter(device => device.status === 'error')
  )
  
  const devicesByRegion = computed(() => {
    const grouped = {}
    devices.value.forEach(device => {
      const region = device.region_display_name || device.region
      if (!grouped[region]) {
        grouped[region] = []
      }
      grouped[region].push(device)
    })
    return grouped
  })
  
  const averageLatency = computed(() => {
    const validLatencies = devices.value
      .filter(device => device.last_ping_latency && device.last_ping_latency > 0)
      .map(device => device.last_ping_latency)
    
    if (validLatencies.length === 0) return 0
    
    const sum = validLatencies.reduce((acc, latency) => acc + latency, 0)
    return Math.round(sum / validLatencies.length * 100) / 100
  })
  
  // 操作
  const fetchDevices = async () => {
    loading.value = true
    try {
      const response = await deviceApi.getDevices()
      if (response.success) {
        devices.value = response.data
      }
      return response
    } catch (error) {
      console.error('获取设备列表失败:', error)
      throw error
    } finally {
      loading.value = false
    }
  }
  
  const fetchDevice = async (id) => {
    try {
      const response = await deviceApi.getDevice(id)
      if (response.success) {
        currentDevice.value = response.data
        
        // 更新设备列表中的对应项
        const index = devices.value.findIndex(device => device.id === id)
        if (index !== -1) {
          devices.value[index] = response.data
        }
      }
      return response
    } catch (error) {
      console.error('获取设备详情失败:', error)
      throw error
    }
  }
  
  const addDevice = async (deviceData) => {
    try {
      const response = await deviceApi.addDevice(deviceData)
      if (response.success) {
        await fetchDevices() // 重新获取设备列表
      }
      return response
    } catch (error) {
      console.error('添加设备失败:', error)
      throw error
    }
  }
  
  const batchAddDevices = async (batchData) => {
    try {
      const response = await deviceApi.batchAddDevices(batchData)
      if (response.success) {
        await fetchDevices() // 重新获取设备列表
      }
      return response
    } catch (error) {
      console.error('批量添加设备失败:', error)
      throw error
    }
  }
  
  const updateDevice = async (id, updateData) => {
    try {
      const response = await deviceApi.updateDevice(id, updateData)
      if (response.success) {
        await fetchDevice(id) // 重新获取设备详情
      }
      return response
    } catch (error) {
      console.error('更新设备失败:', error)
      throw error
    }
  }
  
  const deleteDevice = async (id) => {
    try {
      const response = await deviceApi.deleteDevice(id)
      if (response.success) {
        // 从列表中移除设备
        devices.value = devices.value.filter(device => device.id !== id)
        
        // 如果删除的是当前设备，清空当前设备
        if (currentDevice.value && currentDevice.value.id === id) {
          currentDevice.value = null
        }
      }
      return response
    } catch (error) {
      console.error('删除设备失败:', error)
      throw error
    }
  }
  
  const batchDeleteDevices = async (ids) => {
    try {
      const response = await deviceApi.batchDeleteDevices(ids)
      if (response.success) {
        // 从列表中移除设备
        devices.value = devices.value.filter(device => !ids.includes(device.id))
        
        // 如果删除的包含当前设备，清空当前设备
        if (currentDevice.value && ids.includes(currentDevice.value.id)) {
          currentDevice.value = null
        }
      }
      return response
    } catch (error) {
      console.error('批量删除设备失败:', error)
      throw error
    }
  }
  
  const updateDeviceStatus = (deviceId, status) => {
    const device = devices.value.find(d => d.id === deviceId)
    if (device) {
      device.status = status
    }
    
    if (currentDevice.value && currentDevice.value.id === deviceId) {
      currentDevice.value.status = status
    }
  }
  
  const updateDevicePingData = (deviceId, latency, packetLoss) => {
    const device = devices.value.find(d => d.id === deviceId)
    if (device) {
      device.last_ping_latency = latency
      device.packet_loss_rate = packetLoss
    }
    
    if (currentDevice.value && currentDevice.value.id === deviceId) {
      currentDevice.value.last_ping_latency = latency
      currentDevice.value.packet_loss_rate = packetLoss
    }
  }
  
  const clearCurrentDevice = () => {
    currentDevice.value = null
  }
  
  return {
    // 状态
    devices,
    loading,
    currentDevice,
    
    // 计算属性
    deviceCount,
    onlineDevices,
    offlineDevices,
    errorDevices,
    devicesByRegion,
    averageLatency,
    
    // 操作
    fetchDevices,
    fetchDevice,
    addDevice,
    batchAddDevices,
    updateDevice,
    deleteDevice,
    batchDeleteDevices,
    updateDeviceStatus,
    updateDevicePingData,
    clearCurrentDevice
  }
})
