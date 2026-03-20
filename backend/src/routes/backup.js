const express = require('express');
const router = express.Router();
const archiver = require('archiver');
const unzipper = require('unzipper');
const fs = require('fs');
const path = require('path');
const auth = require('../middleware/auth');
const pool = require('../config/database');

// 导出备份
router.get('/export', auth, async (req, res) => {
  try {
    // 获取所有数据
    const [users] = await pool.query('SELECT id, username, email, created_at FROM users');
    const [categories] = await pool.query('SELECT * FROM categories');
    const [pdfs] = await pool.query('SELECT * FROM pdfs');
    const [aliases] = await pool.query('SELECT * FROM pdf_aliases');
    const [posts] = await pool.query('SELECT * FROM posts');

    const backupData = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      data: {
        users,
        categories,
        pdfs,
        aliases,
        posts
      }
    };

    // 创建临时文件
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFileName = `backup_${timestamp}.zip`;
    const backupPath = path.join(__dirname, '../../uploads', backupFileName);

    // 创建ZIP文件
    const output = fs.createWriteStream(backupPath);
    const archive = archiver('zip', { zlib: { level: 9 } });

    output.on('close', () => {
      res.download(backupPath, backupFileName, (err) => {
        if (err) console.error('下载错误:', err);
        // 删除临时文件
        fs.unlink(backupPath, (unlinkErr) => {
          if (unlinkErr) console.error('删除临时文件错误:', unlinkErr);
        });
      });
    });

    archive.on('error', (err) => {
      throw err;
    });

    archive.pipe(output);

    // 添加数据JSON
    archive.append(JSON.stringify(backupData, null, 2), { name: 'data.json' });

    // 添加PDF文件
    const pdfDir = path.join(__dirname, '../../uploads/pdfs');
    if (fs.existsSync(pdfDir)) {
      archive.directory(pdfDir, 'files');
    }

    archive.finalize();
  } catch (error) {
    console.error('导出备份错误:', error);
    res.status(500).json({
      success: false,
      message: '导出备份失败'
    });
  }
});

// 导入备份
router.post('/import', auth, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: '请选择备份文件'
      });
    }

    const backupPath = req.file.path;
    const extractPath = path.join(__dirname, '../../uploads/temp_import');

    // 创建临时目录
    if (!fs.existsSync(extractPath)) {
      fs.mkdirSync(extractPath, { recursive: true });
    }

    // 解压文件
    await new Promise((resolve, reject) => {
      fs.createReadStream(backupPath)
        .pipe(unzipper.Extract({ path: extractPath }))
        .on('close', resolve)
        .on('error', reject);
    });

    // 读取数据
    const dataPath = path.join(extractPath, 'data.json');
    if (!fs.existsSync(dataPath)) {
      return res.status(400).json({
        success: false,
        message: '无效的备份文件'
      });
    }

    const backupData = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

    // 开始事务
    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      // 清空现有数据（保留用户）
      await connection.query('DELETE FROM posts');
      await connection.query('DELETE FROM pdf_aliases');
      await connection.query('DELETE FROM pdfs');
      await connection.query('DELETE FROM categories');

      // 导入分类
      for (const category of backupData.data.categories) {
        await connection.query(
          'INSERT INTO categories (id, name, parent_id, sort_order, created_at) VALUES (?, ?, ?, ?, ?)',
          [category.id, category.name, category.parent_id, category.sort_order, category.created_at]
        );
      }

      // 导入PDF
      for (const pdf of backupData.data.pdfs) {
        await connection.query(
          'INSERT INTO pdfs (id, filename, original_name, file_path, file_size, category_id, user_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [pdf.id, pdf.filename, pdf.original_name, pdf.file_path, pdf.file_size, pdf.category_id, pdf.user_id, pdf.created_at, pdf.updated_at]
        );
      }

      // 导入别名
      for (const alias of backupData.data.aliases) {
        await connection.query(
          'INSERT INTO pdf_aliases (id, pdf_id, alias_name, created_at) VALUES (?, ?, ?, ?)',
          [alias.id, alias.pdf_id, alias.alias_name, alias.created_at]
        );
      }

      // 导入帖子
      for (const post of backupData.data.posts) {
        await connection.query(
          'INSERT INTO posts (id, user_id, title, content, pdf_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [post.id, post.user_id, post.title, post.content, post.pdf_id, post.created_at, post.updated_at]
        );
      }

      await connection.commit();

      // 复制PDF文件
      const sourceFiles = path.join(extractPath, 'files');
      const targetFiles = path.join(__dirname, '../../uploads/pdfs');
      if (fs.existsSync(sourceFiles)) {
        // 清空目标目录
        if (fs.existsSync(targetFiles)) {
          fs.rmSync(targetFiles, { recursive: true });
        }
        fs.cpSync(sourceFiles, targetFiles, { recursive: true });
      }

      // 清理临时文件
      fs.rmSync(extractPath, { recursive: true });
      fs.unlinkSync(backupPath);

      res.json({
        success: true,
        message: '导入成功',
        stats: {
          categories: backupData.data.categories.length,
          pdfs: backupData.data.pdfs.length,
          aliases: backupData.data.aliases.length,
          posts: backupData.data.posts.length
        }
      });
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('导入备份错误:', error);
    res.status(500).json({
      success: false,
      message: '导入备份失败: ' + error.message
    });
  }
});

// 需要配置multer处理上传
const multer = require('multer');
const upload = multer({ dest: path.join(__dirname, '../../uploads/temp') });

router.post('/import', auth, upload.single('file'), async (req, res, next) => {
  // 这里会被上面的路由覆盖，需要合并
});

module.exports = router;
