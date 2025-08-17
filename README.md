# 阿里云转发入口机器监控和管理面板

一个基于Vue.js + Node.js + MySQL的全栈Web应用，用于监控和管理阿里云转发入口机器。

## 功能特性

### 🖥️ 设备管理
- ✅ 单个设备添加
- ✅ 批量设备导入
- ✅ 设备信息编辑和删除
- ✅ 设备状态监控
- ✅ 地区分类管理

### 🔧 内置工具
- ✅ Web SSH客户端
- ✅ 实时Ping监控
- ✅ SSH连接测试
- ✅ 初始化脚本执行

### 📊 监控功能
- ✅ 实时延迟监控
- ✅ 丢包率统计
- ✅ 设备状态展示
- ✅ 可视化数据面板

### 🔐 安全特性
- ✅ SSH密码自动修改
- ✅ 脚本内容验证
- ✅ 连接超时管理
- ✅ 操作日志记录

## 技术栈

### 前端
- **Vue 3** - 现代化前端框架
- **Element Plus** - UI组件库
- **Pinia** - 状态管理
- **Vue Router** - 路由管理
- **Axios** - HTTP客户端
- **Socket.io** - 实时通信

### 后端
- **Node.js** - 服务器运行时
- **Express** - Web框架
- **Socket.io** - WebSocket支持
- **MySQL2** - 数据库驱动
- **node-ssh** - SSH连接
- **ping** - 网络测试

### 数据库
- **MySQL 8.0** - 关系型数据库

### 部署
- **Docker** - 容器化
- **Docker Compose** - 多容器编排
- **Nginx** - 反向代理

## 快速开始

### 1. 环境要求

- Docker >= 20.0
- Docker Compose >= 2.0
- 或者本地环境：Node.js >= 18, MySQL >= 8.0

### 2. 使用Docker Compose部署（推荐）

```bash
# 克隆项目
git clone <repository-url>
cd server-management-panel

# 复制环境变量文件
cp env.example .env

# 编辑环境变量（根据需要修改）
vim .env

# 启动所有服务
docker-compose up -d

# 查看服务状态
docker-compose ps

# 查看日志
docker-compose logs -f
```

### 3. 访问应用

- **前端界面**: http://localhost (或您配置的端口)
- **后端API**: http://localhost:3000/api
- **健康检查**: http://localhost:3000/api/health

### 4. 本地开发部署

#### 后端启动

```bash
cd backend

# 安装依赖
cnpm install

# 复制环境配置
cp env.example .env

# 编辑数据库配置
vim .env

# 启动开发服务器
npm run dev
```

#### 前端启动

```bash
cd frontend

# 安装依赖
cnpm install

# 启动开发服务器
npm run dev
```

## 环境变量配置

### 数据库配置
```bash
DB_ROOT_PASSWORD=root123456      # MySQL root密码
DB_NAME=server_management        # 数据库名称
DB_USER=dbuser                   # 数据库用户
DB_PASSWORD=dbpassword           # 数据库密码
DB_PORT=3306                     # 数据库端口
```

### 应用配置
```bash
BACKEND_PORT=3000                # 后端端口
FRONTEND_PORT=80                 # 前端端口
JWT_SECRET=your_secret_here      # JWT密钥
```

### SSH配置
```bash
DEFAULT_SSH_USERNAME=root        # 默认SSH用户名
DEFAULT_SSH_PASSWORD=cao2002.    # 默认SSH密码
NEW_ROOT_PASSWORD=wjy520520      # 新的root密码
```

## 使用说明

### 添加单个设备

1. 点击"添加设备"按钮
2. 填写设备信息：
   - IP地址（必填）
   - SSH用户名（默认root）
   - SSH密码（默认cao2002.）
   - 激活时间（默认当前时间）
   - 有效期（默认一个月后）
   - 所在地区（下拉选择）
3. 可选操作：
   - 修改root密码（默认勾选）
   - 执行初始化脚本（默认勾选）

### 批量导入设备

