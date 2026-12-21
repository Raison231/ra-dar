#!/usr/bin/env bash
# РаДар API — установка на сервер (Ubuntu/Debian, запуск от root).
#   curl -fsSL https://raw.githubusercontent.com/Raison231/ra-dar/main/server/install.sh | ADMIN_PASS='пароль' bash
# Повторный запуск = обновление (база и пароль сохраняются).
set -euo pipefail
DOMAIN="${DOMAIN:-api.ra-dar.club}"; PORT="${PORT:-8787}"; DIR=/opt/ra-dar; DATA=/var/lib/ra-dar
RAW=https://raw.githubusercontent.com/Raison231/ra-dar/main/server
say(){ printf '\n\033[1;33m▸ %s\033[0m\n' "$*"; }
[ "$(id -u)" = 0 ] || { echo "Запусти от root"; exit 1; }

say "Node.js 22"
need_node=1
if command -v node >/dev/null; then v=$(node -p 'process.versions.node'); IFS=. read -r a b _ <<<"$v"; { [ "$a" -gt 22 ] || { [ "$a" = 22 ] && [ "$b" -ge 13 ]; }; } && need_node=0; fi
if [ $need_node = 1 ]; then curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null; apt-get install -y nodejs >/dev/null; fi
node -v

say "Файлы сервера"
id radar >/dev/null 2>&1 || useradd --system --home "$DATA" --shell /usr/sbin/nologin radar
mkdir -p "$DIR" "$DATA"; chown radar:radar "$DATA"
for f in $(curl -fsSL "$RAW/FILES?$(date +%s)"); do curl -fsSL "$RAW/$f?$(date +%s)" -o "$DIR/$f"; done
if [ ! -f /etc/ra-dar.env ]; then
  PASS="${ADMIN_PASS:-$(head -c 9 /dev/urandom | base64 | tr -d '/+=' | head -c 10)}"
  printf 'PORT=%s\nDB=%s/ra.db\nADMIN_LOGIN=ra\nADMIN_PASS=%s\n' "$PORT" "$DATA" "$PASS" > /etc/ra-dar.env; chmod 600 /etc/ra-dar.env
  FIRST=1
else FIRST=0; PASS=$(grep ADMIN_PASS /etc/ra-dar.env | cut -d= -f2-); fi

cat > /etc/systemd/system/ra-dar.service <<EOF
[Unit]
Description=RaDar API
After=network.target
[Service]
EnvironmentFile=/etc/ra-dar.env
ExecStart=$(command -v node) --no-warnings $DIR/server.js
User=radar
Restart=always
RestartSec=2
MemoryMax=400M
[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload; systemctl enable ra-dar >/dev/null 2>&1; systemctl restart ra-dar; sleep 1.5
curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null && echo "API работает на порту $PORT" || { journalctl -u ra-dar -n 30 --no-pager; exit 1; }

say "Автообновление с GitHub (каждые 3 минуты)"
cat > "$DIR/update.sh" <<'EOF'
#!/usr/bin/env bash
# РаДар: берёт свежие файлы сервера из GitHub, проверяет и перезапускает только если что-то изменилось. При сбое — откат.
set -uo pipefail
DIR=/opt/ra-dar; RAW=https://raw.githubusercontent.com/Raison231/ra-dar/main/server; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
LIST=$(curl -fsSL "$RAW/FILES?$(date +%s)") || exit 0
for f in $LIST; do case "$f" in *[!a-zA-Z0-9._-]*) exit 0;; esac; curl -fsSL "$RAW/$f?$(date +%s)" -o "$T/$f" || exit 0; node --check "$T/$f" || exit 0; done
ch=0; for f in $LIST; do cmp -s "$T/$f" "$DIR/$f" || ch=1; done; [ $ch = 1 ] || exit 0
mkdir -p "$DIR/prev"; for f in $LIST; do [ -f "$DIR/$f" ] && cp "$DIR/$f" "$DIR/prev/$f"; cp "$T/$f" "$DIR/$f"; done
systemctl restart ra-dar; sleep 2
if curl -fsS "http://127.0.0.1:$(grep ^PORT= /etc/ra-dar.env | cut -d= -f2)/api/health" >/dev/null; then logger -t ra-dar "обновлено с GitHub"
else cp "$DIR"/prev/* "$DIR"/; systemctl restart ra-dar; logger -t ra-dar "обновление не запустилось — откат"; fi
EOF
chmod 755 "$DIR/update.sh"
cat > /etc/systemd/system/ra-dar-update.service <<EOF
[Unit]
Description=RaDar API auto-update
[Service]
Type=oneshot
ExecStart=$DIR/update.sh
EOF
cat > /etc/systemd/system/ra-dar-update.timer <<EOF
[Unit]
Description=RaDar API auto-update timer
[Timer]
OnBootSec=2min
OnUnitActiveSec=3min
[Install]
WantedBy=timers.target
EOF
systemctl daemon-reload; systemctl enable --now ra-dar-update.timer >/dev/null 2>&1 && echo "Автообновление включено: изменения из GitHub приезжают сами (журнал: journalctl -t ra-dar)"

say "HTTPS для $DOMAIN"
if systemctl is-active --quiet nginx; then
  cat > /etc/nginx/sites-available/ra-dar-api <<EOF
server {
  listen 80; server_name $DOMAIN;
  client_max_body_size 2m;
  location / { proxy_pass http://127.0.0.1:$PORT; proxy_http_version 1.1; proxy_set_header Host \$host; proxy_set_header X-Forwarded-For \$remote_addr; proxy_set_header Connection ''; proxy_buffering off; proxy_read_timeout 1h; }
}
EOF
  ln -sf /etc/nginx/sites-available/ra-dar-api /etc/nginx/sites-enabled/ra-dar-api; nginx -t && systemctl reload nginx
  command -v certbot >/dev/null || apt-get install -y certbot python3-certbot-nginx >/dev/null
  certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email --redirect || echo "!! Сертификат не выпущен: проверь, что A-запись $DOMAIN указывает на этот сервер, и запусти скрипт ещё раз."
elif ss -ltn | grep -q ':443 ' && ! systemctl is-active --quiet caddy; then
  echo "!! Порт 443 занят не nginx и не caddy. Направь $DOMAIN на 127.0.0.1:$PORT в своём прокси вручную."
else
  if ! command -v caddy >/dev/null; then apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl gnupg >/dev/null
    curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg --yes
    curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list; apt-get update >/dev/null; apt-get install -y caddy >/dev/null; fi
  grep -q "$DOMAIN" /etc/caddy/Caddyfile 2>/dev/null || printf '\n%s {\n  reverse_proxy 127.0.0.1:%s {\n    flush_interval -1\n  }\n}\n' "$DOMAIN" "$PORT" >> /etc/caddy/Caddyfile
  systemctl reload caddy || systemctl restart caddy
fi

IP=$(curl -fsS4 https://api.ipify.org || hostname -I | awk '{print $1}')
say "Готово"
echo "  Адрес API:   https://$DOMAIN"
echo "  IP сервера:  $IP  (A-запись api → этот IP в GoDaddy)"
[ "$FIRST" = 1 ] && echo "  Кабинет Ра:  логин ra / пароль $PASS" || echo "  Кабинет Ра:  логин и пароль не менялись"
echo "  Обновить:    запусти эту же команду ещё раз"
