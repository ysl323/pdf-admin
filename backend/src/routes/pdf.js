const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const auth = require('../middleware/auth');
const pool = require('../config/database');

// 配置文件上传
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads/pdfs');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('只允许上传PDF文件'), false);
    }
  },
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB限制
});

// 上传PDF
router.post('/upload', auth, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: '请选择PDF文件'
      });
    }

    const { categoryId, aliases } = req.body;
    const filePath = `/pdfs/${req.file.filename}`;

    // 保存PDF记录
    const [result] = await pool.query(
      'INSERT INTO pdfs (filename, original_name, file_path, file_size, category_id, user_id) VALUES (?, ?, ?, ?, ?, ?)',
      [req.file.filename, req.file.originalname, filePath, req.file.size, categoryId || null, req.user.id]
    );

    const pdfId = result.insertId;

    // 保存别名
    if (aliases) {
      const aliasList = typeof aliases === 'string' ? JSON.parse(aliases) : aliases;
      for (const alias of aliasList) {
        if (alias.trim()) {
          await pool.query(
            'INSERT INTO pdf_aliases (pdf_id, alias_name) VALUES (?, ?)',
            [pdfId, alias.trim()]
          );
        }
      }
    }

    res.json({
      success: true,
      message: '上传成功',
      pdf: {
        id: pdfId,
        filename: req.file.filename,
        originalName: req.file.originalname,
        filePath
      }
    });
  } catch (error) {
    console.error('上传错误:', error);
    res.status(500).json({
      success: false,
      message: '上传失败'
    });
  }
});

// 获取PDF列表
router.get('/list', auth, async (req, res) => {
  try {
    const { keyword, categoryId, page = 1, pageSize = 20 } = req.query;
    const offset = (page - 1) * pageSize;

    let sql = `
      SELECT p.*, c.name as category_name,
        (SELECT GROUP_CONCAT(alias_name SEPARATOR '|||') FROM pdf_aliases WHERE pdf_id = p.id) as aliases
      FROM pdfs p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE 1=1
    `;
    const params = [];

    if (keyword) {
      sql += ` AND (p.original_name LIKE ? OR EXISTS (SELECT 1 FROM pdf_aliases WHERE pdf_id = p.id AND alias_name LIKE ?))`;
      params.push(`%${keyword}%`, `%${keyword}%`);
    }

    if (categoryId) {
      sql += ` AND p.category_id = ?`;
      params.push(categoryId);
    }

    sql += ` ORDER BY p.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(pageSize), parseInt(offset));

    const [pdfs] = await pool.query(sql, params);

    // 处理别名
    const processedPdfs = pdfs.map(pdf => ({
      ...pdf,
      aliases: pdf.aliases ? pdf.aliases.split('|||') : []
    }));

    // 获取总数
    let countSql = 'SELECT COUNT(*) as total FROM pdfs p WHERE 1=1';
    const countParams = [];
    if (keyword) {
      countSql += ` AND (p.original_name LIKE ? OR EXISTS (SELECT 1 FROM pdf_aliases WHERE pdf_id = p.id AND alias_name LIKE ?))`;
      countParams.push(`%${keyword}%`, `%${keyword}%`);
    }
    if (categoryId) {
      countSql += ` AND p.category_id = ?`;
      countParams.push(categoryId);
    }
    const [[{ total }]] = await pool.query(countSql, countParams);

    res.json({
      success: true,
      pdfs: processedPdfs,
      pagination: {
        total,
        page: parseInt(page),
        pageSize: parseInt(pageSize)
      }
    });
  } catch (error) {
    console.error('获取列表错误:', error);
    res.status(500).json({
      success: false,
      message: '获取列表失败'
    });
  }
});

// 更新PDF信息
router.put('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { originalName, categoryId, aliases } = req.body;

    await pool.query(
      'UPDATE pdfs SET original_name = ?, category_id = ? WHERE id = ?',
      [originalName, categoryId || null, id]
    );

    // 更新别名
    if (aliases) {
      await pool.query('DELETE FROM pdf_aliases WHERE pdf_id = ?', [id]);
      for (const alias of aliases) {
        if (alias.trim()) {
          await pool.query(
            'INSERT INTO pdf_aliases (pdf_id, alias_name) VALUES (?, ?)',
            [id, alias.trim()]
          );
        }
      }
    }

    res.json({
      success: true,
      message: '更新成功'
    });
  } catch (error) {
    console.error('更新错误:', error);
    res.status(500).json({
      success: false,
      message: '更新失败'
    });
  }
});

// 删除PDF
router.delete('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;

    // 获取文件路径
    const [pdfs] = await pool.query('SELECT file_path FROM pdfs WHERE id = ?', [id]);
    if (pdfs.length === 0) {
      return res.status(404).json({
        success: false,
        message: '文件不存在'
      });
    }

    // 删除物理文件
    const filePath = path.join(__dirname, '../../uploads', pdfs[0].file_path);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    // 删除数据库记录（别名会级联删除）
    await pool.query('DELETE FROM pdfs WHERE id = ?', [id]);

    res.json({
      success: true,
      message: '删除成功'
    });
  } catch (error) {
    console.error('删除错误:', error);
    res.status(500).json({
      success: false,
      message: '删除失败'
    });
  }
});

// 获取单个PDF详情
router.get('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;

    const [pdfs] = await pool.query(`
      SELECT p.*, c.name as category_name,
        (SELECT GROUP_CONCAT(alias_name SEPARATOR '|||') FROM pdf_aliases WHERE pdf_id = p.id) as aliases
      FROM pdfs p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.id = ?
    `, [id]);

    if (pdfs.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'PDF不存在'
      });
    }

    const pdf = {
      ...pdfs[0],
      aliases: pdfs[0].aliases ? pdfs[0].aliases.split('|||') : []
    };

    res.json({
      success: true,
      pdf
    });
  } catch (error) {
    console.error('获取详情错误:', error);
    res.status(500).json({
      success: false,
      message: '获取详情失败'
    });
  }
});

module.exports = router;
