import express from 'express';
import { body, validationResult } from 'express-validator';
import ping from 'ping';
import db from '../config/database.js';

const router = express.Router();

// 存储活动的ping监控会话
const activePingSessions = new Map();

// 开始ping监控
router.post('/start', [
  body('device_id')
    .isInt({ min: 1 })
    .withMessage('设备ID必须是正整数'),
  body('interval')
    .optional()
    .isInt({ min: 1000, max: 60000 })
    .withMessage('间隔时间必须在1000-60000毫秒之间')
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

    const { device_id, interval = 1000 } = req.body;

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
    const sessionId = `ping_${device_id}_${Date.now()}`;

    // 检查是否已有该设备的ping会话
    const existingSessionId = Array.from(activePingSessions.keys())
      .find(id => id.includes(`ping_${device_id}_`));
    
    if (existingSessionId) {
      return res.status(400).json({
        success: false,
        message: '该设备已有活动的ping监控会话'
      });
    }

    // 创建ping监控会话
    const pingSession = {
      deviceId: device_id,
      ipAddress: device.ip_address,
      interval,
      startTime: new Date(),
      stats: {
        sent: 0,
        received: 0,
        lost: 0,
        minLatency: null,
        maxLatency: null,
        avgLatency: null,
        totalLatency: 0
      },
      lastResults: [],
      intervalId: null
    };

    // 启动ping监控
    pingSession.intervalId = setInterval(async () => {
      try {
        const result = await ping.promise.probe(device.ip_address, {
          timeout: 5,
          extra: ['-c', '1']
        });

        pingSession.stats.sent++;
        
        if (result.alive) {
          pingSession.stats.received++;
          const latency = parseFloat(result.time);
          
          if (latency > 0) {
            pingSession.stats.totalLatency += latency;
            
            if (pingSession.stats.minLatency === null || latency < pingSession.stats.minLatency) {
              pingSession.stats.minLatency = latency;
            }
            
            if (pingSession.stats.maxLatency === null || latency > pingSession.stats.maxLatency) {
              pingSession.stats.maxLatency = latency;
            }
            
            pingSession.stats.avgLatency = pingSession.stats.totalLatency / pingSession.stats.received;
          }
        } else {
          pingSession.stats.lost++;
        }

        // 计算丢包率
        const packetLossRate = (pingSession.stats.lost / pingSession.stats.sent) * 100;

        // 保留最近10次结果
        pingSession.lastResults.push({
          timestamp: new Date(),
          alive: result.alive,
          latency: result.alive ? parseFloat(result.time) : null,
          packetLossRate
        });

        if (pingSession.lastResults.length > 10) {
          pingSession.lastResults.shift();
        }

        // 更新数据库中的延迟和丢包率
        await db.execute(`
          UPDATE single_ip_devices 
          SET 
            last_ping_latency = ?,
            packet_loss_rate = ?,
            status = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `, [
          result.alive ? parseFloat(result.time) : null,
          packetLossRate,
          result.alive ? 'online' : 'offline',
          device_id
        ]);

        // 通过Socket.io广播ping结果
        if (req.io) {
          req.io.emit('ping_result', {
            sessionId,
            deviceId: device_id,
            result: {
              timestamp: new Date(),
              alive: result.alive,
              latency: result.alive ? parseFloat(result.time) : null,
              stats: { ...pingSession.stats, packetLossRate }
            }
          });
        }

      } catch (pingError) {
        console.error(`Ping错误 (设备 ${device.ip_address}):`, pingError);
        
        pingSession.stats.sent++;
        pingSession.stats.lost++;
        
        const packetLossRate = (pingSession.stats.lost / pingSession.stats.sent) * 100;
        
        // 更新设备状态为错误
        await db.execute(`
          UPDATE single_ip_devices 
          SET 
            status = 'error',
            packet_loss_rate = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `, [packetLossRate, device_id]);

        if (req.io) {
          req.io.emit('ping_result', {
            sessionId,
            deviceId: device_id,
            result: {
              timestamp: new Date(),
              alive: false,
              latency: null,
              stats: { ...pingSession.stats, packetLossRate },
              error: pingError.message
            }
          });
        }
      }
    }, interval);

    // 存储会话
    activePingSessions.set(sessionId, pingSession);

    res.json({
      success: true,
      message: 'Ping监控已开始',
      data: {
        sessionId,
        device: {
          id: device.id,
          ip_address: device.ip_address
        },
        interval
      }
    });

  } catch (error) {
    console.error('启动ping监控失败:', error);
    res.status(500).json({
      success: false,
      message: '启动ping监控失败'
    });
  }
});

