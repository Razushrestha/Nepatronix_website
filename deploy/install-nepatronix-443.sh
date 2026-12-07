#!/usr/bin/env bash
set -euo pipefail

SSL_DIR=/etc/nginx/ssl/nepatronix
mkdir -p "$SSL_DIR"

if [ ! -f "$SSL_DIR/privkey.pem" ]; then
  openssl req -x509 -nodes -newkey rsa:2048 -days 825 \
    -keyout "$SSL_DIR/privkey.pem" \
    -out "$SSL_DIR/fullchain.pem" \
    -subj "/CN=nepatronix.org" \
    -addext "subjectAltName=DNS:nepatronix.org,DNS:www.nepatronix.org"
fi

cp /var/www/nepatronix/deploy/nginx-nepatronix.selfsigned.conf /etc/nginx/conf.d/nepatronix.conf
nginx -t
systemctl reload nginx
echo SSL_VHOST_OK
curl -skI -H 'Host: nepatronix.org' https://127.0.0.1/ | head -20
echo '--- title ---'
curl -sk -H 'Host: nepatronix.org' https://127.0.0.1/ | grep -ioE '<title>[^<]+</title>' | head -3
