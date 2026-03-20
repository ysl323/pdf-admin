const express = require('express');
const router = express.Router();
const multer = require('multer');
const archiver = require('archiver');
const unzipper = require('unzipper');
const fs = require('fs');
const path = require('path');
const auth = require('../middleware/auth');
const db = require('../config/database');

const upload = multer({ dest: path.join(__dirname, '../../uploads/temp') });

// 导出备份（需管理员权限）
router.get('/export', auth, (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: '无权限' });
    }
    
    const users = db.prepare('SELECT id, username, email, role, vip_expire_at, created_at FROM users').all();
    const categories = db.prepare('SELECT * FROM categories').all();
    const pdfs = db.prepare('SELECT * FROM pdfs').all();
    const aliases = db.prepare('SELECT * FROM pdf_aliases').all();
    const posts = db.prepare('SELECT * FROM posts').all();
    
    const backupData = { version: '1.1', exportedAt: new Date().toISOString(), data: { users, categories, pdfs, aliases, posts } };
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFileName = 'backup_' + timestamp + '.zip';
    const backupPath = path.join(__dirname, '../../uploads', backupFileName);
    const uploadsDir = path.join(__dirname, '../../uploads');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
    
    const output = fs.createWriteStream(backupPath);
    const archive = archiver('zip', { zlib: { level: 9 } });
    
    output.on('close', () => {
      res.download(backupPath, backupFileName, (err) => {
        if (err) console.error('下载错误:', err);
        fs.unlink(backupPath, (unlinkErr) => { if (unlinkErr) console.error('删除临时文件错误:', unlinkErr); });
      });
    });
    
    archive.on('error', (err) => { throw err; });
    archive.pipe(output);
    archive.append(JSON.stringify(backupData, null, 2), { name: 'data.json' });
    
    const pdfDir = path.join(__dirname, '../../uploads/pdfs');
    if (fs.existsSync(pdfDir)) archive.directory(pdfDir, 'files');
    
    archive.finalize();
  } catch (error) {
    res.status(500).json({ success: false, message: '导出备份失败' });
  }
});

// 导入备份（需管理员权限）
router.post('/import', auth, upload.single('file'), async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: '无权限' });
    }
    
    if (!req.file) return res.status(400).json({ success: false, message: '请选择备份文件' });
    
    const backupPath = req.file.path;
    const extractPath = path.join(__dirname, '../../uploads/temp_import');
    if (fs.existsSync(extractPath)) fs.rmSync(extractPath, { recursive: true });
    fs.mkdirSync(extractPath, { recursive: true });
    
    await new Promise((resolve, reject) => {
      fs.createReadStream(backupPath).pipe(unzipper.Extract({ path: extractPath })).on('close', resolve).on('error', reject);
    });
    
    const dataPath = path.join(extractPath, 'data.json');
    if (!fs.existsSync(dataPath)) return res.status(400).json({ success: false, message: '无效的备份文件' });
    
    const backupData = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
    
    db.exec('BEGIN TRANSACTION');
    try {
      db.prepare('DELETE FROM posts').run();
      db.prepare('DELETE FROM pdf_aliases').run();
      db.prepare('DELETE FROM pdfs').run();
      db.prepare('DELETE FROM categories').run();
      // 不删除用户，保留当前管理员
      
      const insertCategory = db.prepare('INSERT INTO categories (id, name, parent_id, sort_order, created_at) VALUES (?, ?, ?, ?, ?)');
      for (const c of backupData.data.categories) insertCategory.run(c.id, c.name, c.parent_id, c.sort_order, c.created_at);
      
      const insertPdf = db.prepare('INSERT INTO pdfs (id, filename, original_name, file_path, file_size, category_id, user_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
      for (const p of backupData.data.pdfs) insertPdf.run(p.id, p.filename, p.original_name, p.file_path, p.file_size, p.category_id, p.user_id, p.created_at, p.updated_at);
      
      const insertAlias = db.prepare('INSERT INTO pdf_aliases (id, pdf_id, alias_name, created_at) VALUES (?, ?, ?, ?)');
      for (const a of backupData.data.aliases) insertAlias.run(a.id, a.pdf_id, a.alias_name, a.created_at);
      
      const insertPost = db.prepare('INSERT INTO posts (id, user_id, title, content, pdf_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
      for (const p of backupData.data.posts) insertPost.run(p.id, p.user_id, p.title, p.content, p.pdf_id, p.created_at, p.updated_at);
      
      db.exec('COMMIT');
      
      const sourceFiles = path.join(extractPath, 'files');
      const targetFiles = path.join(__dirname, '../../uploads/pdfs');
      if (fs.existsSync(sourceFiles)) {
        if (fs.existsSync(targetFiles)) fs.rmSync(targetFiles, { recursive: true });
        fs.cpSync(sourceFiles, targetFiles, { recursive: true });
      }
      
      fs.rmSync(extractPath, { recursive: true });
      fs.unlinkSync(backupPath);
      
      res.json({ success: true, message: '导入成功', stats: { categories: backupData.data.categories.length, pdfs: backupData.data.pdfs.length, aliases: backupData.data.aliases.length, posts: backupData.data.posts.length } });
    } catch (err) { db.exec('ROLLBACK'); throw err; }
  } catch (error) {
    res.status(500).json({ success: false, message: '导入备份失败: ' + error.message });
  }
});

module.exports = router;
