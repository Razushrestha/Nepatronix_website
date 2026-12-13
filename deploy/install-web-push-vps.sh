#!/usr/bin/env bash
# Install Web Push on the VPS. Do not git pull/reset — keys stay in .env.local only.
set -euo pipefail
cd /var/www/nepatronix

python3 - <<'PY'
from pathlib import Path
import json, subprocess
env_path = Path('.env.local')
text = env_path.read_text() if env_path.exists() else ''
has_private = False
for line in text.splitlines():
    if line.startswith('WEB_PUSH_PRIVATE_KEY=') and line.split('=', 1)[1].strip():
        has_private = True
        break
if has_private:
    print('VAPID_KEYS_EXIST')
else:
    raw = subprocess.check_output(['npx', '--yes', 'web-push', 'generate-vapid-keys', '--json'], text=True)
    start = raw.find('{')
    end = raw.rfind('}') + 1
    keys = json.loads(raw[start:end])
    with env_path.open('a', encoding='utf-8') as f:
        f.write('\n# Web Push VAPID (generated on this server, never committed)\n')
        f.write(f"WEB_PUSH_PUBLIC_KEY={keys['publicKey']}\n")
        f.write(f"WEB_PUSH_PRIVATE_KEY={keys['privateKey']}\n")
        f.write('WEB_PUSH_SUBJECT=mailto:admin@nepatronix.org\n')
    print('VAPID_KEYS_CREATED')
PY

npm install web-push --no-fund --no-audit
export NODE_OPTIONS="--max-old-space-size=4096"
npm run build:vps
pm2 restart nepatronix
sleep 6
if curl -sf -o /dev/null "http://127.0.0.1:3010"; then
  echo DEPLOY_OK
else
  echo DEPLOY_WARN
  pm2 logs nepatronix --lines 30 --nostream
  exit 1
fi
