module.exports = {
  apps: [{
    name: "u2algo-supervisor",
    script: "supervisor/index.ts",
    interpreter: "node_modules/.bin/tsx",
    cwd: __dirname,
    watch: false,
    autorestart: true,
    max_restarts: 10,
    restart_delay: 5000,
    env: {
      NODE_ENV: "production",
      OFFICE_PROJECT_ROOT: process.cwd() + "/.."
    },
    // Run even when no terminal is open
    windowsHide: true,
    // Log management
    log_file: "logs/supervisor.log",
    error_file: "logs/supervisor-error.log",
    out_file: "logs/supervisor-out.log",
    log_date_format: "YYYY-MM-DD HH:mm:ss",
    merge_logs: true,
    max_size: "10M",
    retain: 5
  }, {
    name: "u2algo-3d-office",
    script: "node_modules/.bin/vite",
    args: "--port 3333",
    cwd: __dirname + "/3d",
    watch: false,
    autorestart: true,
    env: {
      NODE_ENV: "production"
    },
    windowsHide: true,
    log_file: "logs/3d-office.log",
    error_file: "logs/3d-office-error.log",
    out_file: "logs/3d-office-out.log"
  }]
};