1. 点击"批量导入"按钮
2. 配置通用设置（SSH信息、地区等）
3. 在文本框中粘贴IP地址列表（每行一个）
4. 点击提交开始批量导入

### Web SSH连接

1. 在设备列表中点击"SSH"按钮
2. 系统自动使用设备的SSH信息建立连接
3. 在Web终端中直接操作服务器

### Ping监控

1. 在设备列表中点击"Ping"按钮
2. 系统开始实时ping监控
3. 显示延迟、丢包率等统计信息
4. 支持重置统计和停止监控

### 脚本管理

1. 在"脚本管理"页面添加初始化脚本
2. 脚本支持完整的Bash语法
3. 系统会验证脚本安全性
4. 可在添加设备时选择执行的脚本

## 数据库结构

### single_ip_devices（设备表）
- `id` - 主键
- `ip_address` - IP地址
- `ssh_username` - SSH用户名
- `ssh_password` - SSH密码
- `activation_date` - 激活时间
- `expiration_date` - 到期时间
- `region` - 所在地区
- `status` - 设备状态
- `last_ping_latency` - 最新延迟
- `packet_loss_rate` - 丢包率

### regions（地区表）
- `id` - 主键
- `name` - 地区名称
- `display_name` - 显示名称
- `is_active` - 是否激活

### init_scripts（脚本表）
- `id` - 主键
- `name` - 脚本名称
- `description` - 脚本描述
- `script_content` - 脚本内容
- `is_active` - 是否激活

## API接口

### 设备管理
- `GET /api/devices` - 获取设备列表
- `POST /api/devices` - 添加设备
- `PUT /api/devices/:id` - 更新设备
- `DELETE /api/devices/:id` - 删除设备
- `POST /api/devices/batch` - 批量导入

### SSH管理
- `POST /api/ssh/connect` - 创建SSH连接
- `POST /api/ssh/execute` - 执行命令
- `POST /api/ssh/disconnect` - 断开连接
- `POST /api/ssh/test` - 测试连接

### Ping监控
- `POST /api/ping/start` - 开始监控
- `POST /api/ping/stop` - 停止监控
- `GET /api/ping/status/:id` - 获取状态
- `POST /api/ping/reset` - 重置统计

## 常见问题

### 1. SSH连接失败
- 检查IP地址是否正确
- 检查SSH服务是否启动
- 检查防火墙设置
- 确认SSH用户名密码正确

### 2. 数据库连接失败
- 检查MySQL服务状态
- 检查数据库配置信息
- 确认数据库权限设置

### 3. 容器无法启动
- 检查Docker服务状态
- 检查端口是否被占用
- 查看容器日志排查问题

### 4. 前端无法访问后端
- 检查网络连接
- 确认后端服务运行正常
- 检查CORS配置

## 开发指南

### 项目结构
```
.
├── backend/                 # 后端代码
│   ├── config/             # 配置文件
│   ├── routes/             # 路由定义
│   ├── utils/              # 工具函数
│   └── server.js           # 入口文件
├── frontend/               # 前端代码
│   ├── src/
│   │   ├── views/          # 页面组件
│   │   ├── components/     # 公共组件
│   │   ├── stores/         # 状态管理
│   │   ├── api/            # API接口
│   │   └── styles/         # 样式文件
│   └── public/             # 静态资源
├── docker-compose.yml      # Docker编排文件
└── README.md              # 项目文档
```

### 开发环境搭建

1. 安装依赖
2. 配置数据库
3. 启动后端服务
4. 启动前端开发服务器
5. 访问 http://localhost:5173

### 代码规范

- 使用ES6+语法
- 遵循Vue 3 Composition API规范
- 使用ESLint进行代码检查
- 组件采用单文件组件格式

## 部署建议

### 生产环境
- 使用HTTPS协议
- 配置防火墙规则
- 定期备份数据库
- 监控系统性能
- 设置日志轮转

### 安全建议
- 修改默认密码
- 限制SSH访问IP
- 定期更新依赖
- 启用访问日志
- 配置SSL证书

## 许可证

MIT License

## 支持

如有问题或建议，请提交Issue或联系开发团队。
