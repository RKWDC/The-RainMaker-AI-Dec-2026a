#!/usr/bin/env bash
set -euo pipefail

echo "============================================================"
echo " RainMaker Self-Hosted Port-25 Email Verifier — VPS Deploy  "
echo "============================================================"

if ! command -v docker >/dev/null 2>&1; then
  echo "Error: Docker is not installed. Install Docker Engine + Compose first:"
  echo "  curl -fsSL https://get.docker.com | sh"
  exit 1
fi

DOMAIN="${VERIFIER_DOMAIN:-}"
if [ -z "$DOMAIN" ]; then
  read -r -p "Enter your verifier hostname (e.g. verify.yourdomain.com): " DOMAIN
fi

DOMAIN="$(echo "$DOMAIN" | tr -d '[:space:]' | tr '[:upper:]' '[:lower:]')"
if [ -z "$DOMAIN" ]; then
  echo "Error: VERIFIER_DOMAIN is required."
  exit 1
fi

if [ -f .env ] && grep -q '^VERIFIER_API_KEY=' .env; then
  API_KEY="$(grep '^VERIFIER_API_KEY=' .env | head -n1 | cut -d'=' -f2-)"
  echo "Reusing existing VERIFIER_API_KEY from .env"
else
  if command -v openssl >/dev/null 2>&1; then
    API_KEY="$(openssl rand -hex 32)"
  else
    API_KEY="$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
  fi
fi

MAIL_FROM_ADDR="${MAIL_FROM:-probe@${DOMAIN}}"

umask 077
cat > .env <<EOF
VERIFIER_DOMAIN=${DOMAIN}
VERIFIER_API_KEY=${API_KEY}
MAIL_FROM=${MAIL_FROM_ADDR}
GLOBAL_RATE_LIMIT_PER_MIN=120
DOMAIN_RATE_LIMIT_PER_MIN=12
EOF
chmod 600 .env

echo ""
echo "Building and starting RainMaker Verifier + Caddy HTTPS..."
docker compose up -d --build

echo ""
echo "Waiting for HTTPS certificate and /health check on https://${DOMAIN}/health ..."
for i in 1 2 3 4 5 6; do
  if curl -fsS --max-time 5 "https://${DOMAIN}/health" >/dev/null 2>&1; then
    echo "Live health check passed!"
    break
  fi
  sleep 3
done

echo ""
echo "============================================================"
echo " Deployment Complete — Add these 2 Secrets in RainMaker:"
echo "============================================================"
echo "RAINMAKER_VERIFIER_URL=https://${DOMAIN}"
echo "RAINMAKER_VERIFIER_API_KEY=${API_KEY}"
echo ""
echo "Reminder: Verify your DNS records for maximum port-25 accuracy:"
echo "  1. A Record:   ${DOMAIN} -> <THIS_VPS_IP>"
echo "  2. PTR / rDNS: <THIS_VPS_IP> -> ${DOMAIN}"
echo "  3. SPF TXT:    ${DOMAIN} -> v=spf1 ip4:<THIS_VPS_IP> -all"
echo "============================================================"
