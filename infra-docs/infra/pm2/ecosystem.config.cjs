// FalconSync — configuración canónica de PM2
//
// Ubicación: infra-docs/infra/pm2/ecosystem.config.cjs
// Uso desde la raíz del repositorio:
//   pm2 startOrReload infra-docs/infra/pm2/ecosystem.config.cjs --update-env
//
// El backend no mantiene una copia canónica de este archivo.

const path = require('node:path');

const backendDir = path.resolve(__dirname, '../../../projects/backend');
const logsDir = path.join(backendDir, 'logs');

module.exports = {
  apps: [
    {
      name: 'prj14-falconsync-api',
      script: 'bin/server.js',
      cwd: backendDir,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '512M',
      // bin/server.js cierra con límite de 10 s; PM2 no debe cortarlo antes.
      kill_timeout: 11000,
      time: true,
      out_file: path.join(logsDir, 'out.log'),
      error_file: path.join(logsDir, 'error.log'),
      merge_logs: true,
      env: {
        NODE_ENV: 'production',
      },
    },
    {
      name: 'prj14-falconsync-telegram',
      script: 'bin/telegramBot.js',
      cwd: backendDir,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '256M',
      // El bot cierra el polling y el MCP hijo antes de terminar.
      kill_timeout: 11000,
      time: true,
      out_file: path.join(logsDir, 'telegram-out.log'),
      error_file: path.join(logsDir, 'telegram-error.log'),
      merge_logs: true,
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