// 停止ping监控
router.post('/stop', [
  body('sessionId')
    .notEmpty()
    .withMessage('会话ID不能为空')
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

    const { sessionId } = req.body;

    const session = activePingSessions.get(sessionId);
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Ping监控会话不存在'
      });
    }

    // 停止定时器
    if (session.intervalId) {
      clearInterval(session.intervalId);
    }

    // 删除会话
    activePingSessions.delete(sessionId);

    res.json({
      success: true,
      message: 'Ping监控已停止',
      data: {
        sessionId,
        finalStats: session.stats
      }
    });

  } catch (error) {
    console.error('停止ping监控失败:', error);
    res.status(500).json({
      success: false,
      message: '停止ping监控失败'
    });
  }
});

// 获取ping监控状态
router.get('/status/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;

    const session = activePingSessions.get(sessionId);
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Ping监控会话不存在'
      });
    }

    // 计算丢包率
    const packetLossRate = session.stats.sent > 0 
      ? (session.stats.lost / session.stats.sent) * 100 
      : 0;

    res.json({
      success: true,
      data: {
        sessionId,
        deviceId: session.deviceId,
        ipAddress: session.ipAddress,
        startTime: session.startTime,
        interval: session.interval,
        stats: {
          ...session.stats,
          packetLossRate
        },
        lastResults: session.lastResults
      }
    });

  } catch (error) {
    console.error('获取ping状态失败:', error);
    res.status(500).json({
      success: false,
      message: '获取ping状态失败'
    });
  }
});

// 获取所有活动的ping会话
router.get('/sessions', (req, res) => {
  try {
    const sessions = Array.from(activePingSessions.entries()).map(([sessionId, session]) => {
      const packetLossRate = session.stats.sent > 0 
        ? (session.stats.lost / session.stats.sent) * 100 
        : 0;

      return {
        sessionId,
        deviceId: session.deviceId,
        ipAddress: session.ipAddress,
        startTime: session.startTime,
        interval: session.interval,
        stats: {
          ...session.stats,
          packetLossRate
        }
      };
    });

    res.json({
      success: true,
      data: sessions
    });

  } catch (error) {
    console.error('获取ping会话列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取ping会话列表失败'
    });
  }
});

// 重置ping统计
router.post('/reset', [
  body('sessionId')
    .notEmpty()
    .withMessage('会话ID不能为空')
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

    const { sessionId } = req.body;

    const session = activePingSessions.get(sessionId);
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Ping监控会话不存在'
      });
    }

    // 重置统计数据
    session.stats = {
      sent: 0,
      received: 0,
      lost: 0,
      minLatency: null,
      maxLatency: null,
      avgLatency: null,
      totalLatency: 0
    };
    session.lastResults = [];
    session.startTime = new Date();

    res.json({
      success: true,
      message: 'Ping统计已重置',
      data: {
        sessionId,
        stats: session.stats
      }
    });

  } catch (error) {
    console.error('重置ping统计失败:', error);
    res.status(500).json({
      success: false,
      message: '重置ping统计失败'
    });
  }
});

// 单次ping测试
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
      const result = await ping.promise.probe(device.ip_address, {
        timeout: 5,
        extra: ['-c', '1']
      });

      // 更新设备状态
      await db.execute(`
        UPDATE single_ip_devices 
        SET 
          last_ping_latency = ?,
          status = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [
        result.alive ? parseFloat(result.time) : null,
        result.alive ? 'online' : 'offline',
        device_id
      ]);

      res.json({
        success: true,
        message: 'Ping测试完成',
        data: {
          device: {
            id: device.id,
            ip_address: device.ip_address
          },
          result: {
            alive: result.alive,
            latency: result.alive ? parseFloat(result.time) : null,
            timestamp: new Date()
          }
        }
      });

    } catch (pingError) {
      console.error('Ping测试失败:', pingError);
      
      await db.execute(`
        UPDATE single_ip_devices 
        SET status = 'error', updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [device_id]);

      res.status(500).json({
        success: false,
        message: 'Ping测试失败',
        error: pingError.message
      });
    }

  } catch (error) {
    console.error('Ping测试失败:', error);
    res.status(500).json({
      success: false,
      message: 'Ping测试失败'
    });
  }
});

// 清理过期的ping会话
function cleanupExpiredPingSessions() {
  const now = new Date();
  const maxAge = 60 * 60 * 1000; // 1小时

  for (const [sessionId, session] of activePingSessions.entries()) {
    if (now - session.startTime > maxAge) {
      if (session.intervalId) {
        clearInterval(session.intervalId);
      }
      activePingSessions.delete(sessionId);
      console.log(`已清理过期ping会话: ${sessionId}`);
    }
  }
}

// 每10分钟清理一次过期会话
setInterval(cleanupExpiredPingSessions, 10 * 60 * 1000);

// 优雅关闭时清理所有会话
process.on('SIGTERM', () => {
  console.log('正在关闭所有ping监控会话...');
  for (const [sessionId, session] of activePingSessions.entries()) {
    if (session.intervalId) {
      clearInterval(session.intervalId);
    }
  }
  activePingSessions.clear();
});

export default router;
