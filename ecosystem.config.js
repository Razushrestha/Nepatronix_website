/** PM2 config — secrets live in .env.local on the server (Next.js loads them automatically). */
const fs = require('fs')
const path = require('path')

function readEnvLocalPort() {
  try {
    const text = fs.readFileSync(path.join(__dirname, '.env.local'), 'utf8')
    const match = text.match(/^PORT=(.*)$/m)
    if (match) return match[1].trim().replace(/^["']|["']$/g, '')
  } catch {
    /* no .env.local yet */
  }
  return '3000'
}

module.exports = {
  apps: [
    {
      name: 'nepatronix',
      cwd: '/var/www/nepatronix',
      script: 'scripts/start-prod.mjs',
      interpreter: 'node',
      args: '',
      instances: 1,
      autorestart: true,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: readEnvLocalPort(),
      },
    },
  ],
}
