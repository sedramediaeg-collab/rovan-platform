# ROVAN — Backup and disaster recovery

Status: **Phase 1 draft for review.** RPO/RTO targets need business confirmation.

## 1. Targets (proposed)
| | Target | Basis |
|---|---|---|
| RPO (max data loss) | **15 minutes** for the database | Continuous WAL archiving |
| RTO (max downtime) | **4 hours** for full server loss; **30 minutes** for app failure | Rebuild from code + images + backups |

## 2. What is backed up
| Asset | Method | Frequency | Retention | Location |
|---|---|---|---|---|
| PostgreSQL | WAL archiving + base backup (pgBackRest or WAL-G) | continuous + daily base | 14 daily, 8 weekly, 12 monthly | Off-site S3-compatible bucket (D-9), different provider from the VPS |
| PostgreSQL logical dump | `pg_dump -Fc` | nightly | 30 days | same bucket, separate prefix |
| Media | Object storage versioning (if R2/S3, D-8) or nightly sync if on disk | continuous / nightly | 30 days of versions | different bucket |
| Configuration | Compose files and Caddyfile in Git; secrets in a password manager owned by the client | on change | — | Git + vault |
| Server | Hostinger VPS snapshots | weekly | per Hostinger plan | Hostinger (convenience only, not the primary backup) |

All backups are encrypted client-side before upload (repository encryption key stored in the
client's password manager, not on the server). Bucket credentials are write-only from the server
where the provider supports it (no delete), protecting backups from a compromised server.

## 3. Restore testing
- **Monthly**: automated restore of the latest base backup + WAL to a scratch database; row-count and
  checksum checks on key tables; result reported to the dashboard/alert channel.
- **Quarterly**: full disaster recovery drill on a fresh VPS following section 4; time measured
  against RTO.
- A backup is not considered reliable until a restore from it has succeeded.

## 4. Disaster recovery runbook (server loss)
1. Provision a new VPS (same OS), install Docker, harden SSH/firewall.
2. Restore secrets from the vault; clone the deployment repo.
3. Restore PostgreSQL to the latest point (or a chosen time before an incident).
4. Pull the last known-good image tag; start containers; run health checks and smoke tests.
5. Point DNS/Cloudflare to the new server; verify TLS.
6. Reconcile payments and shipments for the gap window against provider dashboards.
7. Write an incident report.

## 5. Other scenarios
| Scenario | Response |
|---|---|
| Bad deploy | Roll back image tag (DEPLOYMENT.md §5) |
| Bad data change by an admin | Audit log to identify; point-in-time restore to a side database; copy back the affected rows |
| Ransomware / compromise | Isolate server; rotate all secrets; rebuild from clean images; restore from backups taken before compromise |
| Provider outage (payments) | Show a clear message; COD if enabled; orders not created as paid |
| Carrier outage | Switch orders to manual mode |
