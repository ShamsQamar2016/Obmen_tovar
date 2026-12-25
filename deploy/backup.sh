#!/usr/bin/env bash
# Кунлик нусха: база (расмлар ҳам шунинг ичида). Ҳар бир нусха вақтинча базага тиклаб кўрилади: очилмайдиган
# нусха «тайёр» деб ҳисобланмайди. Cron: ҳар куни 03:45 (deploy/kochirish.sh қўяди).
#   bash deploy/backup.sh [/opt/almashaman/.env]
# .env: BACKUP_KEEP_DAYS (асосий 14, кўпи 30), BACKUP_PING_URL (Healthchecks). Сервердан ташқаридаги нусха учун
# BACKUP_TG_CHAT ва BACKUP_PASSWORD: шифрланган файл Telegram'да шу ҳисобга овозсиз юборилади.
set -euo pipefail
. "$(dirname "$0")/lib.sh"
cd "$ROOT"
ENVF="${1:-$ROOT/.env}"
STACK="$(get_env "$ENVF" STACK)"
[[ "$STACK" =~ ^almashaman(-[a-z]+)?$ ]] || fail "STACK noto'g'ri"
DIR="/var/backups/$STACK"
KEEP="$(get_env "$ENVF" BACKUP_KEEP_DAYS)"; KEEP="${KEEP:-14}"
[[ "$KEEP" =~ ^[0-9]{1,2}$ ]] && ((10#$KEEP >= 1 && 10#$KEEP <= 30)) || fail "BACKUP_KEEP_DAYS 1..30 bo'lsin"
PING="$(get_env "$ENVF" BACKUP_PING_URL)"
report() { [[ -z "$PING" ]] || curl -fsS -m 10 --retry 3 -o /dev/null --data-raw "$2" "$PING$1" || true; }
umask 077
mkdir -p "$DIR" /var/lib/almashaman
exec 9> /var/lib/almashaman/backup.lock
flock -n 9 || fail "boshqa nusxa olinyapti"
finish() {
  local code=$?
  ((code == 0)) || report /fail "nusxa xato bilan tugadi (kod $code)"
  rm -f /var/lib/almashaman/yangi.dump /var/lib/almashaman/tashqi.enc /var/lib/almashaman/tashqi.qism
  sql "$ENVF" postgres "drop database if exists obmen_tiklash with (force)" > /dev/null 2>&1 || true
}
trap finish EXIT
DAY="$(date +%F)"
F="$DIR/almashaman-$DAY.dump"

dc "$ENVF" exec -T almashaman-db pg_dump -Fc --no-owner --no-acl -U obmen -d obmen < /dev/null > /var/lib/almashaman/yangi.dump
# Тиклаб кўриш: алоҳида базага.
sql "$ENVF" postgres "drop database if exists obmen_tiklash with (force)"
sql "$ENVF" postgres "create database obmen_tiklash"
dc "$ENVF" exec -T almashaman-db pg_restore --no-owner --no-acl --exit-on-error -U obmen -d obmen_tiklash < /var/lib/almashaman/yangi.dump
q='select (select count(*) from "User"), (select count(*) from "Item"), (select count(*) from "Photo"), (select coalesce(sum(length(data)),0) from "Photo")'
got="$(sql "$ENVF" obmen_tiklash "$q")"
now="$(sql "$ENVF" obmen "$q")"
IFS='|' read -r u i p b <<< "$got"
# Нусха олингандан кейин сайтда янги ёзув қўшилиши мумкин, лекин нусха бўш бўлмаслиги керак.
((u > 0 && b > 0)) || fail "nusxa bo'sh chiqdi: $got"
mv /var/lib/almashaman/yangi.dump "$F"
find "$DIR" -maxdepth 1 -type f -name 'almashaman-????-??-??.dump' -mtime +"$KEEP" -delete
msg="$(date '+%F %T') nusxa tayyor va tiklab ko'rildi: $(du -h "$F" | cut -f1), odam $u, e'lon $i, rasm $p (hozir bazada: $now)"
echo "$msg"

CHAT="$(get_env "$ENVF" BACKUP_TG_CHAT)"
if [[ -n "$CHAT" ]]; then
  [[ -n "$(get_env "$ENVF" BACKUP_PASSWORD)" ]] || fail "BACKUP_PASSWORD yo'q"
  openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -in "$F" -out /var/lib/almashaman/tashqi.enc -pass file:<(get_env "$ENVF" BACKUP_PASSWORD)
  size="$(stat -c %s /var/lib/almashaman/tashqi.enc)"
  # Telegram бот 50 МБ гача юборади, шунинг учун 45 МБ дан бўлакланади.
  for ((n = 0; n * 45 * 1048576 < size; n++)); do
    dd if=/var/lib/almashaman/tashqi.enc of=/var/lib/almashaman/tashqi.qism bs=45M skip="$n" count=1 iflag=fullblock status=none
    # Token буйруқ қаторида кўринмаслиги учун манзил curl'га стандарт киришдан берилади.
    printf 'url = "%s/bot%s/sendDocument"\n' "${TG_API:-https://api.telegram.org}" "$(get_env "$ENVF" TELEGRAM_BOT_TOKEN)" |
      curl -fsS -m 300 --retry 3 -o /dev/null -K - --form-string "chat_id=$CHAT" -F disable_notification=true \
        -F "document=@/var/lib/almashaman/tashqi.qism;filename=almashaman-$DAY-$(printf %02d "$n").qism" ||
      fail "tashqi nusxa Telegram'ga yuborilmadi"
  done
  echo "Tashqi nusxa Telegram'ga yuborildi ($n qism)."
fi
report "" "$msg"
