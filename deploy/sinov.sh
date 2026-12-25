#!/usr/bin/env bash
# Синов нусхаси: Almashaman'нинг нусхаси шу серверда, фақат 127.0.0.1 да (ташқаридан очилмайди).
# Telegram, почта, AI калитлари берилмайди: ҳеч кимга хабар кетмайди, жонли бот ва каналга тегмайди.
#   bash deploy/sinov.sh           # ўрнатиш
#   bash deploy/sinov.sh ochir     # синов нусхасини базаси билан ўчириш
# Кўриш: ssh -L 3300:127.0.0.1:3300 -L 4300:127.0.0.1:4300 root@SERVER, сўнг браузерда http://localhost:3300
set -euo pipefail
. "$(dirname "$0")/lib.sh"
cd "$ROOT"
ENVF="$ROOT/.env.sinov"
LOG=/var/log/almashaman-sinov.log

if [[ "${1:-}" == ochir ]]; then
  [[ -f .env.sinov ]] || fail "sinov nusxasi yo'q"
  dc "$ENVF" down -v --rmi local
  docker network rm almashaman-sinov-edge > /dev/null 2>&1 || true
  rm -f .env.sinov
  echo "Sinov nusxasi o'chirildi."
  exit 0
fi

if [[ "${1:-}" != ishla ]]; then
  bash deploy/check.sh 2>&1 | tee /var/log/almashaman-check.log
  [[ "${PIPESTATUS[0]}" -eq 0 ]] || fail "joy yetmaydi, hech narsa o'rnatilmadi"
  umask 077
  if [[ ! -f .env.sinov ]]; then
    put_env "$ENVF" STACK <<< almashaman-sinov
    put_env "$ENVF" APP_ENV <<< "$ENVF"
    put_env "$ENVF" EDGE_NET <<< almashaman-sinov-edge
    put_env "$ENVF" API_PORT <<< 4300
    put_env "$ENVF" WEB_PORT <<< 3300
    put_env "$ENVF" PUBLIC_API_URL <<< http://localhost:4300
    put_env "$ENVF" PUBLIC_WEB_URL <<< http://localhost:3300
    put_env "$ENVF" SITE_PREVIEW <<< 1
    put_env "$ENVF" DEV_LOGIN <<< true
    openssl rand -hex 24 | put_env "$ENVF" POSTGRES_PASSWORD
    openssl rand -hex 32 | put_env "$ENVF" JWT_SECRET
  fi
  docker pull -q "$PG_IMAGE" > /dev/null
  while :; do
    if [[ ! -s .render-db ]]; then
      printf '\n\033[1;33m%s\n%s\033[0m\n' "Render sahifasida External Database URL yonidagi nusxalash belgisini bosing," "keyin shu qora oynada o'ng tugmani bir marta va Enter ni bosing (yozuv ko'rinmaydi):"
      IFS= read -rs url || fail "manzil kiritilmadi"
      echo
      url="${url//[$'\r\n\t ']/}"
      [[ "$url" =~ ^postgres(ql)?://[^@]+@${RENDER_HOST_RE:-[A-Za-z0-9.-]+\.render\.com}(:[0-9]+)?/[A-Za-z0-9_]+$ ]] || { echo "Bu baza manzili emas, qayta urinib ko'ring."; continue; }
      printf '%s?sslmode=%s' "$url" "${RENDER_SSL:-require}" > .render-db
      unset url
    fi
    if [[ "$(render_pg 'exec psql -X -At -c "select 1" "$URL"' < /dev/null 2> /dev/null)" == 1 ]]; then break; fi
    rm -f .render-db
    echo "Render bazasiga ulanmadi, qayta urinib ko'ring."
  done
  printf '\n\033[1;32m%s\033[0m\n' "Rahmat, sizdan boshqa narsa kerak emas. Bu oynani yopmay turing."
  # Алоқа узилса ҳам иш давом этади.
  setsid nohup bash deploy/sinov.sh ishla > "$LOG" 2>&1 < /dev/null &
  tail -n +1 -f "$LOG" --pid="$!"
  exit 0
fi

trap 'echo "SINOV XATO (qator $LINENO)"' ERR
step "Dasturlar yig'ilmoqda"
export BUILDKIT_PROGRESS=plain
docker network inspect almashaman-sinov-edge > /dev/null 2>&1 || docker network create almashaman-sinov-edge > /dev/null
s=$SECONDS
# Навбат билан: 4 ГБ хотирада иккаласи бирга йиғилмасин.
dc "$ENVF" build almashaman-api > /var/log/almashaman-build-api.log 2>&1 || { tail -25 /var/log/almashaman-build-api.log; false; }
echo "API yig'ildi: $((SECONDS - s)) s"; s=$SECONDS
dc "$ENVF" build almashaman-web > /var/log/almashaman-build-web.log 2>&1 || { tail -25 /var/log/almashaman-build-web.log; false; }
echo "Sayt yig'ildi: $((SECONDS - s)) s"
step "Baza nusxasi"
bash deploy/load-db.sh "$ENVF" || [[ $? -eq 3 ]]
step "Ishga tushirish"
s=$SECONDS
dc "$ENVF" up -d > /dev/null 2>&1
wait_healthy "$ENVF" almashaman-api 120 || { dc "$ENVF" logs --tail 30 almashaman-api; false; }
wait_web "$ENVF" 60 || { dc "$ENVF" logs --tail 30 almashaman-web; false; }
echo "API va sayt javob berdi: $((SECONDS - s)) s"
step "Zaxira nusxa va uni tiklab ko'rish"
bash deploy/backup.sh "$ENVF"
step "Holat"
docker stats --no-stream --format '{{.Name}}  {{.MemUsage}}'
free -m | head -3
df -h / | tail -1
echo
echo "SINOV TAYYOR: http://localhost:3300"
