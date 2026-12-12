---
name: uz-vps-deploy
description: Self-host a Node/Next.js + PostgreSQL product on a VPS in an Uzbek data centre with Docker Compose and Caddy (automatic HTTPS), plus one-command setup, update, daily backup, restore, uptime monitoring via Healthchecks.io and GitHub Actions CI. Use when deploying a project to its own server, when personal-data law requires local hosting, or when asked about backups, monitoring, disk full or server updates.
---

# Own server in Uzbekistan (AVGO pattern)

Reference implementation: the public repo `ShamsQamar2016/AVGO` — folders `deploy/`, `docker-compose.yml`, `apps/*/Dockerfile`, `.github/workflows/ci.yml`. Copy and adapt rather than reinvent.

## Server
Ubuntu 24.04, 2 vCPU, 4 GB RAM, 40 GB SSD, public IPv4, in an Uzbek data centre. DNS: `A` records for `domain` and `www` → server IP.

## Stack
- `docker-compose.yml`: `db` (postgres:16-alpine, volume), `api`, `web`, `caddy`; log rotation (5 × 10 MB per service); `restart: unless-stopped`.
- `deploy/Caddyfile`: one domain; `/api/* /uploads/* /telegram/* /health` → api:4000, everything else → web:3000; `www` → permanent redirect; HTTPS certificates automatic.
- DB migrations run when the API starts.

## Scripts (messages printed in Uzbek — the owner reads them; all safe to re-run)
- `setup-server.sh`: Tashkent time zone, Docker, rsync, firewall (SSH/HTTP/HTTPS only), unattended security upgrades with a night reboot, 2 GB swap (so Next can build on 4 GB), writes `.env` with random secrets (`openssl rand -hex 32`) and asked values, never overwrites an existing `.env`, installs cron (backup 03:30, monitor every 5 min), `docker compose up -d --build`.
- `update.sh`: `git pull --ff-only`, `docker compose up -d --build`, prune old images/build cache.
- `backup.sh`: `pg_dump | gzip` + photos copied with `rsync --link-dest` (unchanged files are hard links), keep `BACKUP_KEEP_DAYS` (default 14, max 30 — privacy promise), ping Healthchecks.
- `restore.sh`: list days / restore a given day. Test a restore once before real users exist.
- `monitor.sh`: `/health` (API + DB), home page, disk < 90 % → ping `MONITOR_PING_URL`; failure ping with the reason; Healthchecks alerts by Telegram when pings stop.

## Healthchecks.io (free)
Two checks: site (period 5 min, grace 10 min) and backup (period 1 day, grace 2 h); Telegram integration; ping URLs into `.env`. No personal data is sent.

## CI (GitHub Actions)
On push/PR and weekly (Monday morning Tashkent): typecheck, lint, tests against a Postgres service, `npm audit --omit=dev --audit-level=high`, build each Docker image. Least permissions (`contents: read`), concurrency cancels stale runs.

## Disk full
`docker builder prune -af && docker image prune -af`; lower `BACKUP_KEEP_DAYS`; then enlarge the disk.

## Security
Secrets only in `/opt/<app>/.env` (owner types them via `nano`); never in git or chat. Dev-only switches (e.g. `SMS_DEV_MODE`) must be `false` in production — make the server refuse to start with dangerous config.
