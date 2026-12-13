#!/usr/bin/env bash
# Forcing Connection: upgrade on every proxied request breaks POST/fetch
# (browser shows "Failed to fetch") while GET pages still load.
set -euo pipefail

echo "==> Removing forced websocket Connection: upgrade from nginx proxies"

patched=0
while IFS= read -r -d '' file; do
  if grep -q 'proxy_set_header Connection "upgrade"' "$file"; then
    cp -a "$file" "${file}.bak.conn.$(date +%Y%m%d%H%M%S)"
    sed -i 's/proxy_set_header Connection "upgrade";/proxy_set_header Connection "";/g' "$file"
    echo "    patched $file"
    patched=1
  fi
done < <(find /etc/nginx -type f \( -name '*.conf' -o -path '*/sites-available/*' -o -path '*/sites-enabled/*' \) -print0 2>/dev/null)

if [ "$patched" -eq 0 ]; then
  echo "    no Connection \"upgrade\" lines found"
  exit 0
fi

nginx -t
systemctl reload nginx
echo "==> nginx reloaded"
