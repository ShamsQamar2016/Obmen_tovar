#!/usr/bin/env bash
# Серверда Almashaman учун жой борми ва керакли хизматларга уланиш борми? Ҳеч нарсани ўзгартирмайди.
#   bash deploy/check.sh
set -uo pipefail
mb() { awk -v k="$1" '$1 == k":" { print int($2 / 1024) }' /proc/meminfo; }
avail=$(mb MemAvailable); swap=$(mb SwapFree); disk=$(df -Pm / | awk 'NR == 2 { print $4 }')
echo "Xotira: jami $(mb MemTotal) MB, bo'sh $avail MB; swap bo'sh $swap MB; disk bo'sh $disk MB; CPU $(nproc), yuklama $(cut -d' ' -f1-3 /proc/loadavg)"
echo; echo "Ishlab turganlar:"; docker ps --format '{{.Names}}  {{.Status}}'
echo; docker stats --no-stream --format '{{.Name}}  {{.MemUsage}}  CPU {{.CPUPerc}}'
echo; docker system df
echo; echo "Portlar:"; ss -ltnH | awk '{ print $4 }' | sort -u | tr '\n' ' '; echo
echo; echo "Tashqi xizmatlar (000 = ulanmadi):"
for u in https://api.telegram.org https://api.anthropic.com/v1/models https://api.resend.com https://www.googleapis.com/oauth2/v3/certs https://api.github.com https://api.indexnow.org https://hc-ping.com https://obmen-tovar-api.onrender.com/health; do
  printf '  %s  %s\n' "$(curl -s -m 12 -o /dev/null -w '%{http_code} %{time_total}s' "$u")" "$u"
done
if ((avail + swap < 2200)); then echo "YETMAYDI: xotira kam ($avail + $swap MB, kamida 2200 kerak)"; exit 1; fi
if ((avail < 700)); then echo "YETMAYDI: bo'sh xotira kam ($avail MB, kamida 700 kerak)"; exit 1; fi
if ((disk < 12000)); then echo "YETMAYDI: disk kam ($disk MB, kamida 12000 kerak)"; exit 1; fi
echo "JOY YETADI"
