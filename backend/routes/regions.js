import express from 'express';
import { body, validationResult } from 'express-validator';
import db from '../config/database.js';

const router = express.Router();

// 获取所有地区
router.get('/', async (req, res) => {
  try {
    const [regions] = await db.execute(`
      SELECT * FROM regions 
      WHERE is_active = TRUE 
      ORDER BY display_name
    `);
    
    res.json({
      success: true,
      data: regions
    });
  } catch (error) {
    console.error('获取地区列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取地区列表失败'
    });
  }
});

// 获取单个地区
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const [regions] = await db.execute(
      'SELECT * FROM regions WHERE id = ?',
      [id]
    );
    
    if (regions.length === 0) {
      return res.status(404).json({
        success: false,
        message: '地区未找到'
      });
    }
    
    res.json({
      success: true,
      data: regions[0]
    });
  } catch (error) {
    console.error('获取地区详情失败:', error);
    res.status(500).json({
      success: false,
      message: '获取地区详情失败'
    });
  }
});

// 添加新地区
router.post('/', [
  body('name')
    .notEmpty()
    .withMessage('地区名称不能为空')
    .isLength({ min: 1, max: 100 })
    .withMessage('地区名称长度应在1-100字符之间'),
  body('display_name')
    .notEmpty()
    .withMessage('显示名称不能为空')
    .isLength({ min: 1, max: 100 })
    .withMessage('显示名称长度应在1-100字符之间')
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

    const { name, display_name, is_active = true } = req.body;

    // 检查地区名称是否已存在
    const [existingRegion] = await db.execute(
      'SELECT id FROM regions WHERE name = ?',
      [name]
    );

    if (existingRegion.length > 0) {
      return res.status(400).json({
        success: false,
        message: '地区名称已存在'
      });
    }

    const [result] = await db.execute(`
      INSERT INTO regions (name, display_name, is_active)
      VALUES (?, ?, ?)
    `, [name, display_name, is_active]);

    res.status(201).json({
      success: true,
      message: '地区添加成功',
      data: { id: result.insertId }
    });

  } catch (error) {
    console.error('添加地区失败:', error);
    res.status(500).json({
      success: false,
      message: '添加地区失败'
    });
  }
});

// 更新地区
router.put('/:id', [
  body('name').optional()
    .notEmpty()
    .withMessage('地区名称不能为空')
    .isLength({ min: 1, max: 100 })
    .withMessage('地区名称长度应在1-100字符之间'),
  body('display_name').optional()
    .notEmpty()
    .withMessage('显示名称不能为空')
    .isLength({ min: 1, max: 100 })
    .withMessage('显示名称长度应在1-100字符之间'),
  body('is_active').optional()
    .isBoolean()
    .withMessage('激活状态必须是布尔值')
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

    // 如果更新name字段，检查是否重复
    if (req.body.name) {
      const [existingRegion] = await db.execute(
        'SELECT id FROM regions WHERE name = ? AND id != ?',
        [req.body.name, id]
      );

      if (existingRegion.length > 0) {
        return res.status(400).json({
          success: false,
          message: '地区名称已存在'
        });
      }
    }

    updateValues.push(id);

    const [result] = await db.execute(`
      UPDATE regions 
      SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, updateValues);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: '地区未找到'
      });
    }

    res.json({
      success: true,
      message: '地区更新成功'
    });

  } catch (error) {
    console.error('更新地区失败:', error);
    res.status(500).json({
      success: false,
      message: '更新地区失败'
    });
  }
});

// 删除地区
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // 检查是否有设备使用此地区
    const [devices] = await db.execute(
      'SELECT COUNT(*) as count FROM single_ip_devices WHERE region = (SELECT name FROM regions WHERE id = ?)',
      [id]
    );

    if (devices[0].count > 0) {
      return res.status(400).json({
        success: false,
        message: '无法删除：仍有设备使用此地区'
      });
    }

    const [result] = await db.execute(
      'DELETE FROM regions WHERE id = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: '地区未找到'
      });
    }

    res.json({
      success: true,
      message: '地区删除成功'
    });

  } catch (error) {
    console.error('删除地区失败:', error);
    res.status(500).json({
      success: false,
      message: '删除地区失败'
    });
  }
});

// 获取地区使用统计
router.get('/:id/stats', async (req, res) => {
  try {
    const { id } = req.params;
    
    // 获取地区信息
    const [regions] = await db.execute(
      'SELECT * FROM regions WHERE id = ?',
      [id]
    );

    if (regions.length === 0) {
      return res.status(404).json({
        success: false,
        message: '地区未找到'
      });
    }

    // 获取使用统计
    const [stats] = await db.execute(`
      SELECT 
        COUNT(*) as total_devices,
        SUM(CASE WHEN status = 'online' THEN 1 ELSE 0 END) as online_devices,
        SUM(CASE WHEN status = 'offline' THEN 1 ELSE 0 END) as offline_devices,
        SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) as error_devices,
        AVG(last_ping_latency) as avg_latency,
        AVG(packet_loss_rate) as avg_packet_loss
      FROM single_ip_devices 
      WHERE region = ?
    `, [regions[0].name]);

    res.json({
      success: true,
      data: {
        region: regions[0],
        stats: stats[0]
      }
    });

  } catch (error) {
    console.error('获取地区统计失败:', error);
    res.status(500).json({
      success: false,
      message: '获取地区统计失败'
    });
  }
});

export default router;
