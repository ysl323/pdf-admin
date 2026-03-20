module.exports = {
  apps: [{
    name: 'pdf-admin-api',
    cwd: './backend',
    script: 'src/app.js',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    // 解决日志卡住问题
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
    log_type: 'raw',
    merge_logs: true,
    // 环境变量
    env: {
      NODE_ENV: 'production',
      PORT: 3100
    },
    // 错误重启配置
    exp_backoff_restart_delay: 100,
    max_restarts: 10,
    restart_delay: 3000
  }]
};
