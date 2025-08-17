import express from 'express';
import { body, validationResult } from 'express-validator';
import db from '../config/database.js';
import { createSSHConnection, executeSSHCommand } from '../utils/ssh.js';

const router = express.Router();

// 存储活动的SSH连接
const activeConnections = new Map();

// 创建SSH连接
router.post('/connect', [
  body('device_id')
    .isInt({ min: 1 })
    .withMessage('设备ID必须是正整数')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: '输入验证失败',
        errors: errors.array()
      });
    }

    const { device_id } = req.body;

    // 获取设备信息
    const [devices] = await db.execute(
      'SELECT * FROM single_ip_devices WHERE id = ?',
      [device_id]
    );

    if (devices.length === 0) {
      return res.status(404).json({
        success: false,
        message: '设备未找到'
      });
    }

    const device = devices[0];
    const connectionId = `${device_id}_${Date.now()}`;

    try {
      // 创建SSH连接
      const ssh = await createSSHConnection({
        host: device.ip_address,
        username: device.ssh_username,
        password: device.ssh_password
      });

      // 存储连接
      activeConnections.set(connectionId, {
        ssh,
        device,
        createdAt: new Date()
      });

      res.json({
        success: true,
        message: 'SSH连接创建成功',
        data: {
          connectionId,
          device: {
            id: device.id,
            ip_address: device.ip_address,
            ssh_username: device.ssh_username
          }
        }
      });

    } catch (sshError) {
      console.error('SSH连接失败:', sshError);
      res.status(500).json({
        success: false,
        message: 'SSH连接失败',
        error: sshError.message
      });
    }

  } catch (error) {
    console.error('创建SSH连接失败:', error);
    res.status(500).json({
      success: false,
      message: '创建SSH连接失败'
    });
  }
});

// 执行SSH命令
router.post('/execute', [
  body('connectionId')
    .notEmpty()
    .withMessage('连接ID不能为空'),
  body('command')
    .notEmpty()
    .withMessage('命令不能为空')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: '输入验证失败',
        errors: errors.array()
      });
    }

    const { connectionId, command } = req.body;

    // 获取连接
    const connection = activeConnections.get(connectionId);
    if (!connection) {
      return res.status(404).json({
        success: false,
        message: 'SSH连接不存在或已过期'
      });
    }

    try {
      // 执行命令
      const result = await connection.ssh.execCommand(command, {
        options: { pty: true }
      });

      res.json({
        success: true,
        data: {
          stdout: result.stdout,
          stderr: result.stderr,
          code: result.code,
          signal: result.signal
        }
      });

    } catch (execError) {
      console.error('命令执行失败:', execError);
      res.status(500).json({
        success: false,
        message: '命令执行失败',
        error: execError.message
      });
    }

  } catch (error) {
    console.error('执行SSH命令失败:', error);
    res.status(500).json({
      success: false,
      message: '执行SSH命令失败'
    });
  }
});

// 关闭SSH连接
router.post('/disconnect', [
  body('connectionId')
    .notEmpty()
    .withMessage('连接ID不能为空')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: '输入验证失败',
        errors: errors.array()
      });
    }

    const { connectionId } = req.body;

    // 获取连接
    const connection = activeConnections.get(connectionId);
    if (!connection) {
      return res.status(404).json({
        success: false,
        message: 'SSH连接不存在'
      });
    }

    try {
      // 关闭SSH连接
      connection.ssh.dispose();
      
      // 从映射中删除连接
      activeConnections.delete(connectionId);

      res.json({
        success: true,
        message: 'SSH连接已关闭'
      });

    } catch (disconnectError) {
      console.error('关闭SSH连接失败:', disconnectError);
      res.status(500).json({
        success: false,
        message: '关闭SSH连接失败',
        error: disconnectError.message
      });
    }

  } catch (error) {
    console.error('断开SSH连接失败:', error);
    res.status(500).json({
      success: false,
      message: '断开SSH连接失败'
    });
  }
});

// 获取活动连接列表
router.get('/connections', (req, res) => {
  try {
    const connections = Array.from(activeConnections.entries()).map(([id, conn]) => ({
      connectionId: id,
      device: {
        id: conn.device.id,
        ip_address: conn.device.ip_address,
        ssh_username: conn.device.ssh_username
      },
      createdAt: conn.createdAt
    }));

    res.json({
      success: true,
      data: connections
    });

  } catch (error) {
    console.error('获取连接列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取连接列表失败'
    });
  }
});

// 测试设备SSH连接
router.post('/test', [
  body('device_id')
    .isInt({ min: 1 })
    .withMessage('设备ID必须是正整数')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: '输入验证失败',
        errors: errors.array()
      });
    }

    const { device_id } = req.body;

    // 获取设备信息
    const [devices] = await db.execute(
      'SELECT * FROM single_ip_devices WHERE id = ?',
      [device_id]
    );

    if (devices.length === 0) {
      return res.status(404).json({
        success: false,
        message: '设备未找到'
      });
    }

    const device = devices[0];

    try {
      // 创建临时SSH连接进行测试
      const ssh = await createSSHConnection({
        host: device.ip_address,
        username: device.ssh_username,
        password: device.ssh_password
      });

      // 执行简单的测试命令
      const result = await ssh.execCommand('echo "SSH连接测试成功" && whoami');
      
      // 关闭连接
      ssh.dispose();

      // 更新设备状态
      await db.execute(
        'UPDATE single_ip_devices SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        ['online', device_id]
      );

      res.json({
        success: true,
        message: 'SSH连接测试成功',
        data: {
          output: result.stdout,
          code: result.code
        }
      });

    } catch (sshError) {
      console.error('SSH连接测试失败:', sshError);
      
      // 更新设备状态为错误
      await db.execute(
        'UPDATE single_ip_devices SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        ['error', device_id]
      );

      res.status(500).json({
        success: false,
        message: 'SSH连接测试失败',
        error: sshError.message
      });
    }

  } catch (error) {
    console.error('SSH连接测试失败:', error);
    res.status(500).json({
      success: false,
      message: 'SSH连接测试失败'
    });
  }
});

// 清理过期的连接（定期清理任务）
function cleanupExpiredConnections() {
  const now = new Date();
  const maxAge = 30 * 60 * 1000; // 30分钟

  for (const [connectionId, connection] of activeConnections.entries()) {
    if (now - connection.createdAt > maxAge) {
      try {
        connection.ssh.dispose();
        activeConnections.delete(connectionId);
        console.log(`已清理过期SSH连接: ${connectionId}`);
      } catch (error) {
        console.error(`清理SSH连接失败: ${connectionId}`, error);
      }
    }
  }
}

// 每5分钟清理一次过期连接
setInterval(cleanupExpiredConnections, 5 * 60 * 1000);

// 优雅关闭时清理所有连接
process.on('SIGTERM', () => {
  console.log('正在关闭所有SSH连接...');
  for (const [connectionId, connection] of activeConnections.entries()) {
    try {
      connection.ssh.dispose();
    } catch (error) {
      console.error(`关闭SSH连接失败: ${connectionId}`, error);
    }
  }
  activeConnections.clear();
});

export default router;
