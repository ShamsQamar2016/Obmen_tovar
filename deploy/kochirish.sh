#!/usr/bin/env bash
# almashaman.uz'ни Render'дан шу серверга ўтказиш, босқичма-босқич. Ҳар бир босқич алоҳида чақирилади.
#
#   bash deploy/kochirish.sh kalit      # 1. Render'дан созламаларни олиш учун вақтинча SSH калит (очиқ қисмини кўрсатади)
#   bash deploy/kochirish.sh tayyorla   # 2. созламалар Render'дан тўғридан-тўғри шу ерга, дастурлар йиғилади. Сайтга тегмайди
#   bash deploy/kochirish.sh caddy      # 3. Avgo'нинг Caddy'си almashaman.uz'ни ҳам қабул қилади (avgo.uz бир неча сония узилиши мумкин)
#      -> DNS'да api.almashaman.uz шу серверга; Render'даги API'га RELAY_TO=https://api.almashaman.uz (энди у кўприк)
#   bash deploy/kochirish.sh ol         # 4. базанинг охирги нусхаси, бот ва API шу ерда ишга тушади. Сайт шу дақиқада узилади
#      -> DNS'да almashaman.uz ва www шу серверга
#   bash deploy/kochirish.sh sayt       # 5. almashaman.uz сертификати ва сайт шу ерда
#   bash deploy/kochirish.sh zaxira     # 6. кунлик нусха шифрланиб, админнинг Telegram'ига ҳам боради
#   bash deploy/kochirish.sh orqaga     # қайтиш: шу ердаги база Render'га қайтариб ёзилади, кейин Render'да RELAY_TO олиб ташланади
set -euo pipefail
. "$(dirname "$0")/lib.sh"
cd "$ROOT"
ENVF="$ROOT/.env"
API_SRV="${API_SRV:-srv-dc9cpc8m7kps7384m88g}"; WEB_SRV="${WEB_SRV:-srv-dc9cooom7kps7384k8hg}"
RSSH="${RSSH:-ssh.frankfurt.render.com}"
RSSH_FP="${RSSH_FP:-SHA256:dBRrCEA0tBkvaYLzzDw/mzaANw6nUJO961Zx806spZs}" # render.com/docs/ssh, Frankfurt
KEY=/root/.ssh/almashaman-render; KH=/root/.ssh/almashaman-render-hosts
OLD_API="${OLD_API:-https://obmen-tovar-api.onrender.com}"
AVGO="${AVGO:-/opt/avgo}"

rssh() { ssh -i "$KEY" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$KH" -o ConnectTimeout=20 ${RSSH_OPTS:-} "$1@$RSSH" "$2" < /dev/null; }

# Render хизматининг созламаларидан фақат керакли калитлар .env'га ёзилади. Қийматлар экранга чиқмайди.
import_env() { # $1 хизмат, $2... калитлар
  local srv="$1"; shift
  rssh "$srv" 'if [ -n "$RENDER" ]; then env -0; else cat /proc/1/environ; fi' | python3 -I -c '
import subprocess, sys
envf, lib, keys = sys.argv[1], sys.argv[2], sys.argv[3:]
got = dict(x.split("=", 1) for x in sys.stdin.buffer.read().decode().split("\0") if "=" in x)
for k in keys:
    v = got.get(k, "")
    if not v: print("  yo\x27q:", k); continue
    subprocess.run(["bash", "-c", ". \"$1\"; put_env \"$2\" \"$3\"", "x", lib, envf, k], input=v.encode(), check=True)
    print("  olindi:", k)' "$ENVF" "$ROOT/deploy/lib.sh" "$@"
}

case "${1:-}" in
kalit)
  umask 077; mkdir -p /root/.ssh
  [[ -f "$KEY" ]] || ssh-keygen -q -t ed25519 -N '' -C almashaman-kochirish -f "$KEY"
  ssh-keyscan -t ed25519 ${RSSH_PORT:+-p "$RSSH_PORT"} "$RSSH" 2> /dev/null > "$KH"
  [[ "$(ssh-keygen -lf "$KH" | awk '{ print $2 }')" == "$RSSH_FP" ]] || fail "Render serverining izi hujjatdagiga mos emas"
  echo "Render > Account Settings > SSH Public Keys ga qo'shiladigan ochiq kalit:"
  cat "$KEY.pub"
  ;;
