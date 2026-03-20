const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const db = require('../config/database');

// 获取帖子列表（公开，无需登录）
router.get('/list', (req, res) => {
  try {
    const { keyword, page = 1, pageSize = 20 } = req.query;
    const offset = (page - 1) * pageSize;

    let sql = `SELECT p.id, p.title, p.pdf_id, p.created_at, u.username as author_name, pdf.original_name as pdf_name
      FROM posts p LEFT JOIN users u ON p.user_id = u.id LEFT JOIN pdfs pdf ON p.pdf_id = pdf.id WHERE 1=1`;
    const params = [];

    if (keyword) {
      sql += ` AND (p.title LIKE ? OR p.content LIKE ?)`;
      params.push('%' + keyword + '%', '%' + keyword + '%');
    }

    sql += ` ORDER BY p.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(pageSize), parseInt(offset));

    const posts = db.prepare(sql).all(...params);

    let countSql = 'SELECT COUNT(*) as total FROM posts WHERE 1=1';
    const countParams = [];
    if (keyword) {
      countSql += ` WHERE title LIKE ? OR content LIKE ?`;
      countParams.push('%' + keyword + '%', '%' + keyword + '%');
    }
    const { total } = db.prepare(countSql).get(...countParams);

    res.json({ success: true, posts, pagination: { total, page: parseInt(page), pageSize: parseInt(pageSize) } });
  } catch (error) {
    res.status(500).json({ success: false, message: '获取帖子列表失败' });
  }
});

// 获取单个帖子详情（需要登录且有权限）
router.get('/:id', auth, (req, res) => {
  try {
    // 检查权限
    const user = db.prepare('SELECT role, vip_expire_at FROM users WHERE id = ?').get(req.user.id);
    const isVip = user.role === 'admin' || (user.vip_expire_at && new Date(user.vip_expire_at) > new Date());
    
    if (!isVip) {
      return res.status(403).json({ success: false, message: '您的会员已过期，请联系管理员续费' });
    }

    const post = db.prepare(`SELECT p.*, u.username as author_name, pdf.original_name as pdf_name
      FROM posts p LEFT JOIN users u ON p.user_id = u.id LEFT JOIN pdfs pdf ON p.pdf_id = pdf.id WHERE p.id = ?`).get(req.params.id);

    if (!post) return res.status(404).json({ success: false, message: '帖子不存在' });

    res.json({ success: true, post });
  } catch (error) {
    res.status(500).json({ success: false, message: '获取帖子失败' });
  }
});

// 创建帖子（需登录）
router.post('/create', auth, (req, res) => {
  try {
    const { title, content, pdfId } = req.body;
    if (!title) return res.status(400).json({ success: false, message: '标题不能为空' });
    const result = db.prepare('INSERT INTO posts (user_id, title, content, pdf_id) VALUES (?, ?, ?, ?)').run(req.user.id, title, content || '', pdfId || null);
    res.json({ success: true, message: '创建成功', post: { id: result.lastInsertRowid, title, content, pdfId } });
  } catch (error) {
    res.status(500).json({ success: false, message: '创建帖子失败' });
  }
});

// 更新帖子（需登录）
router.put('/:id', auth, (req, res) => {
  try {
    const { id } = req.params;
    const { title, content, pdfId } = req.body;
    const post = db.prepare('SELECT user_id FROM posts WHERE id = ?').get(id);
    if (!post) return res.status(404).json({ success: false, message: '帖子不存在' });
    if (post.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: '无权限修改此帖子' });
    }
    db.prepare('UPDATE posts SET title = ?, content = ?, pdf_id = ? WHERE id = ?').run(title, content || '', pdfId || null, id);
    res.json({ success: true, message: '更新成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: '更新帖子失败' });
  }
});

// 删除帖子（需登录）
router.delete('/:id', auth, (req, res) => {
  try {
    const { id } = req.params;
    const post = db.prepare('SELECT user_id FROM posts WHERE id = ?').get(id);
    if (!post) return res.status(404).json({ success: false, message: '帖子不存在' });
    if (post.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: '无权限删除此帖子' });
    }
    db.prepare('DELETE FROM posts WHERE id = ?').run(id);
    res.json({ success: true, message: '删除成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: '删除帖子失败' });
  }
});

module.exports = router;
