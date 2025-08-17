import express from 'express';
import { body, validationResult } from 'express-validator';
import db from '../config/database.js';
import { executeSSHCommand, changeRootPassword } from '../utils/ssh.js';
import { executeInitScript } from '../utils/scriptRunner.js';

const router = express.Router();

// 获取所有设备
router.get('/', async (req, res) => {
  try {
    const [devices] = await db.execute(`
      SELECT 
        d.*,
        r.display_name as region_display_name
      FROM single_ip_devices d
      LEFT JOIN regions r ON d.region = r.name
      ORDER BY d.created_at DESC
    `);
    
    res.json({
      success: true,
      data: devices
    });
  } catch (error) {
    console.error('获取设备列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取设备列表失败'
    });
  }
});

// 获取单个设备
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const [devices] = await db.execute(`
      SELECT 
        d.*,
        r.display_name as region_display_name
      FROM single_ip_devices d
      LEFT JOIN regions r ON d.region = r.name
      WHERE d.id = ?
    `, [id]);
    
    if (devices.length === 0) {
      return res.status(404).json({
        success: false,
        message: '设备未找到'
      });
    }
    
    res.json({
      success: true,
      data: devices[0]
    });
  } catch (error) {
    console.error('获取设备详情失败:', error);
    res.status(500).json({
      success: false,
      message: '获取设备详情失败'
    });
  }
});