tayyorla)
  umask 077
  if [[ ! -f .env ]]; then
    put_env "$ENVF" STACK <<< almashaman
    put_env "$ENVF" APP_ENV <<< "$ENVF"
    put_env "$ENVF" EDGE_NET <<< edge
    put_env "$ENVF" API_PORT <<< 4100
    put_env "$ENVF" WEB_PORT <<< 3100
    put_env "$ENVF" PUBLIC_API_URL <<< https://api.almashaman.uz
    put_env "$ENVF" PUBLIC_WEB_URL <<< https://almashaman.uz
    put_env "$ENVF" DEV_LOGIN <<< false
    openssl rand -hex 24 | put_env "$ENVF" POSTGRES_PASSWORD
  fi
  step "Render'dagi sozlamalar (faqat nomlari ko'rsatiladi)"
  import_env "$API_SRV" JWT_SECRET TELEGRAM_BOT_TOKEN TELEGRAM_BOT_USERNAME TELEGRAM_WEBHOOK_SECRET TELEGRAM_CHANNEL GOOGLE_CLIENT_ID RESEND_API_KEY MAIL_FROM ADMIN_TELEGRAM_IDS ANTHROPIC_API_KEY AI_MODEL MONITOR_PING_URL
  import_env "$WEB_SRV" YANDEX_VERIFICATION
  for k in JWT_SECRET TELEGRAM_BOT_TOKEN TELEGRAM_BOT_USERNAME TELEGRAM_WEBHOOK_SECRET; do has_env "$ENVF" "$k" || fail "$k olinmadi"; done
  [[ -s .render-db ]] || fail ".render-db yo'q (deploy/sinov.sh so'raydi)"
  step "Dasturlar yig'ilmoqda"
  docker network inspect edge > /dev/null 2>&1 || docker network create edge > /dev/null
  dc "$ENVF" build almashaman-api > /var/log/almashaman-build.log 2>&1 || { tail -20 /var/log/almashaman-build.log; exit 1; }
  dc "$ENVF" build almashaman-web >> /var/log/almashaman-build.log 2>&1 || { tail -20 /var/log/almashaman-build.log; exit 1; }
  dc "$ENVF" up -d almashaman-db > /dev/null 2>&1
  echo "TAYYOR. Sayt hali Render'da, hech narsa o'zgarmadi."
  ;;
