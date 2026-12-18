# ROVAN — Environments and deployment

Status: **Phase 1 draft for review.**

## 1. Environments
| Env | Where | Data | Payments/shipping | Access |
|---|---|---|---|---|
| Development | Developer machine / cloud dev container | Seed data only | Fake adapters, provider sandboxes | Developers |
| Staging | Separate Compose project + database (initially on the same VPS, see sizing) at `staging.<domain>` behind basic auth | Seed + anonymized copies only | Provider **sandbox** credentials | Agency, client reviewers |
| Production | Hostinger VPS, `rovan.ae` | Live | Live credentials | Super Admin; deploys only via CI |

Separate credentials, secrets, databases and storage buckets per environment.

## 2. Runtime layout (Docker Compose on the VPS)
```mermaid
flowchart TB
  Internet --> CF[Cloudflare - optional D-18] --> CADDY[caddy: TLS, HSTS, compression, rate limit, static cache]
  CADDY --> APP1[app: Next.js + Payload standalone, non-root, read-only FS]
  APP1 --> PG[(postgres:16 - not exposed, volume)]
  APP1 --> JOBS[worker: same image, runs Payload jobs]
  JOBS --> PG
  BACKUP[backup: WAL archiving + nightly dump → encrypted off-site bucket] --> PG
```
Containers: `caddy`, `app`, `worker`, `postgres`, `backup`. Health checks on all; restart policies;
log rotation; the database port is not published.

## 3. Sizing
| | KVM 1 (current: 1 vCPU, 4 GB) | KVM 2 (2 vCPU, 8 GB) |
|---|---|---|
| Production alone | Works at launch traffic if builds happen in CI and Postgres is tuned (`shared_buffers` 512 MB) | Comfortable, headroom for campaigns |
| Production + staging | Too tight (two app instances + two DBs) | Feasible |
| Other workloads already on the VPS (28% RAM in use) | Risky — need to know what else runs there | Safer |
**Decided 2026-12-18 (D-7):** development and staging stay on KVM 1 for the whole build (only
staging runs there until go-live, so there is no production + staging contention). The KVM 2 upgrade
is done after development is fully finished, in Phase 10, before production goes live. The Phase 9
load test on KVM 1 tells us whether the upgrade is required; if production launches on KVM 1,
staging must move off the server or be stopped.

## 4. CI/CD (GitHub Actions)
On pull request: install → typecheck → lint → unit + integration tests (Postgres service) → build →
Playwright E2E (EN + AR) → dependency, secret and static scans → preview report.
On merge to `main`: build image → push to GHCR (tag = git SHA) → deploy to **staging** automatically
→ smoke tests.
Production: manual approval in GitHub (environment protection) → backup → run migrations in a one-off
container → switch app/worker to the new image → health check → smoke tests → automatic rollback to
the previous image tag if health checks fail.

## 5. Rollback
- App: redeploy the previous image tag (seconds).
- Schema: migrations are backward compatible (expand/contract), so the previous version keeps
  working; destructive changes only after the new version is stable.
- Data: point-in-time restore (BACKUP_RECOVERY.md) as last resort.

## 6. Domain, TLS and DNS
Domain currently on Bluehost with WordPress. Cut-over plan: build and test on staging → freeze old
site → export final data needed (customers/orders if any) → configure redirects → switch DNS (low TTL
set 48 h before) → monitor 404s and redirects → keep the old site backup for 90 days.

## 7. Pre-production checklist
Tests green · security scans reviewed · env config verified · migrations rehearsed on a production-
sized copy · payment webhooks verified in live mode with a real low-value transaction refunded ·
carrier integration verified · backups running and **restore tested** · monitoring and alerts firing
to the right people · rollback rehearsed · DNS/TLS/HSTS verified · robots/sitemap correct · analytics
consent verified · legal pages published.
