<template>
  <div class="devices-page">
    <!-- 页面头部 -->
    <div class="page-header">
      <div class="header-left">
        <h2>设备管理</h2>
        <span class="header-subtitle">管理所有服务器设备</span>
      </div>
      <div class="header-actions">
        <el-button type="primary" @click="showAddDialog = true">
          <el-icon><Plus /></el-icon>
          添加设备
        </el-button>
        <el-button type="success" @click="showBatchDialog = true">
          <el-icon><Upload /></el-icon>
          批量导入
        </el-button>
      </div>
    </div>

    <!-- 搜索和筛选 -->
    <div class="search-bar">
      <el-row :gutter="20">
        <el-col :span="6">
          <el-input
            v-model="searchText"
            placeholder="搜索IP地址..."
            clearable
            @clear="handleSearch"
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <el-icon><Search /></el-icon>
            </template>
          </el-input>
        </el-col>
        <el-col :span="4">
          <el-select v-model="statusFilter" placeholder="状态筛选" clearable>
            <el-option label="全部" value="" />
            <el-option label="在线" value="online" />
            <el-option label="离线" value="offline" />
            <el-option label="错误" value="error" />
            <el-option label="未知" value="unknown" />
          </el-select>
        </el-col>
        <el-col :span="4">
          <el-select v-model="regionFilter" placeholder="地区筛选" clearable>
            <el-option label="全部" value="" />
            <el-option 
              v-for="region in regions" 
              :key="region.name"
              :label="region.display_name" 
              :value="region.name" 
            />
          </el-select>
        </el-col>
        <el-col :span="6">
          <el-button type="primary" @click="handleSearch">搜索</el-button>
          <el-button @click="resetFilters">重置</el-button>
          <el-button 
            type="danger" 
            :disabled="selectedDevices.length === 0"
            @click="handleBatchDelete"
          >
            批量删除
          </el-button>
        </el-col>
      </el-row>
    </div>

    <!-- 设备列表 -->
    <div class="table-container">
      <el-table
        ref="deviceTable"
        v-loading="loading"
        :data="filteredDevices"
        style="width: 100%"
        @selection-change="handleSelectionChange"
        @sort-change="handleSortChange"
      >
        <el-table-column type="selection" width="55" />
        
        <el-table-column prop="ip_address" label="IP地址" width="150" sortable="custom">
          <template #default="scope">
            <el-link 
              type="primary" 
              @click="viewDeviceDetail(scope.row.id)"
            >
              {{ scope.row.ip_address }}
            </el-link>
          </template>
        </el-table-column>
        
        <el-table-column prop="region_display_name" label="地区" width="120" sortable="custom" />
        
        <el-table-column prop="status" label="状态" width="100" sortable="custom">
          <template #default="scope">
            <el-tag 
              :type="getStatusType(scope.row.status)"
              size="small"
            >
              {{ getStatusText(scope.row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        
        <el-table-column prop="last_ping_latency" label="延迟" width="100" sortable="custom">
          <template #default="scope">
            <span v-if="scope.row.last_ping_latency">
              <el-tag 
                :type="getLatencyType(scope.row.last_ping_latency)"
                size="small"
              >
                {{ scope.row.last_ping_latency }}ms
              </el-tag>
            </span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        
        <el-table-column prop="packet_loss_rate" label="丢包率" width="100" sortable="custom">
          <template #default="scope">
            <span v-if="scope.row.packet_loss_rate !== null">
              <el-tag 
                :type="getPacketLossType(scope.row.packet_loss_rate)"
                size="small"
              >
                {{ scope.row.packet_loss_rate }}%
              </el-tag>
            </span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        
        <el-table-column prop="activation_date" label="激活时间" width="150" sortable="custom">
          <template #default="scope">
            {{ formatDate(scope.row.activation_date) }}
          </template>
        </el-table-column>
        
        <el-table-column prop="expiration_date" label="到期时间" width="150" sortable="custom">
          <template #default="scope">
            <span :class="getExpirationClass(scope.row.expiration_date)">
              {{ formatDate(scope.row.expiration_date) }}
            </span>
          </template>
        </el-table-column>
        
        <el-table-column label="操作" width="300" fixed="right">
          <template #default="scope">
            <el-button-group>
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
              <el-button 
                type="warning" 
                size="small"
                @click="testConnection(scope.row.id)"
              >
                测试
              </el-button>
            </el-button-group>
            
            <el-dropdown @command="handleDropdownCommand">
              <el-button size="small" class="ml-2">
                更多<el-icon class="el-icon--right"><ArrowDown /></el-icon>
              </el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item :command="`edit_${scope.row.id}`">编辑</el-dropdown-item>
                  <el-dropdown-item :command="`detail_${scope.row.id}`">详情</el-dropdown-item>
                  <el-dropdown-item :command="`delete_${scope.row.id}`" divided>删除</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </template>
        </el-table-column>
      </el-table>
      
      <!-- 分页 -->
      <div class="pagination-container">
        <el-pagination
          v-model:current-page="currentPage"
          v-model:page-size="pageSize"
          :total="filteredDevices.length"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next, jumper"
        />
      </div>
    </div>

    <!-- 添加设备对话框 -->
    <el-dialog
      v-model="showAddDialog"
      title="添加设备"
      width="600px"
    >
      <AddDeviceForm
        @success="handleAddSuccess"
        @cancel="showAddDialog = false"
      />
    </el-dialog>

    <!-- 批量导入对话框 -->
    <el-dialog
      v-model="showBatchDialog"
      title="批量导入设备"
      width="800px"
    >
      <BatchImportForm
        @success="handleBatchSuccess"
        @cancel="showBatchDialog = false"
      />
    </el-dialog>

    <!-- 编辑设备对话框 -->
    <el-dialog
      v-model="showEditDialog"
      title="编辑设备"
      width="600px"
    >
      <EditDeviceForm
        v-if="currentEditDevice"
        :device="currentEditDevice"
        @success="handleEditSuccess"
        @cancel="showEditDialog = false"
      />
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useDevicesStore } from '../stores/devices'
import { regionApi, sshApi } from '../api/devices'
import AddDeviceForm from '../components/AddDeviceForm.vue'
import BatchImportForm from '../components/BatchImportForm.vue'
import EditDeviceForm from '../components/EditDeviceForm.vue'
import moment from 'moment'

const router = useRouter()
const devicesStore = useDevicesStore()

// 响应式数据
const loading = ref(false)
const searchText = ref('')
const statusFilter = ref('')
const regionFilter = ref('')
const selectedDevices = ref([])
const currentPage = ref(1)
const pageSize = ref(20)
const sortConfig = ref({ prop: '', order: '' })

const showAddDialog = ref(false)
const showBatchDialog = ref(false)
const showEditDialog = ref(false)
const currentEditDevice = ref(null)

const regions = ref([])

// 计算属性
const filteredDevices = computed(() => {
  let devices = devicesStore.devices

  // 搜索过滤
  if (searchText.value) {
    devices = devices.filter(device => 
      device.ip_address.includes(searchText.value)
    )
  }

  // 状态过滤
  if (statusFilter.value) {
    devices = devices.filter(device => device.status === statusFilter.value)
  }

  // 地区过滤
  if (regionFilter.value) {
    devices = devices.filter(device => device.region === regionFilter.value)
  }

  // 排序
  if (sortConfig.value.prop) {
    devices = devices.slice().sort((a, b) => {
      const prop = sortConfig.value.prop
      const order = sortConfig.value.order === 'ascending' ? 1 : -1
      
      if (prop === 'ip_address') {
        return order * a.ip_address.localeCompare(b.ip_address)
      } else if (prop === 'last_ping_latency') {
        return order * ((a.last_ping_latency || 0) - (b.last_ping_latency || 0))
      } else if (prop === 'packet_loss_rate') {
        return order * ((a.packet_loss_rate || 0) - (b.packet_loss_rate || 0))
      } else {
        return order * String(a[prop]).localeCompare(String(b[prop]))
      }
    })
  }

  return devices
})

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

const getLatencyType = (latency) => {
  if (latency < 50) return 'success'
  if (latency < 200) return 'warning'
  return 'danger'
}

const getPacketLossType = (packetLoss) => {
  if (packetLoss === 0) return 'success'
  if (packetLoss < 10) return 'warning'
  return 'danger'
}

const getExpirationClass = (expiration) => {
  const now = new Date()
  const expDate = new Date(expiration)
  const daysUntilExpiry = (expDate - now) / (1000 * 60 * 60 * 24)
  
  if (daysUntilExpiry < 7) return 'text-danger'
  if (daysUntilExpiry < 30) return 'text-warning'
  return ''
}

const formatDate = (dateString) => {
  return moment(dateString).format('YYYY-MM-DD')
}

const handleSearch = () => {
  currentPage.value = 1
}

const resetFilters = () => {
  searchText.value = ''
  statusFilter.value = ''
  regionFilter.value = ''
  currentPage.value = 1
}

const handleSelectionChange = (selection) => {
  selectedDevices.value = selection
}

const handleSortChange = ({ prop, order }) => {
  sortConfig.value = { prop, order }
}

const handleDropdownCommand = (command) => {
  const [action, id] = command.split('_')
  
  switch (action) {
    case 'edit':
      editDevice(parseInt(id))
      break
    case 'detail':
      viewDeviceDetail(parseInt(id))
      break
    case 'delete':
      deleteDevice(parseInt(id))
      break
  }
}

const viewDeviceDetail = (deviceId) => {
  router.push(`/devices/${deviceId}`)
}

const openSSH = (deviceId) => {
  router.push(`/ssh/${deviceId}`)
}

const openPing = (deviceId) => {
  router.push(`/ping/${deviceId}`)
}

const testConnection = async (deviceId) => {
  try {
    loading.value = true
    const response = await sshApi.testConnection(deviceId)
    
    if (response.success) {
      ElMessage.success('连接测试成功')
      await devicesStore.fetchDevices()
    }
  } catch (error) {
    ElMessage.error('连接测试失败')
  } finally {
    loading.value = false
  }
}

const editDevice = async (deviceId) => {
  try {
    await devicesStore.fetchDevice(deviceId)
    currentEditDevice.value = devicesStore.currentDevice
    showEditDialog.value = true
  } catch (error) {
    ElMessage.error('获取设备信息失败')
  }
}

const deleteDevice = async (deviceId) => {
  try {
    await ElMessageBox.confirm(
      '确定要删除这台设备吗？此操作不可恢复。',
      '确认删除',
      {
        confirmButtonText: '删除',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    
    await devicesStore.deleteDevice(deviceId)
    ElMessage.success('设备删除成功')
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('删除设备失败')
    }
  }
}

const handleBatchDelete = async () => {
  try {
    await ElMessageBox.confirm(
      `确定要删除选中的 ${selectedDevices.value.length} 台设备吗？此操作不可恢复。`,
      '确认批量删除',
      {
        confirmButtonText: '删除',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    
    const ids = selectedDevices.value.map(device => device.id)
    await devicesStore.batchDeleteDevices(ids)
    ElMessage.success('批量删除成功')
    selectedDevices.value = []
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('批量删除失败')
    }
  }
}

const handleAddSuccess = () => {
  showAddDialog.value = false
  ElMessage.success('设备添加成功')
}

const handleBatchSuccess = () => {
  showBatchDialog.value = false
  ElMessage.success('批量导入完成')
}

const handleEditSuccess = () => {
  showEditDialog.value = false
  currentEditDevice.value = null
  ElMessage.success('设备更新成功')
}

const loadRegions = async () => {
  try {
    const response = await regionApi.getRegions()
    if (response.success) {
      regions.value = response.data
    }
  } catch (error) {
    console.error('加载地区列表失败:', error)
  }
}

const loadData = async () => {
  loading.value = true
  try {
    await Promise.all([
      devicesStore.fetchDevices(),
      loadRegions()
    ])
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

// 监听对话框关闭
watch(showEditDialog, (newVal) => {
  if (!newVal) {
    currentEditDevice.value = null
  }
})
</script>

<style lang="scss" scoped>
.devices-page {
  .page-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
    
    .header-left {
      h2 {
        margin: 0 0 4px 0;
        color: #303133;
      }
      
      .header-subtitle {
        color: #909399;
        font-size: 14px;
      }
    }
    
    .header-actions {
      display: flex;
      gap: 12px;
    }
  }
  
  .search-bar {
    background: #fff;
    padding: 20px;
    border-radius: 8px;
    margin-bottom: 20px;
    box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.1);
  }
  
  .table-container {
    background: #fff;
    border-radius: 8px;
    box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.1);
    overflow: hidden;
    
    .pagination-container {
      padding: 20px;
      border-top: 1px solid #ebeef5;
      display: flex;
      justify-content: center;
    }
  }
}

.text-muted {
  color: #c0c4cc;
}

.text-danger {
  color: #f56c6c;
}

.text-warning {
  color: #e6a23c;
}

// 暗黑主题
:deep(.dark) {
  .page-header {
    h2 {
      color: #e5eaf3;
    }
  }
  
  .search-bar,
  .table-container {
    background: #2d2d2d;
    border-color: #4c4d4f;
  }
}
</style>