caddy)
  docker network inspect edge > /dev/null 2>&1 || docker network create edge > /dev/null
  mkdir -p /opt/edge/sites
  cp deploy/edge/Caddyfile /opt/edge/Caddyfile
  # Аввал фақат api: асосий манзил DNS'да ҳали Render'да, унга сертификат сўраб бўлмайди (Let's Encrypt чеклайди).
  cp deploy/edge/sites/almashaman-api.caddy /opt/edge/sites/almashaman-api.caddy
  domain="$(get_env "$AVGO/.env" DOMAIN)"
  docker run --rm -e DOMAIN="$domain" -v /opt/edge/Caddyfile:/etc/caddy/Caddyfile:ro -v "$AVGO/deploy/Caddyfile:/etc/caddy/avgo.caddy:ro" \
    -v /opt/edge/sites:/etc/caddy/sites:ro caddy:2-alpine caddy validate --config /etc/caddy/Caddyfile > /var/log/almashaman-caddy.log 2>&1 ||
    { tail -5 /var/log/almashaman-caddy.log; fail "Caddy sozlamasi yaroqsiz, hech narsa o'zgarmadi"; }
  [[ ! -f "$AVGO/docker-compose.override.yml" ]] || cmp -s deploy/edge/avgo-override.yml "$AVGO/docker-compose.override.yml" ||
    fail "$AVGO da boshqa docker-compose.override.yml bor, qo'lda ko'rish kerak"
  cp deploy/edge/avgo-override.yml "$AVGO/docker-compose.override.yml"
  s=$SECONDS
  avgo_ok() { curl -fsS -m 10 --resolve "$domain:443:127.0.0.1" ${CURL_OPTS:-} "https://$domain/health" 2> /dev/null | grep -q '"ok":true'; }
  (cd "$AVGO" && docker compose up -d --no-build --no-deps caddy > /dev/null 2>&1) || true
  for _ in $(seq 1 30); do avgo_ok && { echo "Caddy yangi sozlamada, $domain ishlayapti ($((SECONDS - s)) s)."; exit 0; }; sleep 1; done
  mv "$AVGO/docker-compose.override.yml" /opt/edge/avgo-override.ishlamadi.yml
  (cd "$AVGO" && docker compose up -d --no-build --no-deps caddy > /dev/null 2>&1)
  fail "$domain javob bermadi, Caddy avvalgi holatiga qaytarildi"
  ;;
ol)
  [[ -f .env ]] || fail "avval: tayyorla"
  curl -fsS -m 20 ${CURL_OPTS:-} "$OLD_API/health" | grep -q '"relay":true' || fail "Render'dagi API hali ko'prik emas (RELAY_TO), shuning uchun baza ko'chirilmadi"
  s=$SECONDS
  # Кўприк ёқилган: эски API тўхтаган, базага ёзадиган ҳеч ким йўқ. Фарқ чиқса тўхтаймиз.
  bash deploy/load-db.sh "$ENVF"
  dc "$ENVF" up -d --no-build > /dev/null 2>&1
  wait_healthy "$ENVF" almashaman-api 120 || { dc "$ENVF" logs --tail 30 almashaman-api; fail "API ishga tushmadi"; }
  wait_web "$ENVF" 60 || fail "sayt ishga tushmadi"
  echo "ISHGA TUSHDI: $((SECONDS - s)) s ichida."
  printf '%s\n' "45 3 * * * root bash $ROOT/deploy/backup.sh >> /var/log/almashaman-backup.log 2>&1" > /etc/cron.d/almashaman-backup
  printf '%s\n' "*/3 * * * * root bash $ROOT/deploy/update.sh >> /var/log/almashaman-update.log 2>&1" > /etc/cron.d/almashaman-update
  chmod 644 /etc/cron.d/almashaman-backup /etc/cron.d/almashaman-update
  printf '/var/log/almashaman-*.log {\n\tmonthly\n\trotate 6\n\tcompress\n\tmissingok\n\tnotifempty\n}\n' > /etc/logrotate.d/almashaman
  bash deploy/backup.sh "$ENVF"
  ;;
sayt)
  # DNS'да almashaman.uz шу серверга ўтгач: сайтни Caddy'га қўшиш, узилишсиз.
  cp deploy/edge/sites/almashaman.caddy /opt/edge/sites/almashaman.caddy
  cid="$(cd "$AVGO" && docker compose ps -q caddy)"
  if ! docker exec "$cid" caddy validate --config /etc/caddy/Caddyfile > /var/log/almashaman-caddy.log 2>&1; then
    mv /opt/edge/sites/almashaman.caddy /opt/edge/almashaman.yaroqsiz
    tail -5 /var/log/almashaman-caddy.log; fail "Caddy sozlamasi yaroqsiz, hech narsa o'zgarmadi"
  fi
  docker exec "$cid" caddy reload --config /etc/caddy/Caddyfile > /var/log/almashaman-caddy.log 2>&1 || { tail -5 /var/log/almashaman-caddy.log; fail "Caddy yangi sozlamani olmadi"; }
  for i in $(seq 1 60); do
    if curl -fsS -m 10 --resolve almashaman.uz:443:127.0.0.1 ${CURL_OPTS:-} -o /dev/null https://almashaman.uz/ 2> /dev/null; then echo "https://almashaman.uz shu serverda ochildi ($((i * 3)) s)."; exit 0; fi
    sleep 3
  done
  docker logs --since 5m "$cid" 2>&1 | grep -i 'almashaman.*error' | tail -3 | cut -c1-400
  fail "sertifikat hali olinmadi: DNS yangilanganini tekshirib, shu buyruqni qayta bering"
  ;;
