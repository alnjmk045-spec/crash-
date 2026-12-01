# DB backup

Daily encrypted pg_dump via GitHub Actions (`.github/workflows/db-backup.yml (copy from ci/github-workflows/)`).
Setup (repo Settings, Secrets and variables, Actions): add `BACKUP_DATABASE_URL` and `BACKUP_PASSPHRASE`.
Restore: `gpg -d fortress-DATE.dump.gpg > db.dump && pg_restore --clean --no-owner -d "$URL" db.dump`
Artifacts are kept 14 days. Without the secrets the job skips.
