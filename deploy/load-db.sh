#!/usr/bin/env bash
# Render'даги базани (расмлари билан) шу серверга кўчиради ва ҳар бир жадвални манбаси билан солиштиради.
# Render'дан фақат ўқийди. Шу сервердаги ENVFILE базаси ўрнига янгиси қўйилади.
#   bash deploy/load-db.sh /opt/almashaman/.env.sinov
set -euo pipefail
. "$(dirname "$0")/lib.sh"
cd "$ROOT"
ENVF="${1:?env fayli}"
[[ -s .render-db ]] || fail ".render-db yo'q"
umask 077
mkdir -p /var/lib/almashaman
trap 'rm -f /var/lib/almashaman/db.dump' EXIT
now() { date +%s.%N; }
el() { awk -v a="$t0" -v b="$(now)" 'BEGIN { printf "%.1f s", b - a }'; }

dc "$ENVF" up -d almashaman-db > /dev/null 2>&1
wait_healthy "$ENVF" almashaman-db 90 || fail "baza ishga tushmadi"
dc "$ENVF" stop almashaman-api almashaman-web > /dev/null 2>&1 || true
t0=$(now)
render_pg 'exec pg_dump -Fc --no-owner --no-acl "$URL"' < /dev/null > /var/lib/almashaman/db.dump
echo "Nusxa olindi: $(du -h /var/lib/almashaman/db.dump | cut -f1), $(el)"
sql "$ENVF" postgres "drop database if exists obmen with (force)"
sql "$ENVF" postgres "create database obmen"
dc "$ENVF" exec -T almashaman-db pg_restore --no-owner --no-acl --exit-on-error -U obmen -d obmen < /var/lib/almashaman/db.dump
echo "Bazaga yozildi: jami $(el)"
printf '%s\n' "$FINGERPRINT_SQL" | render_pg 'exec psql -X -q -At -v ON_ERROR_STOP=1 "$URL"' > /var/lib/almashaman/manba.txt
printf '%s\n' "$FINGERPRINT_SQL" | dc "$ENVF" exec -T almashaman-db psql -X -q -At -v ON_ERROR_STOP=1 -U obmen -d obmen > /var/lib/almashaman/nusxa.txt
if diff /var/lib/almashaman/manba.txt /var/lib/almashaman/nusxa.txt > /var/lib/almashaman/farq.txt; then
  echo "Solishtirildi: $(wc -l < /var/lib/almashaman/nusxa.txt) jadval, hammasi bir xil, jami $(el)"
  awk -F'|' '$2 > 0 { printf "  %s: %s\n", $1, $2 }' /var/lib/almashaman/nusxa.txt
else
  echo "FARQ BOR (nusxa olish paytida sayt yozib turgan bo'lishi mumkin):"
  grep '^[<>]' /var/lib/almashaman/farq.txt | cut -d'|' -f1,2
  exit 3
fi
