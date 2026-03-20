const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const pool = require('../config/database');

// 获取帖子列表
router.get('/list', auth, async (req, res) => {
  try {
    const { keyword, page = 1, pageSize = 20 } = req.query;
    const offset = (page - 1) * pageSize;

    let sql = `
      SELECT p.*, u.username as author_name,
        pdf.original_name as pdf_name
      FROM posts p
      LEFT JOIN users u ON p.user_id = u.id
      LEFT JOIN pdfs pdf ON p.pdf_id = pdf.id
      WHERE 1=1
    `;
    const params = [];

    if (keyword) {
      sql += ` AND (p.title LIKE ? OR p.content LIKE ?)`;
      params.push(`%${keyword}%`, `%${keyword}%`);
    }

    sql += ` ORDER BY p.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(pageSize), parseInt(offset));

    const [posts] = await pool.query(sql, params);

    // 获取总数
    let countSql = 'SELECT COUNT(*) as total FROM posts WHERE 1=1';
    const countParams = [];
    if (keyword) {
      countSql += ` WHERE title LIKE ? OR content LIKE ?`;
      countParams.push(`%${keyword}%`, `%${keyword}%`);
    }
    const [[{ total }]] = await pool.query(countSql, countParams);

    res.json({
      success: true,
      posts,
      pagination: {
        total,
        page: parseInt(page),
        pageSize: parseInt(pageSize)
      }
    });
  } catch (error) {
    console.error('获取帖子列表错误:', error);
    res.status(500).json({
      success: false,
      message: '获取帖子列表失败'
    });
  }
});

// 获取单个帖子
router.get('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;

    const [posts] = await pool.query(`
      SELECT p.*, u.username as author_name,
        pdf.original_name as pdf_name
      FROM posts p
      LEFT JOIN users u ON p.user_id = u.id
      LEFT JOIN pdfs pdf ON p.pdf_id = pdf.id
      WHERE p.id = ?
    `, [id]);

    if (posts.length === 0) {
      return res.status(404).json({
        success: false,
        message: '帖子不存在'
      });
    }

    res.json({
      success: true,
      post: posts[0]
    });
  } catch (error) {
    console.error('获取帖子错误:', error);
    res.status(500).json({
      success: false,
      message: '获取帖子失败'
    });
  }
});

// 创建帖子
router.post('/create', auth, async (req, res) => {
  try {
    const { title, content, pdfId } = req.body;

    if (!title) {
      return res.status(400).json({
        success: false,
        message: '标题不能为空'
      });
    }

    const [result] = await pool.query(
      'INSERT INTO posts (user_id, title, content, pdf_id) VALUES (?, ?, ?, ?)',
      [req.user.id, title, content || '', pdfId || null]
    );

    res.json({
      success: true,
      message: '创建成功',
      post: {
        id: result.insertId,
        title,
        content,
        pdfId
      }
    });
  } catch (error) {
    console.error('创建帖子错误:', error);
    res.status(500).json({
      success: false,
      message: '创建帖子失败'
    });
  }
});

// 更新帖子
router.put('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, content, pdfId } = req.body;

    // 检查是否是作者
    const [posts] = await pool.query('SELECT user_id FROM posts WHERE id = ?', [id]);
    if (posts.length === 0) {
      return res.status(404).json({
        success: false,
        message: '帖子不存在'
      });
    }

    if (posts[0].user_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: '无权限修改此帖子'
      });
    }

    await pool.query(
      'UPDATE posts SET title = ?, content = ?, pdf_id = ? WHERE id = ?',
      [title, content || '', pdfId || null, id]
    );

    res.json({
      success: true,
      message: '更新成功'
    });
  } catch (error) {
    console.error('更新帖子错误:', error);
    res.status(500).json({
      success: false,
      message: '更新帖子失败'
    });
  }
});

// 删除帖子
router.delete('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;

    // 检查是否是作者
    const [posts] = await pool.query('SELECT user_id FROM posts WHERE id = ?', [id]);
    if (posts.length === 0) {
      return res.status(404).json({
        success: false,
        message: '帖子不存在'
      });
    }

    if (posts[0].user_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: '无权限删除此帖子'
      });
    }

    await pool.query('DELETE FROM posts WHERE id = ?', [id]);

    res.json({
      success: true,
      message: '删除成功'
    });
  } catch (error) {
    console.error('删除帖子错误:', error);
    res.status(500).json({
      success: false,
      message: '删除帖子失败'
    });
  }
});

module.exports = router;
