const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const auth = require('../middleware/auth');
const db = require('../config/database');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads/pdfs');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => file.mimetype === 'application/pdf' ? cb(null, true) : cb(new Error('只允许上传PDF文件'), false),
  limits: { fileSize: 100 * 1024 * 1024 }
});

// 获取PDF列表（公开，无需登录）
router.get('/list', (req, res) => {
  try {
    const { keyword, categoryId, page = 1, pageSize = 20 } = req.query;
    const offset = (page - 1) * pageSize;

    let sql = `SELECT p.id, p.filename, p.original_name, p.file_size, p.category_id, p.created_at, c.name as category_name,
      (SELECT GROUP_CONCAT(alias_name, '|||') FROM pdf_aliases WHERE pdf_id = p.id) as aliases
      FROM pdfs p LEFT JOIN categories c ON p.category_id = c.id WHERE 1=1`;
    const params = [];

    if (keyword) {
      sql += ` AND (p.original_name LIKE ? OR EXISTS (SELECT 1 FROM pdf_aliases WHERE pdf_id = p.id AND alias_name LIKE ?))`;
      params.push('%' + keyword + '%', '%' + keyword + '%');
    }
    if (categoryId) {
      sql += ` AND p.category_id = ?`;
      params.push(categoryId);
    }

    sql += ` ORDER BY p.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(pageSize), parseInt(offset));

    const pdfs = db.prepare(sql).all(...params);
    const processedPdfs = pdfs.map(pdf => ({ ...pdf, aliases: pdf.aliases ? pdf.aliases.split('|||') : [] }));

    let countSql = 'SELECT COUNT(*) as total FROM pdfs p WHERE 1=1';
    const countParams = [];
    if (keyword) {
      countSql += ` AND (p.original_name LIKE ? OR EXISTS (SELECT 1 FROM pdf_aliases WHERE pdf_id = p.id AND alias_name LIKE ?))`;
      countParams.push('%' + keyword + '%', '%' + keyword + '%');
    }
    if (categoryId) {
      countSql += ` AND p.category_id = ?`;
      countParams.push(categoryId);
    }
    const { total } = db.prepare(countSql).get(...countParams);

    res.json({ success: true, pdfs: processedPdfs, pagination: { total, page: parseInt(page), pageSize: parseInt(pageSize) } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: '获取列表失败' });
  }
});

// 获取单个PDF详情（需要登录且有权限）
router.get('/:id', auth, (req, res) => {
  try {
    // 检查权限
    const user = db.prepare('SELECT role, vip_expire_at FROM users WHERE id = ?').get(req.user.id);
    const isVip = user.role === 'admin' || (user.vip_expire_at && new Date(user.vip_expire_at) > new Date());
    
    if (!isVip) {
      return res.status(403).json({ success: false, message: '您的会员已过期，请联系管理员续费' });
    }

    const pdf = db.prepare(`SELECT p.*, c.name as category_name,
      (SELECT GROUP_CONCAT(alias_name, '|||') FROM pdf_aliases WHERE pdf_id = p.id) as aliases
      FROM pdfs p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = ?`).get(req.params.id);

    if (!pdf) return res.status(404).json({ success: false, message: 'PDF不存在' });

    res.json({ success: true, pdf: { ...pdf, aliases: pdf.aliases ? pdf.aliases.split('|||') : [] } });
  } catch (error) {
    res.status(500).json({ success: false, message: '获取详情失败' });
  }
});

// 上传PDF（需登录）
router.post('/upload', auth, upload.single('file'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: '请选择PDF文件' });
    const { categoryId, aliases } = req.body;
    const filePath = '/pdfs/' + req.file.filename;
    const result = db.prepare('INSERT INTO pdfs (filename, original_name, file_path, file_size, category_id, user_id) VALUES (?, ?, ?, ?, ?, ?)').run(req.file.filename, req.file.originalname, filePath, req.file.size, categoryId || null, req.user.id);
    const pdfId = result.lastInsertRowid;
    if (aliases) {
      const aliasList = typeof aliases === 'string' ? JSON.parse(aliases) : aliases;
      const insertAlias = db.prepare('INSERT INTO pdf_aliases (pdf_id, alias_name) VALUES (?, ?)');
      for (const alias of aliasList) if (alias.trim()) insertAlias.run(pdfId, alias.trim());
    }
    res.json({ success: true, message: '上传成功', pdf: { id: pdfId, filename: req.file.filename, originalName: req.file.originalname, filePath } });
  } catch (error) {
    res.status(500).json({ success: false, message: '上传失败' });
  }
});

// 更新PDF信息（需登录）
router.put('/:id', auth, (req, res) => {
  try {
    const { id } = req.params;
    const { originalName, categoryId, aliases } = req.body;
    db.prepare('UPDATE pdfs SET original_name = ?, category_id = ? WHERE id = ?').run(originalName, categoryId || null, id);
    if (aliases) {
      db.prepare('DELETE FROM pdf_aliases WHERE pdf_id = ?').run(id);
      const insertAlias = db.prepare('INSERT INTO pdf_aliases (pdf_id, alias_name) VALUES (?, ?)');
      for (const alias of aliases) if (alias.trim()) insertAlias.run(id, alias.trim());
    }
    res.json({ success: true, message: '更新成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: '更新失败' });
  }
});

// 删除PDF（需登录）
router.delete('/:id', auth, (req, res) => {
  try {
    const { id } = req.params;
    const pdf = db.prepare('SELECT file_path FROM pdfs WHERE id = ?').get(id);
    if (!pdf) return res.status(404).json({ success: false, message: '文件不存在' });
    const filePath = path.join(__dirname, '../../uploads', pdf.file_path);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    db.prepare('DELETE FROM pdfs WHERE id = ?').run(id);
    res.json({ success: true, message: '删除成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: '删除失败' });
  }
});

module.exports = router;
