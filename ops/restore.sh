#!/usr/bin/env bash
set -euo pipefail
cnf=${MYSQL_CNF:-/etc/biosample/restore.cnf}
file=$(basename "$1")
cd "$(dirname "$1")"
[[ $file =~ ^bio-[0-9]{8}T[0-9]{6}Z.sql.gz$ ]]
[[ "$(shasum -a 256 "$file")" == "$(cat "$file.sha256")" ]]
gzip -t "$file"
target=drill_$(date -u +%Y%m%d_%H%M%S)
db=(mysql --defaults-file="$cnf" --batch --skip-column-names)
"${db[@]}" -e "CREATE DATABASE $target CHARACTER SET utf8mb4"
gzip -dc "$file" | "${db[@]}" "$target"
echo "Restored $target"
for table in users samples events; do
  key=id
  if [[ $table == users ]]; then key=username; fi
  for name in biosample "$target"; do
    sum=$("${db[@]}" "$name" -e "SELECT * FROM $table ORDER BY $key" | shasum -a 256 | cut -d' ' -f1)
    count=$("${db[@]}" "$name" -e "SELECT COUNT(*) FROM $table")
    echo "$name $table rows=$count sha256=$sum"
    if [[ $name == biosample ]]; then ref=$sum; else [[ $sum == "$ref" ]]; fi
  done
done
echo 'PASS all three ordered row sets match. Sessions excluded.'
