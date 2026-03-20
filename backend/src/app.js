const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const pdfRoutes = require('./routes/pdf');
const categoryRoutes = require('./routes/category');
const postRoutes = require('./routes/post');
const backupRoutes = require('./routes/backup');

const app = express();

// 中间件
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 静态文件服务
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// API路由
app.use('/api/auth', authRoutes);
app.use('/api/pdf', pdfRoutes);
app.use('/api/category', categoryRoutes);
app.use('/api/post', postRoutes);
app.use('/api/backup', backupRoutes);

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 错误处理
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || '服务器内部错误'
  });
});

const PORT = process.env.PORT || 3100;
app.listen(PORT, () => {
  console.log(`PDF Admin API 服务运行在端口 ${PORT}`);
});

module.exports = app;
