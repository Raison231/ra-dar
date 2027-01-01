#!/usr/bin/env bash
# Платформа «Дом»: ставит Postgres на сервер и переносит в него базу платформы. Запуск от root, можно повторять.
#   curl -fsSL https://raw.githubusercontent.com/Raison231/ra-dar/main/server/dom-pg-setup.sh | bash
# РаДар, его база и настройки не меняются. Если что-то не выйдет, платформа продолжит работать на прежней базе.
set -euo pipefail
APP=/opt/ra-dar; DIR=/var/lib/ra-dar/dom; LIB=/opt/dom-pg; BK=/var/backups/dom; DB=dom_platform
say(){ printf '\n\033[1;33m▸ %s\033[0m\n' "$*"; }
main(){
[ "$(id -u)" = 0 ] || { echo "Запустите от root"; exit 1; }
[ -f "$APP/dom-db.js" ] && [ -d "$DIR" ] || { echo "Платформа на этом сервере не найдена, ничего не изменено."; exit 1; }
if [ -f "$DIR/pg.active" ]; then echo "Postgres уже подключён, обновляю только ежедневную копию."; fi
free_mb=$(df -Pm /var | awk 'NR==2{print $4}'); [ "$free_mb" -gt 1500 ] || { echo "На диске свободно ${free_mb} МБ, нужно хотя бы 1500. Ничего не изменено."; exit 1; }
export DEBIAN_FRONTEND=noninteractive

say "Postgres"
fresh=0
if ! ls /usr/lib/postgresql/*/bin/postgres >/dev/null 2>&1; then apt-get update -qq </dev/null; apt-get install -y -qq postgresql </dev/null >/dev/null; fresh=1; fi
if [ $fresh = 1 ]; then # сервер небольшой: скромная память, только для своих программ
  for d in /etc/postgresql/*/main/conf.d; do printf "listen_addresses='localhost'\nmax_connections=30\nshared_buffers=48MB\nwork_mem=4MB\nmaintenance_work_mem=32MB\n" > "$d/dom.conf"; done
  systemctl restart postgresql
fi
systemctl enable --now postgresql >/dev/null 2>&1 || true
cd /; pq(){ runuser -u postgres -- psql -v ON_ERROR_STOP=1 -qtAX "$@" </dev/null; }
for _ in $(seq 30); do pq -c 'select 1' >/dev/null 2>&1 && break; sleep 1; done
PORT=$(pq -c 'show port')

say "База платформы"
if [ ! -f "$DIR/pg.json" ]; then
  PASS=$(od -An -N24 -tx1 /dev/urandom | tr -d ' \n')
  [ "$(pq -c "select 1 from pg_roles where rolname='$DB'")" = 1 ] || pq -c "create role $DB login connection limit 20"
  runuser -u postgres -- psql -v ON_ERROR_STOP=1 -qX <<<"alter role $DB password '$PASS'"
  [ "$(pq -c "select 1 from pg_database where datname='$DB'")" = 1 ] || pq -c "create database $DB owner $DB encoding 'UTF8' template template0"
  pq -c "revoke all on database $DB from public"
  mkdir -p "$LIB"; (cd "$LIB"; [ -f package.json ] || echo '{"private":true}' > package.json; npm install --silent --no-audit --no-fund --ignore-scripts pg@8.23.1 </dev/null); chmod -R a+rX "$LIB"
  umask 077; printf '{"url":"postgres://%s:%s@127.0.0.1:%s/%s","module":"%s/node_modules/pg"}\n' "$DB" "$PASS" "$PORT" "$DB" "$LIB" > "$DIR/pg.json.new"
  chown radar:radar "$DIR/pg.json.new"; mv "$DIR/pg.json.new" "$DIR/pg.json"; umask 022
fi

say "Копия каждую ночь"
mkdir -p "$BK"; chown postgres "$BK"; chmod 700 "$BK"
cat > /usr/local/sbin/dom-backup <<EOS
#!/usr/bin/env bash
# копия базы платформы, хранятся 14 последних. Вернуть: pg_restore -d $DB --clean файл
set -euo pipefail
[ -f $DIR/pg.active ] || exit 0
cd /; f=$BK/dom-\$(date +%F).dump
runuser -u postgres -- sh -c "pg_dump -Fc $DB > \$f.tmp && pg_restore -l \$f.tmp >/dev/null && mv \$f.tmp \$f"
ls -1t $BK/dom-*.dump | tail -n +15 | xargs -r rm -f
touch $DIR/pg.backup; chown radar:radar $DIR/pg.backup
EOS
chmod 755 /usr/local/sbin/dom-backup
printf '[Unit]\nDescription=Копия базы платформы\n[Service]\nType=oneshot\nExecStart=/usr/local/sbin/dom-backup\n' > /etc/systemd/system/dom-backup.service
printf '[Unit]\nDescription=Копия базы платформы каждую ночь\n[Timer]\nOnCalendar=*-*-* 00:20:00 UTC\nPersistent=true\n[Install]\nWantedBy=timers.target\n' > /etc/systemd/system/dom-backup.timer
systemctl daemon-reload; systemctl enable --now dom-backup.timer >/dev/null 2>&1

if [ ! -f "$DIR/pg.active" ]; then
  say "Перенос данных"
  pkill -u radar -f "$APP/dom-server.js" || true   # мост РаДар сам поднимет платформу заново, сам РаДар не перезапускается
  for _ in $(seq 60); do [ -f "$DIR/pg.active" ] && break; sleep 1; done
fi
if [ -f "$DIR/pg.active" ]; then
  /usr/local/sbin/dom-backup; say "Готово"; echo "Платформа работает на Postgres, людей в базе: $(pq -d $DB -c 'select count(*) from users'). Первая копия: $(ls -1t $BK/dom-*.dump | head -1)"
else say "Не получилось"; echo "Платформа продолжает работать на прежней базе, данные целы. Пришлите эти строки:"; journalctl -u ra-dar -n 15 --no-pager 2>/dev/null | grep dom || true; exit 1; fi
}
main
