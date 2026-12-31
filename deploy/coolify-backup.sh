#!/usr/bin/env bash
# Daily backup of Zona Gol on the Coolify VPS, run as root by cron
# (see deploy/COOLIFY.md). Same layout as deploy/backup.sh, so
# deploy/restore.sh can restore it:
#   db.dump               pg_dump custom format, checked with pg_restore --list
#   media_public.tar.gz   logos and photos
#   media_private.tar.gz  identity documents (sensitive)
#   SHA256SUMS            integrity check
# The repository is not on the server: copy this file to /root/zona-backup.sh.
# It stops unless exactly one db- container and one volume of each kind
# exist, so it never touches Coolify's own database. A failed run removes
# its partial backup. coolify-offsite.sh copies it off the server, encrypted.
set -euo pipefail
BACKUPS=${BACKUPS:-/root/backups}
KEEP_DAYS=${KEEP_DAYS:-14}

one() { # exactly one match, or stop
	local n
	n=$(printf '%s\n' "$2" | grep -c . || true)
	[ "$n" -eq 1 ] || { echo "expected one $1, found $n: $2" >&2; exit 1; }
}
DB=$(docker ps --format '{{.Names}}' | grep '^db-' || true)
one "db container" "$DB"
PUB=$(docker volume ls -q | grep -E 'media[_-]public$' || true)
one "media_public volume" "$PUB"
PRIV=$(docker volume ls -q | grep -E 'media[_-]private$' || true)
one "media_private volume" "$PRIV"

umask 077
dest="$BACKUPS/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$dest"
# EXIT, not ERR: an ERR trap does not fire for every failure under set -e
# (a failing subshell, for one), and a partial backup must never stay.
trap 'rc=$?; if [ "$rc" -ne 0 ]; then echo "backup FAILED, removing $dest" >&2; rm -rf "$dest"; fi' EXIT

docker exec "$DB" pg_dump -U zona -d zona --format=custom --no-owner >"$dest/db.dump"
[ -s "$dest/db.dump" ]
docker exec -i "$DB" pg_restore --list <"$dest/db.dump" >/dev/null
docker run --rm -v "$PUB:/v:ro" -v "$dest:/b" alpine tar czf /b/media_public.tar.gz -C /v .
docker run --rm -v "$PRIV:/v:ro" -v "$dest:/b" alpine tar czf /b/media_private.tar.gz -C /v .
(cd "$dest" && sha256sum db.dump media_public.tar.gz media_private.tar.gz >SHA256SUMS)
chmod 600 "$dest"/*
find "$BACKUPS" -mindepth 1 -maxdepth 1 -type d -name '20*' -mtime +"$KEEP_DAYS" -exec rm -rf {} +
echo "$(date +%Y-%m-%dT%H:%M:%S%z) ok $dest $(du -sh "$dest" | cut -f1)"
