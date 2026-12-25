#!/usr/bin/env bash
# GitHub'даги main янгиланса, серверга қўяди (cron ҳар 3 дақиқада чақиради; Render'даги каби «push = жонли»).
# Аввал GitHub'даги текширув (CI) яшил бўлишини кутади. Янгиси жавоб бермаса, аввалги ҳолига ўзи қайтади.
#   bash deploy/update.sh            # янгиси бўлса қўяди
#   bash deploy/update.sh --majbur   # янгиси бўлмаса ҳам қайта йиғади, CI'ни кутмайди
# Функция ичида: git reset ишлаётган скриптнинг ўзини алмаштирса ҳам, хотирадаги нусхаси охиригача бажарилади.
set -euo pipefail
. "$(dirname "$0")/lib.sh"
cd "$ROOT"
ENVF="${ENVF:-$ROOT/.env}"; BRANCH="${BRANCH:-main}"; REPO="${REPO:-ShamsQamar2016/Obmen_tovar}"

main() {
  exec 9> /run/almashaman-update.lock
  flock -n 9 || exit 0
  git fetch -q origin "$BRANCH"
  local old new ci stack s
  old="$(git rev-parse HEAD)"; new="$(git rev-parse FETCH_HEAD)"
  if [[ "${1:-}" != --majbur ]]; then
    [[ "$old" != "$new" ]] || exit 0
    [[ "$(cat .rad-etilgan 2> /dev/null)" != "$new" ]] || exit 0
    ci="$(curl -fsS -m 20 "${GH_API:-https://api.github.com}/repos/$REPO/commits/$new/check-runs" | python3 -I -c '
import json, sys
r = [x for x in json.load(sys.stdin)["check_runs"] if x["name"] == "check"]
print("kutish" if not r or any(x["status"] != "completed" for x in r) else "ok" if all(x["conclusion"] == "success" for x in r) else "xato")')"
    [[ "$ci" != kutish ]] || exit 0
    if [[ "$ci" == xato ]]; then echo "$new" > .rad-etilgan; echo "$(date '+%F %T') ${new:0:7}: tekshiruv qizil, qo'yilmadi"; exit 1; fi
  fi
  stack="$(get_env "$ENVF" STACK)"
  echo "$(date '+%F %T') ${old:0:7} -> ${new:0:7}"
  for s in api web; do docker tag "$stack-$s:latest" "$stack-$s:oldingi" 2> /dev/null || true; done
  back() {
    echo "Yangisi ishlamadi, avvalgisiga qaytaryapman."
    git reset -q --hard "$old"; echo "$new" > .rad-etilgan
    for s in api web; do docker tag "$stack-$s:oldingi" "$stack-$s:latest" 2> /dev/null || true; done
    dc "$ENVF" up -d --no-build > /dev/null 2>&1 || true
    if wait_healthy "$ENVF" almashaman-api 120 && wait_web "$ENVF" 60; then echo "Avvalgi holat tiklandi."; else echo "DIQQAT: avvalgi holat ham javob bermayapti."; fi
    exit 1
  }
  git reset -q --hard "$new"
  { dc "$ENVF" build almashaman-api && dc "$ENVF" build almashaman-web; } > /var/log/almashaman-build.log 2>&1 || { tail -15 /var/log/almashaman-build.log; back; }
  dc "$ENVF" up -d --no-build > /dev/null 2>&1 || back
  wait_healthy "$ENVF" almashaman-api 120 || back
  wait_web "$ENVF" 60 || back
  rm -f .rad-etilgan
  docker image prune -f > /dev/null
  docker builder prune -f --filter until=168h > /dev/null 2>&1 || true
  echo "$(date '+%F %T') yangilandi: $(git log -1 --format='%h %s')"
  exit 0
}
main "$@"
