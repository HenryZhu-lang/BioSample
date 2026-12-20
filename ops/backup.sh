#!/usr/bin/env bash
set -euo pipefail
umask 077
dir=${BACKUP_DIR:-/var/backups/biosample}
cnf=${MYSQL_CNF:-/etc/biosample/backup.cnf}
mkdir -p "$dir"
cd "$dir"
file=bio-$(date -u +%Y%m%dT%H%M%SZ).sql.gz
tmp=$(mktemp ./partial.XXXXXX)
trap 'rm -f "$tmp"' EXIT
mysqldump --defaults-file="$cnf" --no-tablespaces --single-transaction --quick --skip-triggers --set-gtid-purged=OFF --ignore-table=biosample.sessions biosample | gzip > "$tmp"
gzip -t "$tmp"
mv "$tmp" "$file"
shasum -a 256 "$file" > "$file.sha256"
echo "$file"
if [[ ${1:-} != --local ]]; then
    : "${BACKUP_TARGET:?Set backup host alias and remote directory}"
    scp -B -o StrictHostKeyChecking=yes "$file" "$file.sha256" "$BACKUP_TARGET"
    find . -type f -name 'bio-*.sql.gz*' -mtime +6 -delete
fi
