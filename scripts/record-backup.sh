#!/usr/bin/env bash
# Records a completed full dump as a BackupRun row, so the Command Center's
# backup alert measures a real dump instead of nothing.
#
#   record-backup.sh <sizeBytes> <note>
#
# Reads DATABASE_URL from the environment. Silent on success; exits non-zero if
# the row could not be written (the dump itself is already safe on Cloudinary,
# so a failure here is a bookkeeping problem, not a data-loss one).
set -euo pipefail

SIZE="${1:-0}"
NOTE="${2:-}"
: "${DATABASE_URL:?DATABASE_URL is required}"

case "$SIZE" in
  ''|*[!0-9]*) echo "record-backup.sh: size must be an integer" >&2; exit 2 ;;
esac

ID="backup-$(date -u +%Y%m%dT%H%M%SZ)"
NOTE_SQL="$(printf '%s' "$NOTE" | sed "s/'/''/g")"

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q <<SQL
INSERT INTO "BackupRun" (id, kind, status, tables, rows, "sizeBytes", note, "createdBy")
VALUES (
  '$ID',
  'full',
  'COMPLETED',
  (SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'),
  0,
  $SIZE,
  '$NOTE_SQL',
  'fortress-backup.sh'
);
SQL
