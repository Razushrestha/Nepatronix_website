#!/usr/bin/env bash
set -euo pipefail
cd /var/www/nepatronix

echo "==> Backing up .env.local"
if [ -f .env.local ]; then
  cp -a .env.local /tmp/nepatronix-env.local
fi

echo "==> Pulling origin/main"
git fetch origin main
git reset --hard origin/main

if [ -f /tmp/nepatronix-env.local ]; then
  cp -a /tmp/nepatronix-env.local .env.local
fi

find deploy -name '*.sh' -exec sed -i 's/\r$//' {} \;

echo "==> Patching nginx"
bash deploy/patch-nginx-connection.sh || echo "WARNING: connection patch failed"
bash deploy/patch-nginx-uploads.sh /etc/nginx/conf.d/nepatronix.conf || echo "WARNING: upload patch failed"
bash deploy/patch-nginx-cache.sh /etc/nginx/conf.d/nepatronix.conf || echo "WARNING: cache patch failed"

if [ -f .env.local ]; then
  grep -q '^TASK_MAX_UPLOAD_MB=' .env.local || echo 'TASK_MAX_UPLOAD_MB=0' >> .env.local
  grep -q '^NEXT_PUBLIC_TASK_MAX_UPLOAD_MB=' .env.local || echo 'NEXT_PUBLIC_TASK_MAX_UPLOAD_MB=0' >> .env.local
fi

echo "==> npm ci"
npm ci

echo "==> build:vps"
export NODE_OPTIONS="--max-old-space-size=4096"
npm run build:vps

echo "==> seed / backfill"
npm run seed:hr || true
npm run backfill:attendance-late || true

echo "==> pm2 restart"
pm2 delete nepatronix 2>/dev/null || true
pm2 start ecosystem.config.js
pm2 save

APP_PORT=3010
if [ -f .env.local ]; then
  PARSED="$(grep -E '^PORT=' .env.local | tail -1 | cut -d= -f2- | tr -d '[:space:]' | tr -d '"' | tr -d "'")"
  if [ -n "$PARSED" ]; then
    APP_PORT="$PARSED"
  fi
fi

sleep 5
if curl -sf -o /dev/null "http://127.0.0.1:${APP_PORT}"; then
  echo "DEPLOY_OK on :${APP_PORT}"
  pm2 ls
  git log -1 --oneline
else
  echo "WARNING: app not responding on :${APP_PORT}"
  pm2 logs nepatronix --lines 40 --nostream
  exit 1
fi
