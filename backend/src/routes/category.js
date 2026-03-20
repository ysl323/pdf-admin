const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const pool = require('../config/database');

// 获取分类列表
router.get('/list', auth, async (req, res) => {
  try {
    const [categories] = await pool.query(`
      SELECT c.*, 
        (SELECT COUNT(*) FROM pdfs WHERE category_id = c.id) as pdf_count,
        (SELECT name FROM categories WHERE id = c.parent_id) as parent_name
      FROM categories c
      ORDER BY c.sort_order, c.id
    `);

    res.json({
      success: true,
      categories
    });
  } catch (error) {
    console.error('获取分类错误:', error);
    res.status(500).json({
      success: false,
      message: '获取分类失败'
    });
  }
});

// 创建分类
router.post('/create', auth, async (req, res) => {
  try {
    const { name, parentId, sortOrder = 0 } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: '分类名称不能为空'
      });
    }

    const [result] = await pool.query(
      'INSERT INTO categories (name, parent_id, sort_order) VALUES (?, ?, ?)',
      [name, parentId || null, sortOrder]
    );

    res.json({
      success: true,
      message: '创建成功',
      category: {
        id: result.insertId,
        name,
        parentId,
        sortOrder
      }
    });
  } catch (error) {
    console.error('创建分类错误:', error);
    res.status(500).json({
      success: false,
      message: '创建分类失败'
    });
  }
});

// 更新分类
router.put('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, parentId, sortOrder } = req.body;

    await pool.query(
      'UPDATE categories SET name = ?, parent_id = ?, sort_order = ? WHERE id = ?',
      [name, parentId || null, sortOrder || 0, id]
    );

    res.json({
      success: true,
      message: '更新成功'
    });
  } catch (error) {
    console.error('更新分类错误:', error);
    res.status(500).json({
      success: false,
      message: '更新分类失败'
    });
  }
});

// 删除分类
router.delete('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;

    // 检查是否有子分类
    const [children] = await pool.query(
      'SELECT id FROM categories WHERE parent_id = ?',
      [id]
    );

    if (children.length > 0) {
      return res.status(400).json({
        success: false,
        message: '该分类下有子分类，无法删除'
      });
    }

    await pool.query('DELETE FROM categories WHERE id = ?', [id]);

    res.json({
      success: true,
      message: '删除成功'
    });
  } catch (error) {
    console.error('删除分类错误:', error);
    res.status(500).json({
      success: false,
      message: '删除分类失败'
    });
  }
});

module.exports = router;