zaxira)
  # Сервердан ташқаридаги нусха: ҳар куни шифрланган файл ботдан админнинг ўз Telegram'ига боради.
  read -ra ids <<< "$(get_env "$ENVF" ADMIN_TELEGRAM_IDS | tr ',' ' ')"
  ((${#ids[@]} == 1)) || fail "adminlar soni ${#ids[@]}: nusxa kimga borishini tanlash kerak"
  if ! has_env "$ENVF" BACKUP_PASSWORD; then
    printf '\n\033[1;33m%s\033[0m' "Qog'oz-qalam tayyormi? Enter ni bosing, zaxira paroli chiqadi: "; read -r _
    python3 -I -c 'import secrets; print("-".join("%04d" % secrets.randbelow(10000) for _ in range(5)))' | put_env "$ENVF" BACKUP_PASSWORD
    printf '\n\n      %s\n\n' "$(get_env "$ENVF" BACKUP_PASSWORD)"
    printf '\033[1;33m%s\033[0m' "Yozib oldingizmi? Enter ni bosing, ekrandan o'chadi: "; read -r _
    printf '\033[2J\033[3J\033[H'
  fi
  put_env "$ENVF" BACKUP_TG_CHAT <<< "${ids[0]}"
  bash deploy/backup.sh "$ENVF"
  ;;
orqaga)
  [[ -s .render-db ]] || fail ".render-db yo'q"
  if [[ "${HA:-}" != 1 ]]; then
    read -r -p "Render'dagi baza shu yerdagi baza bilan almashtiriladi. Davom etish uchun «ha» deb yozing: " a
    [[ "$a" == ha ]] || fail "bekor qilindi"
  fi
  umask 077; mkdir -p /var/lib/almashaman
  trap 'rm -f /var/lib/almashaman/orqaga.dump' EXIT
  dc "$ENVF" stop almashaman-api almashaman-web > /dev/null 2>&1
  dc "$ENVF" exec -T almashaman-db pg_dump -Fc --no-owner --no-acl -U obmen -d obmen < /dev/null > /var/lib/almashaman/orqaga.dump
  render_pg 'exec pg_restore --clean --if-exists --no-owner --no-acl --single-transaction --exit-on-error -d "$URL"' < /var/lib/almashaman/orqaga.dump
  printf '%s\n' "$FINGERPRINT_SQL" | render_pg 'exec psql -X -q -At -v ON_ERROR_STOP=1 "$URL"' > /var/lib/almashaman/manba.txt
  printf '%s\n' "$FINGERPRINT_SQL" | dc "$ENVF" exec -T almashaman-db psql -X -q -At -v ON_ERROR_STOP=1 -U obmen -d obmen > /var/lib/almashaman/nusxa.txt
  cmp /var/lib/almashaman/manba.txt /var/lib/almashaman/nusxa.txt || fail "bazalar farq qiladi"
  mv /etc/cron.d/almashaman-update /root/almashaman-update.cron 2> /dev/null || true
  echo "Baza Render'ga qaytarildi va solishtirildi. Endi Render'da RELAY_TO olib tashlanadi va DNS eski holiga qo'yiladi."
  ;;
*) sed -n '2,15p' "$0"; exit 1 ;;
esac
