import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'server_management',
  charset: 'utf8mb4',
  timezone: '+08:00',
  acquireTimeout: 60000,
  timeout: 60000,
  reconnect: true
};

// 创建数据库连接池
const pool = mysql.createPool({
  ...dbConfig,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// 初始化数据库表
export async function initDatabase() {
  try {
    const connection = await pool.getConnection();
    
    // 创建单IP设备表
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS single_ip_devices (
        id INT AUTO_INCREMENT PRIMARY KEY,
        ip_address VARCHAR(15) NOT NULL UNIQUE,
        ssh_username VARCHAR(50) NOT NULL DEFAULT 'root',
        ssh_password VARCHAR(255) NOT NULL,
        activation_date DATETIME NOT NULL,
        expiration_date DATETIME NOT NULL,
        region VARCHAR(100) NOT NULL,
        status ENUM('online', 'offline', 'error', 'unknown') DEFAULT 'unknown',
        last_ping_latency DECIMAL(10,2) DEFAULT NULL,
        packet_loss_rate DECIMAL(5,2) DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_ip_address (ip_address),
        INDEX idx_region (region),
        INDEX idx_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 创建地区配置表
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS regions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        display_name VARCHAR(100) NOT NULL,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 创建初始化脚本表
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS init_scripts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        description TEXT,
        script_content LONGTEXT NOT NULL,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // 插入默认地区
    await connection.execute(`
      INSERT IGNORE INTO regions (name, display_name) VALUES
      ('beijing', '北京'),
      ('shanghai', '上海'),
      ('guangzhou', '广州'),
      ('shenzhen', '深圳'),
      ('hangzhou', '杭州'),
      ('chengdu', '成都'),
      ('hongkong', '香港'),
      ('singapore', '新加坡'),
      ('tokyo', '东京'),
      ('seoul', '首尔'),
      ('us-west', '美国西部'),
      ('us-east', '美国东部'),
      ('europe', '欧洲')
    `);

    // 插入默认初始化脚本
    await connection.execute(`
      INSERT IGNORE INTO init_scripts (name, description, script_content) VALUES
      ('basic_setup', '基础系统配置', '#!/bin/bash\\n\\n# 更新系统\\napt update && apt upgrade -y\\n\\n# 安装常用工具\\napt install -y curl wget vim htop net-tools\\n\\n# 设置时区\\ntimedatectl set-timezone Asia/Shanghai\\n\\necho "基础配置完成"'),
      ('security_setup', '安全配置', '#!/bin/bash\\n\\n# 禁用root SSH登录\\nsed -i \"s/#PermitRootLogin yes/PermitRootLogin no/g\" /etc/ssh/sshd_config\\n\\n# 修改SSH端口\\nsed -i \"s/#Port 22/Port 2222/g\" /etc/ssh/sshd_config\\n\\n# 重启SSH服务\\nsystemctl restart sshd\\n\\necho "安全配置完成"'),
      ('docker_install', 'Docker安装', '#!/bin/bash\\n\\n# 安装Docker\\ncurl -fsSL https://get.docker.com | sh\\n\\n# 启动Docker服务\\nsystemctl enable docker\\nsystemctl start docker\\n\\n# 安装Docker Compose\\ncurl -L \"https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)\" -o /usr/local/bin/docker-compose\\nchmod +x /usr/local/bin/docker-compose\\n\\necho \"Docker安装完成\"')
    `);

    connection.release();
    console.log('数据库初始化完成');
  } catch (error) {
    console.error('数据库初始化失败:', error);
    throw error;
  }
}

export default pool;
