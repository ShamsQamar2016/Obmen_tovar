# Умумий ёрдамчи функциялар (deploy/*.sh). Хабарлар лотинда: сервер экранида кирилл бузилиб чиқиши мумкин.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
step() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
fail() { printf '\033[1;31mXATO: %s\033[0m\n' "$*" >&2; exit 1; }

# .env'даги қиймат (бирлик тирноқсиз).
get_env() { # $1 файл, $2 калит
  [[ -f "$1" ]] || return 0
  python3 -I -c '
import sys
v = ""
for line in open(sys.argv[1], encoding="utf-8"):
    k, sep, x = line.rstrip("\n").partition("=")
    if sep and k == sys.argv[2]:
        v = x[1:-1] if len(x) > 1 and x[0] == x[-1] == "\x27" else x
print(v)' "$1" "$2"
}
# .env'га КАЛИТ='қиймат' ёзади (бор бўлса алмаштиради). Қиймат стандарт киришдан олинади: экранда ва рўйхатларда кўринмасин.
put_env() { # $1 файл, $2 калит
  python3 -I -c '
import os, sys
path, key = sys.argv[1], sys.argv[2]
val = sys.stdin.read().rstrip("\n")
if "\n" in val or "\x27" in val: sys.exit("qiymat yaroqsiz: " + key)
rows = [r for r in (open(path, encoding="utf-8").read().splitlines() if os.path.exists(path) else []) if not r.startswith(key + "=")]
rows.append(key + "=\x27" + val + "\x27")
tmp = path + ".tmp"
fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
with os.fdopen(fd, "w", encoding="utf-8") as f: f.write("\n".join(rows) + "\n")
os.replace(tmp, path)' "$1" "$2"
}

has_env() { [[ -n "$(get_env "$1" "$2")" ]]; }

# compose буйруғи: dc ENVFILE ...
dc() { local e="$1"; shift; docker compose --env-file "$e" -f "$ROOT/deploy/compose.yml" ${COMPOSE_EXTRA:+-f "$COMPOSE_EXTRA"} "$@"; }

# Базага SQL: sql ENVFILE БАЗА "..."
sql() { dc "$1" exec -T almashaman-db psql -X -q -At -v ON_ERROR_STOP=1 -U obmen -d "$2" -c "$3" < /dev/null; }

# Ҳар бир жадвал: номи, қаторлар сони ва мазмунининг изи (md5). Икки база бир хил бўлса, рўйхат ҳам бир хил.
FINGERPRINT_SQL="select format('select %L, count(*), coalesce(md5(string_agg(md5(t::text), '''' order by md5(t::text) collate \"C\")), ''-'') from %I.%I t', tablename, schemaname, tablename) from pg_tables where schemaname='public' order by tablename collate \"C\" \\gexec"

# Render'даги базага уланадиган контейнер. Манзил .render-db файлида (фақат root ўқийди), буйруқ қаторида кўринмайди.
PG_IMAGE="${PG_IMAGE:-postgres:16-bookworm}"
render_pg() { # $1 — контейнер ичидаги sh буйруғи, манзил "$URL"
  docker run --rm -i --network "${RENDER_PG_NET:-bridge}" -e PGCONNECT_TIMEOUT=20 -v "$ROOT/.render-db:/run/url:ro" "$PG_IMAGE" \
    sh -c 'URL="$(cat /run/url)"; '"$1"
}

wait_healthy() { # $1 env, $2 хизмат, $3 секунд
  local id s i
  for ((i = 0; i < $3; i += 2)); do
    id="$(dc "$1" ps -q "$2" 2> /dev/null || true)"
    if [[ -n "$id" ]]; then
      s="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$id")"
      [[ "$s" == healthy ]] && return 0
    fi
    sleep 2
  done
  return 1
}
wait_web() { # $1 env, $2 секунд
  local port i
  port="$(get_env "$1" WEB_PORT)"
  for ((i = 0; i < $2; i += 2)); do
    curl -fsS -m 10 -o /dev/null "http://127.0.0.1:$port/" 2> /dev/null && return 0
    sleep 2
  done
  return 1
}
