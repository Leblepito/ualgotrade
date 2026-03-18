const path = require("path");
const officeDir = __dirname;
const projectRoot = path.resolve(officeDir, "..");

module.exports = {
  apps: [{
    name: "u2algo-supervisor",
    script: path.join(officeDir, "dist", "supervisor", "index.js"),
    cwd: officeDir,
    watch: false,
    autorestart: true,
    max_restarts: 10,
    restart_delay: 5000,
    env: {
      NODE_ENV: "production",
      OFFICE_PROJECT_ROOT: projectRoot
    },
    windowsHide: true,
    log_file: path.join(officeDir, "logs", "supervisor.log"),
    error_file: path.join(officeDir, "logs", "supervisor-error.log"),
    out_file: path.join(officeDir, "logs", "supervisor-out.log"),
    log_date_format: "YYYY-MM-DD HH:mm:ss",
    merge_logs: true,
    max_size: "10M",
    retain: 5
  }, {
    name: "u2algo-3d-office",
    script: path.join(officeDir, "3d", "node_modules", ".bin", process.platform === "win32" ? "vite.cmd" : "vite"),
    args: "--port 3333",
    cwd: path.join(officeDir, "3d"),
    watch: false,
    autorestart: true,
    env: {
      NODE_ENV: "development"
    },
    windowsHide: true,
    log_file: path.join(officeDir, "logs", "3d-office.log"),
    error_file: path.join(officeDir, "logs", "3d-office-error.log"),
    out_file: path.join(officeDir, "logs", "3d-office-out.log")
  }]
};