// 添加单个设备
router.post('/', [
  body('ip_address')
    .isIP()
    .withMessage('请输入有效的IP地址'),
  body('ssh_username')
    .notEmpty()
    .withMessage('SSH用户名不能为空'),
  body('ssh_password')
    .notEmpty()
    .withMessage('SSH密码不能为空'),
  body('activation_date')
    .isISO8601()
    .withMessage('激活时间格式不正确'),
  body('expiration_date')
    .isISO8601()
    .withMessage('有效期格式不正确'),
  body('region')
    .notEmpty()
    .withMessage('地区不能为空')
], async (req, res) => {
  try {
    // 验证输入
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: '输入验证失败',
        errors: errors.array()
      });
    }

    const {
      ip_address,
      ssh_username,
      ssh_password,
      activation_date,
      expiration_date,
      region,
      change_root_password = true,
      execute_init_script = true,
      init_script_id = null
    } = req.body;

    // 检查IP是否已存在
    const [existingDevice] = await db.execute(
      'SELECT id FROM single_ip_devices WHERE ip_address = ?',
      [ip_address]
    );

    if (existingDevice.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'IP地址已存在'
      });
    }

    // 插入设备记录
    const [result] = await db.execute(`
      INSERT INTO single_ip_devices 
      (ip_address, ssh_username, ssh_password, activation_date, expiration_date, region)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [ip_address, ssh_username, ssh_password, activation_date, expiration_date, region]);

    const deviceId = result.insertId;

    // 异步执行SSH相关操作
    const sshOperations = async () => {
      try {
        // 修改root密码
        if (change_root_password) {
          console.log(`正在修改设备 ${ip_address} 的root密码...`);
          await changeRootPassword(ip_address, ssh_username, ssh_password);
          console.log(`设备 ${ip_address} root密码修改成功`);
        }

        // 执行初始化脚本
        if (execute_init_script && init_script_id) {
          console.log(`正在为设备 ${ip_address} 执行初始化脚本...`);
          await executeInitScript(deviceId, init_script_id);
          console.log(`设备 ${ip_address} 初始化脚本执行完成`);
        }

        // 更新设备状态为在线
        await db.execute(
          'UPDATE single_ip_devices SET status = ? WHERE id = ?',
          ['online', deviceId]
        );

      } catch (sshError) {
        console.error(`设备 ${ip_address} SSH操作失败:`, sshError);
        // 更新设备状态为错误
        await db.execute(
          'UPDATE single_ip_devices SET status = ? WHERE id = ?',
          ['error', deviceId]
        );
      }
    };

    // 在后台执行SSH操作
    sshOperations();

    res.status(201).json({
      success: true,
      message: '设备添加成功',
      data: { id: deviceId }
    });

  } catch (error) {
    console.error('添加设备失败:', error);
    res.status(500).json({
      success: false,
      message: '添加设备失败'
    });
  }
});

// 批量导入设备
router.post('/batch', [
  body('ip_list')
    .isArray({ min: 1 })
    .withMessage('IP列表不能为空'),
  body('ssh_username')
    .notEmpty()
    .withMessage('SSH用户名不能为空'),
  body('ssh_password')
    .notEmpty()
    .withMessage('SSH密码不能为空'),
  body('activation_date')
    .isISO8601()
    .withMessage('激活时间格式不正确'),
  body('expiration_date')
    .isISO8601()
    .withMessage('有效期格式不正确'),
  body('region')
    .notEmpty()
    .withMessage('地区不能为空')
], async (req, res) => {
  try {
    // 验证输入
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: '输入验证失败',
        errors: errors.array()
      });
    }

    const {
      ip_list,
      ssh_username,
      ssh_password,
      activation_date,
      expiration_date,
      region,
      change_root_password = true,
      execute_init_script = true,
      init_script_id = null
    } = req.body;

    const results = {
      success: [],
      failed: [],
      existing: []
    };

    for (const ip_address of ip_list) {
      try {
        // 验证IP格式
        const ipRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
        if (!ipRegex.test(ip_address)) {
          results.failed.push({ ip: ip_address, reason: 'IP格式不正确' });
          continue;
        }

        // 检查IP是否已存在
        const [existingDevice] = await db.execute(
          'SELECT id FROM single_ip_devices WHERE ip_address = ?',
          [ip_address]
        );

        if (existingDevice.length > 0) {
          results.existing.push(ip_address);
          continue;
        }

        // 插入设备记录
        const [result] = await db.execute(`
          INSERT INTO single_ip_devices 
          (ip_address, ssh_username, ssh_password, activation_date, expiration_date, region)
          VALUES (?, ?, ?, ?, ?, ?)
        `, [ip_address, ssh_username, ssh_password, activation_date, expiration_date, region]);

        const deviceId = result.insertId;
        results.success.push(ip_address);

        // 异步执行SSH相关操作
        const sshOperations = async () => {
          try {
            if (change_root_password) {
              await changeRootPassword(ip_address, ssh_username, ssh_password);
            }

            if (execute_init_script && init_script_id) {
              await executeInitScript(deviceId, init_script_id);
            }

            await db.execute(
              'UPDATE single_ip_devices SET status = ? WHERE id = ?',
              ['online', deviceId]
            );

          } catch (sshError) {
            console.error(`设备 ${ip_address} SSH操作失败:`, sshError);
            await db.execute(
              'UPDATE single_ip_devices SET status = ? WHERE id = ?',
              ['error', deviceId]
            );
          }
        };

        // 在后台执行SSH操作
        sshOperations();

      } catch (error) {
        console.error(`处理IP ${ip_address} 失败:`, error);
        results.failed.push({ ip: ip_address, reason: error.message });
      }
    }

    res.status(201).json({
      success: true,
      message: '批量导入完成',
      data: results
    });

  } catch (error) {
    console.error('批量导入设备失败:', error);
    res.status(500).json({
      success: false,
      message: '批量导入设备失败'
    });
  }
});

// 更新设备
router.put('/:id', [
  body('ssh_username').optional().notEmpty().withMessage('SSH用户名不能为空'),
  body('ssh_password').optional().notEmpty().withMessage('SSH密码不能为空'),
  body('activation_date').optional().isISO8601().withMessage('激活时间格式不正确'),
  body('expiration_date').optional().isISO8601().withMessage('有效期格式不正确'),
  body('region').optional().notEmpty().withMessage('地区不能为空')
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

    const { id } = req.params;
    const updateFields = [];
    const updateValues = [];

    // 动态构建更新语句
    Object.keys(req.body).forEach(key => {
      if (req.body[key] !== undefined) {
        updateFields.push(`${key} = ?`);
        updateValues.push(req.body[key]);
      }
    });

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: '没有提供要更新的字段'
      });
    }

    updateValues.push(id);

    const [result] = await db.execute(`
      UPDATE single_ip_devices 
      SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, updateValues);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: '设备未找到'
      });
    }

    res.json({
      success: true,
      message: '设备更新成功'
    });

  } catch (error) {
    console.error('更新设备失败:', error);
    res.status(500).json({
      success: false,
      message: '更新设备失败'
    });
  }
});

// 删除设备
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const [result] = await db.execute(
      'DELETE FROM single_ip_devices WHERE id = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: '设备未找到'
      });
    }

    res.json({
      success: true,
      message: '设备删除成功'
    });

  } catch (error) {
    console.error('删除设备失败:', error);
    res.status(500).json({
      success: false,
      message: '删除设备失败'
    });
  }
});

// 批量删除设备
router.delete('/batch', [
  body('ids')
    .isArray({ min: 1 })
    .withMessage('设备ID列表不能为空')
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

    const { ids } = req.body;
    const placeholders = ids.map(() => '?').join(',');
    
    const [result] = await db.execute(
      `DELETE FROM single_ip_devices WHERE id IN (${placeholders})`,
      ids
    );

    res.json({
      success: true,
      message: `成功删除 ${result.affectedRows} 台设备`
    });

  } catch (error) {
    console.error('批量删除设备失败:', error);
    res.status(500).json({
      success: false,
      message: '批量删除设备失败'
    });
  }
});

export default router;
