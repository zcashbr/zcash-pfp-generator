#!/usr/bin/env bash
# Backup do banco (mysqldump) e das imagens, com retenção — e limpeza das
# composições temporárias (media/branded). Rode pelo cron do usuário de deploy:
#
#   15 3 * * * /opt/pfp/New/pfp-vps/deploy/backup.sh >> /var/log/pfp-backup.log 2>&1
#
# Os arquivos ficam NESTA máquina. Copie-os para fora (restic, rclone, rsync
# para outro host) — backup no mesmo disco não sobrevive à perda da VPS.
set -euo pipefail
umask 077

cd "$(dirname "$0")/.."

BACKUP_DIR="${BACKUP_DIR:-./backups}"
MEDIA_DIR="${MEDIA_DIR:-./data/media}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
BRANDED_KEEP_DAYS="${BRANDED_KEEP_DAYS:-7}"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"

mkdir -p "$BACKUP_DIR"

# A senha já existe dentro do container; não aparece em argumentos nem em logs.
docker compose exec -T mysql sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysqldump -uroot --single-transaction --no-tablespaces "$MYSQL_DATABASE"' \
  | gzip > "$BACKUP_DIR/db-$stamp.sql.gz.part"
mv "$BACKUP_DIR/db-$stamp.sql.gz.part" "$BACKUP_DIR/db-$stamp.sql.gz"

# Os logos estão no git (assets/logos); aqui só as imagens geradas pelos usuários.
tar -C "$MEDIA_DIR" -czf "$BACKUP_DIR/media-$stamp.tar.gz.part" generated
mv "$BACKUP_DIR/media-$stamp.tar.gz.part" "$BACKUP_DIR/media-$stamp.tar.gz"

# Retenção dos backups e das composições com logo (só existem na tela do usuário).
find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'db-*' -o -name 'media-*' \) -mtime +"$KEEP_DAYS" -delete
find "$MEDIA_DIR/branded" -maxdepth 1 -type f -name '*.png' -mtime +"$BRANDED_KEEP_DAYS" -delete

echo "[$stamp] backup concluído em $BACKUP_DIR"