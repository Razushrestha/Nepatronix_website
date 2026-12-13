#!/usr/bin/env bash
# Add gzip + long-cache for /_next/static and /api/shop-media without replacing SSL cert paths.
set -euo pipefail

CONF="${1:-/etc/nginx/conf.d/nepatronix.conf}"
if [ ! -f "$CONF" ]; then
  echo "nginx conf not found: $CONF"
  exit 1
fi

if grep -q '_next/static' "$CONF"; then
  echo "nginx static cache already present in $CONF"
  nginx -t && systemctl reload nginx
  exit 0
fi

python3 - "$CONF" <<'PY'
from pathlib import Path
import sys
p = Path(sys.argv[1])
text = p.read_text()
snippet = '''    gzip on;
    gzip_vary on;
    gzip_min_length 256;
    gzip_comp_level 5;
    gzip_types text/plain text/css application/json application/javascript application/xml image/svg+xml;

    location ^~ /_next/static/ {
        proxy_pass http://nepatronix_app;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Connection "";
        expires 1y;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    location ^~ /api/shop-media/ {
        proxy_pass http://nepatronix_app;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Connection "";
        expires 7d;
        add_header Cache-Control "public, max-age=604800, stale-while-revalidate=86400";
    }

'''
needle = '    location /api/hr/upload {'
count = text.count(needle)
if count < 1:
    raise SystemExit(f'Could not find upload location in {p}')
text = text.replace(needle, snippet + needle)
p.write_text(text)
print(f'patched {p} ({count} server blocks)')
PY

nginx -t
systemctl reload nginx
echo "nginx cache patch applied"
