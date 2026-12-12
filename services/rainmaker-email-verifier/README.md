# RainMaker Self-Hosted Port-25 Email Verifier

A zero-dependency Node.js microservice you own and host on any port-25-enabled VPS (e.g., Hetzner, Vultr, or DigitalOcean with port 25 unlocked) so RainMaker can execute real zero-send `RCPT TO` mailbox verification without per-email third-party API fees.

## Features
- **Zero-Send RFC 5321 Protocol:** Stops at `RCPT TO` and closes with `QUIT` — never sends `DATA`.
- **Automatic Catch-All Detection:** When `250 OK` is returned, probes a random nonexistent mailbox on the same MX host to distinguish true `DELIVERABLE` from `CATCH_ALL`.
- **Automatic HTTPS via Caddy:** Included `docker-compose.yml` + `Caddyfile` provisions and renews Let's Encrypt TLS certificates automatically.
- **IP Reputation Protection:** Built-in per-domain (`12/min`) and global (`120/min`) sliding-window rate limits.
- **Security Hardened:** Constant-time Bearer token auth, strict email syntax & CRLF rejection, non-root Docker container, internal bridge network.

## 2-Minute Turnkey Deployment (Docker + Automatic HTTPS)

1. **Provision a small VPS (~$5/mo)** with outbound TCP port 25 open and ports `80`/`443` reachable.
2. **Configure DNS for IP reputation:**
   - **A Record:** `verify.yourdomain.com` → `<VPS_IP>`
   - **rDNS / PTR Record** (in your VPS provider's networking panel): `<VPS_IP>` → `verify.yourdomain.com`
   - **SPF TXT Record** on `verify.yourdomain.com`: `v=spf1 ip4:<VPS_IP> -all`
3. **Copy this folder to your VPS and run the 1-command deploy script:**
   ```bash
   VERIFIER_DOMAIN=verify.yourdomain.com bash deploy.sh
   ```
   `deploy.sh` automatically generates a 64-character `VERIFIER_API_KEY`, writes a `chmod 600 .env`, builds the Node verifier, starts Caddy for automatic HTTPS, verifies `https://verify.yourdomain.com/health`, and prints the exact 2 Secrets to paste into RainMaker.
4. **Connect to RainMaker:**
   In RainMaker's **Secrets** panel, set:
   - `RAINMAKER_VERIFIER_URL=https://verify.yourdomain.com`
   - `RAINMAKER_VERIFIER_API_KEY=<printed-secret>`
5. **Verify Live Connection:**
   Open **Connected Services → Email Services** in RainMaker and click **Check Connection** on the **Self-Hosted Port-25 Email Verifier** card. Once online, RainMaker automatically upgrades every **Verify Email** check to full zero-send port-25 verification + DNS & Web Intelligence.
