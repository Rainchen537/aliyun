import express from 'express';
import { body, validationResult } from 'express-validator';
import db from '../config/database.js';

const router = express.Router();

// 获取所有脚本
router.get('/', async (req, res) => {
  try {
    const [scripts] = await db.execute(`
      SELECT * FROM init_scripts 
      WHERE is_active = TRUE 
      ORDER BY created_at DESC
    `);
    
    res.json({
      success: true,
      data: scripts
    });
  } catch (error) {
    console.error('获取脚本列表失败:', error);
    res.status(500).json({
      success: false,
      message: '获取脚本列表失败'
    });
  }
});

// 获取单个脚本
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const [scripts] = await db.execute(
      'SELECT * FROM init_scripts WHERE id = ?',
      [id]
    );
    
    if (scripts.length === 0) {
      return res.status(404).json({
        success: false,
        message: '脚本未找到'
      });
    }
    
    res.json({
      success: true,
      data: scripts[0]
    });
  } catch (error) {
    console.error('获取脚本详情失败:', error);
    res.status(500).json({
      success: false,
      message: '获取脚本详情失败'
    });
  }
});

// 添加新脚本
router.post('/', [
  body('name')
    .notEmpty()
    .withMessage('脚本名称不能为空')
    .isLength({ min: 1, max: 100 })
    .withMessage('脚本名称长度应在1-100字符之间'),
  body('script_content')
    .notEmpty()
    .withMessage('脚本内容不能为空'),
  body('description')
    .optional()
    .isLength({ max: 500 })
    .withMessage('描述长度不能超过500字符')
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

    const { name, description, script_content, is_active = true } = req.body;

    // 检查脚本名称是否已存在
    const [existingScript] = await db.execute(
      'SELECT id FROM init_scripts WHERE name = ?',
      [name]
    );

    if (existingScript.length > 0) {
      return res.status(400).json({
        success: false,
        message: '脚本名称已存在'
      });
    }

    const [result] = await db.execute(`
      INSERT INTO init_scripts (name, description, script_content, is_active)
      VALUES (?, ?, ?, ?)
    `, [name, description, script_content, is_active]);

    res.status(201).json({
      success: true,
      message: '脚本添加成功',
      data: { id: result.insertId }
    });

  } catch (error) {
    console.error('添加脚本失败:', error);
    res.status(500).json({
      success: false,
      message: '添加脚本失败'
    });
  }
});

// 更新脚本
router.put('/:id', [
  body('name').optional()
    .notEmpty()
    .withMessage('脚本名称不能为空')
    .isLength({ min: 1, max: 100 })
    .withMessage('脚本名称长度应在1-100字符之间'),
  body('script_content').optional()
    .notEmpty()
    .withMessage('脚本内容不能为空'),
  body('description').optional()
    .isLength({ max: 500 })
    .withMessage('描述长度不能超过500字符'),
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
      const [existingScript] = await db.execute(
        'SELECT id FROM init_scripts WHERE name = ? AND id != ?',
        [req.body.name, id]
      );

      if (existingScript.length > 0) {
        return res.status(400).json({
          success: false,
          message: '脚本名称已存在'
        });
      }
    }

    updateValues.push(id);

    const [result] = await db.execute(`
      UPDATE init_scripts 
      SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, updateValues);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: '脚本未找到'
      });
    }

    res.json({
      success: true,
      message: '脚本更新成功'
    });

  } catch (error) {
    console.error('更新脚本失败:', error);
    res.status(500).json({
      success: false,
      message: '更新脚本失败'
    });
  }
});

// 删除脚本
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const [result] = await db.execute(
      'DELETE FROM init_scripts WHERE id = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: '脚本未找到'
      });
    }

    res.json({
      success: true,
      message: '脚本删除成功'
    });

  } catch (error) {
    console.error('删除脚本失败:', error);
    res.status(500).json({
      success: false,
      message: '删除脚本失败'
    });
  }
});

// 测试脚本（在指定设备上执行）
router.post('/:id/test', [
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

    const { id } = req.params;
    const { device_id } = req.body;

    // 获取脚本内容
    const [scripts] = await db.execute(
      'SELECT * FROM init_scripts WHERE id = ?',
      [id]
    );

    if (scripts.length === 0) {
      return res.status(404).json({
        success: false,
        message: '脚本未找到'
      });
    }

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

    // 执行脚本测试（这里可以调用脚本执行函数）
    // 为了安全考虑，测试执行可能需要额外的权限验证
    
    res.json({
      success: true,
      message: '脚本测试请求已提交',
      data: {
        script_name: scripts[0].name,
        device_ip: devices[0].ip_address
      }
    });

  } catch (error) {
    console.error('脚本测试失败:', error);
    res.status(500).json({
      success: false,
      message: '脚本测试失败'
    });
  }
});

// 获取脚本执行历史（如果需要的话，可以创建一个执行历史表）
router.get('/:id/history', async (req, res) => {
  try {
    const { id } = req.params;
    
    // 这里可以查询脚本执行历史
    // 需要创建一个script_execution_history表来记录执行历史
    
    res.json({
      success: true,
      data: [],
      message: '执行历史功能待实现'
    });

  } catch (error) {
    console.error('获取脚本执行历史失败:', error);
    res.status(500).json({
      success: false,
      message: '获取脚本执行历史失败'
    });
  }
});

export default router;
