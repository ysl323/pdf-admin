const db = require('../config/database');

const initDatabase = () => {
  try {
    // 用户表（添加 role 和 vip_expire_at 字段）
    db.exec(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      email TEXT,
      role TEXT DEFAULT 'user',
      vip_expire_at DATETIME DEFAULT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // 分类表
    db.exec(`CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      parent_id INTEGER DEFAULT NULL,
      sort_order INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE SET NULL
    )`);

    // PDF文件表
    db.exec(`CREATE TABLE IF NOT EXISTS pdfs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_size INTEGER DEFAULT 0,
      category_id INTEGER,
      user_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`);

    // PDF别名表
    db.exec(`CREATE TABLE IF NOT EXISTS pdf_aliases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pdf_id INTEGER NOT NULL,
      alias_name TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (pdf_id) REFERENCES pdfs(id) ON DELETE CASCADE
    )`);

    db.exec(`CREATE INDEX IF NOT EXISTS idx_alias_name ON pdf_aliases(alias_name)`);

    // 帖子表
    db.exec(`CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      content TEXT,
      pdf_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (pdf_id) REFERENCES pdfs(id) ON DELETE SET NULL
    )`);

    // 检查并添加新字段（兼容旧数据库）
    try {
      db.exec(`ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user'`);
    } catch (e) { /* 字段已存在 */ }
    
    try {
      db.exec(`ALTER TABLE users ADD COLUMN vip_expire_at DATETIME DEFAULT NULL`);
    } catch (e) { /* 字段已存在 */ }

    // 创建默认管理员账户
    const bcrypt = require('bcryptjs');
    const user = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
    
    if (!user) {
      const hashedPassword = bcrypt.hashSync('admin123', 10);
      db.prepare('INSERT INTO users (username, password, email, role) VALUES (?, ?, ?, ?)').run(
        'admin', hashedPassword, 'admin@example.com', 'admin'
      );
      console.log('默认管理员账户已创建: admin / admin123');
    } else {
      // 确保管理员有 admin 角色
      db.prepare('UPDATE users SET role = ? WHERE username = ?').run('admin', 'admin');
    }

    console.log('数据库初始化完成');
  } catch (error) {
    console.error('数据库初始化失败:', error);
    throw error;
  }
};

if (require.main === module) {
  initDatabase();
  process.exit(0);
}

module.exports = initDatabase;
