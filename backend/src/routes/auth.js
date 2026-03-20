const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const auth = require('../middleware/auth');
const db = require('../config/database');

// 登录
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, message: '请输入用户名和密码' });
    }
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    if (!user) {
      return res.status(401).json({ success: false, message: '用户名或密码错误' });
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: '用户名或密码错误' });
    }
    const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
    res.json({ 
      success: true, 
      token, 
      user: { id: user.id, username: user.username, email: user.email, role: user.role, vip_expire_at: user.vip_expire_at } 
    });
  } catch (error) {
    res.status(500).json({ success: false, message: '登录失败' });
  }
});

// 注册
router.post('/register', async (req, res) => {
  try {
    const { username, password, email } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, message: '请输入用户名和密码' });
    }
    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existing) {
      return res.status(400).json({ success: false, message: '用户名已存在' });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = db.prepare('INSERT INTO users (username, password, email, role) VALUES (?, ?, ?, ?)').run(username, hashedPassword, email || null, 'user');
    res.json({ success: true, message: '注册成功，请联系管理员开通权限' });
  } catch (error) {
    res.status(500).json({ success: false, message: '注册失败' });
  }
});

// 获取当前用户信息
router.get('/me', auth, (req, res) => {
  try {
    const user = db.prepare('SELECT id, username, email, role, vip_expire_at, created_at FROM users WHERE id = ?').get(req.user.id);
    if (!user) return res.status(404).json({ success: false, message: '用户不存在' });
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: '获取用户信息失败' });
  }
});

// 检查会员权限
router.get('/check-vip', auth, (req, res) => {
  try {
    const user = db.prepare('SELECT role, vip_expire_at FROM users WHERE id = ?').get(req.user.id);
    if (!user) return res.status(404).json({ success: false, message: '用户不存在' });
    
    const isVip = user.role === 'admin' || (user.vip_expire_at && new Date(user.vip_expire_at) > new Date());
    res.json({ success: true, isVip, vip_expire_at: user.vip_expire_at });
  } catch (error) {
    res.status(500).json({ success: false, message: '检查权限失败' });
  }
});

// 修改密码
router.put('/password', auth, async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) {
      return res.status(400).json({ success: false, message: '请输入旧密码和新密码' });
    }
    const user = db.prepare('SELECT password FROM users WHERE id = ?').get(req.user.id);
    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) return res.status(401).json({ success: false, message: '旧密码错误' });
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashedPassword, req.user.id);
    res.json({ success: true, message: '密码修改成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: '修改密码失败' });
  }
});

// ===== 管理员接口 =====

// 获取用户列表
router.get('/users', auth, (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: '无权限' });
    }
    const users = db.prepare('SELECT id, username, email, role, vip_expire_at, created_at FROM users ORDER BY id DESC').all();
    res.json({ success: true, users });
  } catch (error) {
    res.status(500).json({ success: false, message: '获取用户列表失败' });
  }
});

// 设置用户会员有效期
router.put('/users/:id/vip', auth, (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: '无权限' });
    }
    const { id } = req.params;
    const { days } = req.body;
    
    let vipExpireAt = null;
    if (days && days > 0) {
      const expireDate = new Date();
      expireDate.setDate(expireDate.getDate() + days);
      vipExpireAt = expireDate.toISOString();
    }
    
    db.prepare('UPDATE users SET vip_expire_at = ? WHERE id = ?').run(vipExpireAt, id);
    res.json({ success: true, message: '设置成功', vip_expire_at: vipExpireAt });
  } catch (error) {
    res.status(500).json({ success: false, message: '设置失败' });
  }
});

// 删除用户
router.delete('/users/:id', auth, (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: '无权限' });
    }
    const { id } = req.params;
    if (parseInt(id) === req.user.id) {
      return res.status(400).json({ success: false, message: '不能删除自己' });
    }
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    res.json({ success: true, message: '删除成功' });
  } catch (error) {
    res.status(500).json({ success: false, message: '删除失败' });
  }
});

module.exports = router;
