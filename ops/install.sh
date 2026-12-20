#!/usr/bin/env bash
# Fresh dedicated Ubuntu 24.04 ECS only. DNS and certificates must be ready.
set -euo pipefail
cd /opt/biosample
[[ $EUID == 0 && ${1:-} =~ ^[A-Za-z0-9.-]+\.[A-Za-z]+$ ]]
conf=/etc/biosample
[[ -s $conf/fullchain.pem && -s $conf/private.key && ! -e $conf/app.env ]]
[[ ! -d /var/lib/mysql && ! -e /etc/nginx/sites-enabled/biosample ]] || { echo 'Fresh ECS required'; exit 1; }
chmod 700 "$conf"
chmod 600 "$conf/private.key"
openssl x509 -in "$conf/fullchain.pem" -noout -checkhost "$1" | grep -F 'does match'
apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y python3-venv mysql-server nginx logrotate libdigest-sha-perl dnsutils
useradd --system --home-dir /run/biosample --shell /usr/sbin/nologin biosample
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
printf '[mysqld]\nport=13306\nbind-address=127.0.0.1\nmysqlx=0\n' > /etc/mysql/mysql.conf.d/zz-biosample.cnf
systemctl restart mysql
umask 077
pw=$(openssl rand -hex 24)
bp=$(openssl rand -hex 24)
mysql <<SQL
CREATE DATABASE biosample CHARACTER SET utf8mb4;
CREATE USER 'bio'@'127.0.0.1' IDENTIFIED BY '$pw';
GRANT SELECT,INSERT,UPDATE,DELETE,CREATE ON biosample.* TO 'bio'@'127.0.0.1';
CREATE USER 'bio_backup'@'127.0.0.1' IDENTIFIED BY '$bp';
GRANT SELECT, SHOW VIEW ON biosample.* TO 'bio_backup'@'127.0.0.1';
SQL
printf 'DB_HOST=127.0.0.1\nDB_PORT=13306\nDB_PASSWORD=%s\n' "$pw" > "$conf/app.env"
printf '[client]\nhost=127.0.0.1\nport=13306\nuser=bio_backup\npassword=%s\n' "$bp" > "$conf/backup.cnf"
printf '[client]\nuser=root\nprotocol=socket\n' > "$conf/restore.cnf"
openssl rand -hex 16 > "$conf/initial-admin"
DB_HOST=127.0.0.1 DB_PASSWORD="$pw" ADMIN_PASSWORD="$(cat "$conf/initial-admin")" .venv/bin/python setup_db.py
mysql -e "REVOKE CREATE ON biosample.* FROM 'bio'@'127.0.0.1';"
umask 022
install -d /var/www/biosample /var/log/bioedge
install -m 644 web/* /var/www/biosample/
install -m 644 ops/*.service ops/*.timer /etc/systemd/system/
install -m 644 ops/logrotate /etc/logrotate.d/biosample
sed "s/DOMAIN/$1/g" ops/nginx.conf > /etc/nginx/sites-available/biosample
ln -s /etc/nginx/sites-available/biosample /etc/nginx/sites-enabled/biosample
nginx -t
systemctl daemon-reload
systemctl enable --now biosample.service nginx
systemctl reload nginx
if [[ -s $conf/remote ]]; then
    systemctl start biosample-backup.service
    systemctl enable --now biosample-backup.timer
else
    echo 'No remote backup configured. See ops/README.md'
fi
