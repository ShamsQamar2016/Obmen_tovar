#!/usr/bin/env bash
# Базани бир кунлик нусхадан тиклайди. Ҳозирги база ўчмайди: «obmen_eski» номи билан сақлаб қўйилади.
#   bash deploy/restore.sh                         # нусхалар рўйхати
#   bash deploy/restore.sh 2027-01-08              # шу кунги нусха
#   bash deploy/restore.sh /root/almashaman.dump   # бошқа файлдан
# Telegram'даги нусхани файлга айлантириш (BACKUP_PASSWORD сўралади):
#   cat almashaman-KUN-*.qism | openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -out almashaman.dump
set -euo pipefail
. "$(dirname "$0")/lib.sh"
cd "$ROOT"
ENVF="${ENVF:-$ROOT/.env}"
DIR="/var/backups/$(get_env "$ENVF" STACK)"
[[ -n "${1:-}" ]] || { echo "Nusxalar:"; ls "$DIR" | sed -n 's/^almashaman-\(.*\)\.dump$/  \1/p'; exit 1; }
F="$1"
[[ -f "$F" ]] || F="$DIR/almashaman-$1.dump"
[[ -f "$F" ]] || fail "$1 nusxasi yo'q"
if [[ "${HA:-}" != 1 ]]; then
  read -r -p "Baza $1 nusxasi bilan almashtiriladi. Davom etish uchun «ha» deb yozing: " a
  [[ "$a" == ha ]] || fail "bekor qilindi"
fi
sql "$ENVF" postgres "drop database if exists obmen_yangi with (force)"
sql "$ENVF" postgres "create database obmen_yangi"
dc "$ENVF" exec -T almashaman-db pg_restore --no-owner --no-acl --exit-on-error -U obmen -d obmen_yangi < "$F"
# Янги база тўлиқ тайёр бўлгандагина алмаштирилади.
dc "$ENVF" stop almashaman-api > /dev/null 2>&1
sql "$ENVF" postgres "drop database if exists obmen_eski with (force)"
sql "$ENVF" postgres "alter database obmen rename to obmen_eski"
sql "$ENVF" postgres "alter database obmen_yangi rename to obmen"
dc "$ENVF" start almashaman-api > /dev/null 2>&1
wait_healthy "$ENVF" almashaman-api 120 || fail "API javob bermayapti"
echo "Tiklandi: $F. Avvalgi baza «obmen_eski» nomi bilan turibdi."
