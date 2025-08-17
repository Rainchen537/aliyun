<template>
  <div class="dashboard">
    <!-- 统计卡片 -->
    <el-row :gutter="20" class="stats-row">
      <el-col :xs="24" :sm="12" :md="6">
        <div class="stat-card">
          <div class="stat-content">
            <div class="stat-value">{{ deviceCount }}</div>
            <div class="stat-label">总设备数</div>
          </div>
          <div class="stat-icon">
            <el-icon size="40" color="#409eff"><Monitor /></el-icon>
          </div>
        </div>
      </el-col>
      
      <el-col :xs="24" :sm="12" :md="6">
        <div class="stat-card">
          <div class="stat-content">
            <div class="stat-value status-online">{{ onlineCount }}</div>
            <div class="stat-label">在线设备</div>
          </div>
          <div class="stat-icon">
            <el-icon size="40" color="#67c23a"><CircleCheck /></el-icon>
          </div>
        </div>
      </el-col>
      
      <el-col :xs="24" :sm="12" :md="6">
        <div class="stat-card">
          <div class="stat-content">
            <div class="stat-value status-offline">{{ offlineCount }}</div>
            <div class="stat-label">离线设备</div>
          </div>
          <div class="stat-icon">
            <el-icon size="40" color="#f56c6c"><CircleClose /></el-icon>
          </div>
        </div>
      </el-col>
      
      <el-col :xs="24" :sm="12" :md="6">
        <div class="stat-card">
          <div class="stat-content">
            <div class="stat-value">{{ averageLatency }}ms</div>
            <div class="stat-label">平均延迟</div>
          </div>
          <div class="stat-icon">
            <el-icon size="40" color="#e6a23c"><Timer /></el-icon>
          </div>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="20" class="content-row">
      <!-- 设备状态分布 -->
      <el-col :xs="24" :lg="12">
        <div class="card">
          <div class="card-header">
            <h3>设备状态分布</h3>
          </div>
          <div class="card-body">
            <div class="status-distribution">
              <div class="status-item">
                <div class="status-bar">
                  <div 
                    class="status-fill online"
                    :style="{ width: onlinePercentage + '%' }"
                  ></div>
                </div>
                <div class="status-info">
                  <span class="status-label">在线</span>
                  <span class="status-count">{{ onlineCount }}</span>
                </div>
              </div>
              
              <div class="status-item">
                <div class="status-bar">
                  <div 
                    class="status-fill offline"
                    :style="{ width: offlinePercentage + '%' }"
                  ></div>
                </div>
                <div class="status-info">
                  <span class="status-label">离线</span>
                  <span class="status-count">{{ offlineCount }}</span>
                </div>
              </div>
              
              <div class="status-item">
                <div class="status-bar">
                  <div 
                    class="status-fill error"
                    :style="{ width: errorPercentage + '%' }"
                  ></div>
                </div>
                <div class="status-info">
                  <span class="status-label">错误</span>
                  <span class="status-count">{{ errorCount }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </el-col>
      
      <!-- 地区分布 -->
      <el-col :xs="24" :lg="12">
        <div class="card">
          <div class="card-header">
            <h3>地区分布</h3>
          </div>
          <div class="card-body">
            <div class="region-list">
              <div 
                v-for="(devices, region) in devicesByRegion" 
                :key="region"
                class="region-item"
              >
                <div class="region-name">{{ region }}</div>
                <div class="region-count">{{ devices.length }}</div>
                <div class="region-bar">
                  <div 
                    class="region-fill"
                    :style="{ width: (devices.length / deviceCount * 100) + '%' }"
                  ></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="20" class="content-row">
      <!-- 最近设备 -->
      <el-col :span="24">
        <div class="card">
          <div class="card-header">
            <h3>最近添加的设备</h3>
            <el-button type="primary" @click="$router.push('/devices')">
              查看全部
            </el-button>
          </div>
          <div class="card-body">
            <el-table :data="recentDevices" style="width: 100%">
              <el-table-column prop="ip_address" label="IP地址" width="150" />
              <el-table-column prop="region_display_name" label="地区" width="120" />
              <el-table-column prop="status" label="状态" width="100">
                <template #default="scope">
                  <el-tag 
                    :type="getStatusType(scope.row.status)"
                    size="small"
                  >
                    {{ getStatusText(scope.row.status) }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="last_ping_latency" label="延迟" width="100">
                <template #default="scope">
                  <span v-if="scope.row.last_ping_latency">
                    {{ scope.row.last_ping_latency }}ms
                  </span>
                  <span v-else class="text-muted">-</span>
                </template>
              </el-table-column>
              <el-table-column prop="packet_loss_rate" label="丢包率" width="100">
                <template #default="scope">
                  <span v-if="scope.row.packet_loss_rate !== null">
                    {{ scope.row.packet_loss_rate }}%
                  </span>
                  <span v-else class="text-muted">-</span>
                </template>
              </el-table-column>
              <el-table-column prop="created_at" label="添加时间">
                <template #default="scope">
                  {{ formatDate(scope.row.created_at) }}
                </template>
              </el-table-column>
              <el-table-column label="操作" width="200">
                <template #default="scope">
                  <el-button 
                    type="primary" 
                    size="small"
                    @click="openSSH(scope.row.id)"
                  >
                    SSH
                  </el-button>
                  <el-button 
                    type="success" 
                    size="small"
                    @click="openPing(scope.row.id)"
                  >
                    Ping
                  </el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useDevicesStore } from '../stores/devices'
import moment from 'moment'

const router = useRouter()
const devicesStore = useDevicesStore()

// 响应式数据
const loading = ref(false)

// 计算属性
const deviceCount = computed(() => devicesStore.deviceCount)
const onlineCount = computed(() => devicesStore.onlineDevices.length)
const offlineCount = computed(() => devicesStore.offlineDevices.length)
const errorCount = computed(() => devicesStore.errorDevices.length)
const averageLatency = computed(() => devicesStore.averageLatency)
const devicesByRegion = computed(() => devicesStore.devicesByRegion)

const onlinePercentage = computed(() => 
  deviceCount.value > 0 ? (onlineCount.value / deviceCount.value * 100) : 0
)

const offlinePercentage = computed(() => 
  deviceCount.value > 0 ? (offlineCount.value / deviceCount.value * 100) : 0
)

const errorPercentage = computed(() => 
  deviceCount.value > 0 ? (errorCount.value / deviceCount.value * 100) : 0
)

const recentDevices = computed(() => 
  devicesStore.devices
    .slice()
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 10)
)

