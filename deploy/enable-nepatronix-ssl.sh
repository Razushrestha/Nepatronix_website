#!/usr/bin/env bash
set -euo pipefail

mkdir -p /var/www/certbot/.well-known/acme-challenge
cp /var/www/nepatronix/deploy/nginx-nepatronix.http.conf /etc/nginx/conf.d/nepatronix.conf
nginx -t
systemctl reload nginx

echo ok > /var/www/certbot/.well-known/acme-challenge/ping

certbot certonly --webroot -w /var/www/certbot \
  -d nepatronix.org -d www.nepatronix.org \
  --non-interactive --agree-tos --register-unsafely-without-email --keep-until-expiring

cp /var/www/nepatronix/deploy/nginx-nepatronix.conf /etc/nginx/conf.d/nepatronix.conf
nginx -t
systemctl reload nginx

echo SSL_OK
curl -skI -H 'Host: nepatronix.org' https://127.0.0.1/ | head -15
