#!/usr/bin/env bash
set -euo pipefail
host=${1:?domain}
ip=${2:?expected EIP}
date -u
dig "$host" A +noall +answer
dig +short "$host" A | grep -Fx "$ip"
curl -sSI --max-time 12 "http://$host/" | tr -d '\r' | grep -iFx "location: https://$host/"
curl -fsSI --max-time 12 "https://$host/"
curl -fsS --max-time 12 "https://$host/" | grep -F 'BioSample'
status=$(curl -sS --max-time 12 -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d '{}' "https://$host/api/data")
echo "Anonymous data request $status"
[[ $status == 401 ]]
openssl s_client -connect "$host:443" -servername "$host" </dev/null 2>/dev/null | openssl x509 -noout -issuer -subject -dates