// 方法
const getStatusType = (status) => {
  const typeMap = {
    online: 'success',
    offline: 'danger', 
    error: 'warning',
    unknown: 'info'
  }
  return typeMap[status] || 'info'
}

const getStatusText = (status) => {
  const textMap = {
    online: '在线',
    offline: '离线',
    error: '错误',
    unknown: '未知'
  }
  return textMap[status] || '未知'
}

const formatDate = (dateString) => {
  return moment(dateString).format('YYYY-MM-DD HH:mm:ss')
}

const openSSH = (deviceId) => {
  router.push(`/ssh/${deviceId}`)
}

const openPing = (deviceId) => {
  router.push(`/ping/${deviceId}`)
}

const loadData = async () => {
  loading.value = true
  try {
    await devicesStore.fetchDevices()
  } catch (error) {
    console.error('加载数据失败:', error)
  } finally {
    loading.value = false
  }
}

// 生命周期
onMounted(() => {
  loadData()
})
</script>

<style lang="scss" scoped>
.dashboard {
  .stats-row {
    margin-bottom: 20px;
  }
  
  .content-row {
    margin-bottom: 20px;
  }
}

.stat-card {
  background: #fff;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.1);
  display: flex;
  align-items: center;
  justify-content: space-between;
  transition: all 0.3s;
  
  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 20px 0 rgba(0, 0, 0, 0.15);
  }
  
  .stat-content {
    .stat-value {
      font-size: 28px;
      font-weight: bold;
      line-height: 1;
      margin-bottom: 8px;
      color: #303133;
    }
    
    .stat-label {
      font-size: 14px;
      color: #909399;
    }
  }
  
  .stat-icon {
    opacity: 0.8;
  }
}

.status-distribution {
  .status-item {
    display: flex;
    align-items: center;
    margin-bottom: 16px;
    
    &:last-child {
      margin-bottom: 0;
    }
    
    .status-bar {
      flex: 1;
      height: 8px;
      background: #f5f5f5;
      border-radius: 4px;
      margin-right: 12px;
      overflow: hidden;
      
      .status-fill {
        height: 100%;
        border-radius: 4px;
        transition: width 0.3s ease;
        
        &.online {
          background: #67c23a;
        }
        
        &.offline {
          background: #f56c6c;
        }
        
        &.error {
          background: #e6a23c;
        }
      }
    }
    
    .status-info {
      min-width: 80px;
      display: flex;
      justify-content: space-between;
      
      .status-label {
        font-size: 14px;
        color: #606266;
      }
      
      .status-count {
        font-weight: bold;
        color: #303133;
      }
    }
  }
}

.region-list {
  .region-item {
    display: flex;
    align-items: center;
    margin-bottom: 12px;
    
    &:last-child {
      margin-bottom: 0;
    }
    
    .region-name {
      min-width: 80px;
      font-size: 14px;
      color: #606266;
    }
    
    .region-count {
      min-width: 40px;
      text-align: center;
      font-weight: bold;
      color: #303133;
      margin-right: 12px;
    }
    
    .region-bar {
      flex: 1;
      height: 6px;
      background: #f5f5f5;
      border-radius: 3px;
      overflow: hidden;
      
      .region-fill {
        height: 100%;
        background: linear-gradient(90deg, #409eff, #66b1ff);
        border-radius: 3px;
        transition: width 0.3s ease;
      }
    }
  }
}

.text-muted {
  color: #c0c4cc;
}

// 暗黑主题
:deep(.dark) {
  .stat-card {
    background: #2d2d2d;
    color: #e5eaf3;
    
    .stat-content .stat-value {
      color: #e5eaf3;
    }
  }
}
</style>
