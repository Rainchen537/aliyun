import { request } from './http'

export const deviceApi = {
  // 获取所有设备
  getDevices() {
    return request.get('/devices')
  },
  
  // 获取单个设备
  getDevice(id) {
    return request.get(`/devices/${id}`)
  },
  
  // 添加单个设备
  addDevice(deviceData) {
    return request.post('/devices', deviceData)
  },
  
  // 批量添加设备
  batchAddDevices(batchData) {
    return request.post('/devices/batch', batchData)
  },
  
  // 更新设备
  updateDevice(id, updateData) {
    return request.put(`/devices/${id}`, updateData)
  },
  
  // 删除设备
  deleteDevice(id) {
    return request.delete(`/devices/${id}`)
  },
  
  // 批量删除设备
  batchDeleteDevices(ids) {
    return request.delete('/devices/batch', {
      data: { ids }
    })
  }
}

export const regionApi = {
  // 获取所有地区
  getRegions() {
    return request.get('/regions')
  },
  
  // 获取单个地区
  getRegion(id) {
    return request.get(`/regions/${id}`)
  },
  
  // 添加地区
  addRegion(regionData) {
    return request.post('/regions', regionData)
  },
  
  // 更新地区
  updateRegion(id, updateData) {
    return request.put(`/regions/${id}`, updateData)
  },
  
  // 删除地区
  deleteRegion(id) {
    return request.delete(`/regions/${id}`)
  },
  
  // 获取地区统计
  getRegionStats(id) {
    return request.get(`/regions/${id}/stats`)
  }
}

export const scriptApi = {
  // 获取所有脚本
  getScripts() {
    return request.get('/scripts')
  },
  
  // 获取单个脚本
  getScript(id) {
    return request.get(`/scripts/${id}`)
  },
  
  // 添加脚本
  addScript(scriptData) {
    return request.post('/scripts', scriptData)
  },
  
  // 更新脚本
  updateScript(id, updateData) {
    return request.put(`/scripts/${id}`, updateData)
  },
  
  // 删除脚本
  deleteScript(id) {
    return request.delete(`/scripts/${id}`)
  },
  
  // 测试脚本
  testScript(id, deviceId) {
    return request.post(`/scripts/${id}/test`, { device_id: deviceId })
  },
  
  // 获取脚本执行历史
  getScriptHistory(id) {
    return request.get(`/scripts/${id}/history`)
  }
}

export const sshApi = {
  // 创建SSH连接
  createConnection(deviceId) {
    return request.post('/ssh/connect', { device_id: deviceId })
  },
  
  // 执行SSH命令
  executeCommand(connectionId, command) {
    return request.post('/ssh/execute', {
      connectionId,
      command
    })
  },
  
  // 断开SSH连接
  disconnect(connectionId) {
    return request.post('/ssh/disconnect', { connectionId })
  },
  
  // 获取活动连接列表
  getConnections() {
    return request.get('/ssh/connections')
  },
  
  // 测试SSH连接
  testConnection(deviceId) {
    return request.post('/ssh/test', { device_id: deviceId })
  }
}

export const pingApi = {
  // 开始ping监控
  startPing(deviceId, interval = 1000) {
    return request.post('/ping/start', {
      device_id: deviceId,
      interval
    })
  },
  
  // 停止ping监控
  stopPing(sessionId) {
    return request.post('/ping/stop', { sessionId })
  },
  
  // 获取ping状态
  getPingStatus(sessionId) {
    return request.get(`/ping/status/${sessionId}`)
  },
  
  // 获取所有ping会话
  getPingSessions() {
    return request.get('/ping/sessions')
  },
  
  // 重置ping统计
  resetPingStats(sessionId) {
    return request.post('/ping/reset', { sessionId })
  },
  
  // 单次ping测试
  testPing(deviceId) {
    return request.post('/ping/test', { device_id: deviceId })
  }
}
