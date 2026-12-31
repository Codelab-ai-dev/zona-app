#!/usr/bin/env bash
# Copies a backup made by coolify-backup.sh off the VPS, encrypted, with
# rclone. Run as root by cron right after a successful backup (see
# deploy/COOLIFY.md, "Copia fuera del VPS"):
#   /root/zona-backup.sh && /root/zona-offsite.sh
#
# OFFSITE_REMOTE must be an rclone *crypt* remote (for example
# "zona-offsite:" wrapping a Backblaze B2 bucket): the backups contain
# identity documents, so nothing leaves the server unencrypted. The script
# refuses any other remote type.
#
# Steps: check SHA256SUMS locally, upload to <remote>/<timestamp> without
# overwriting anything already there, then verify the encrypted copy
# against the local files (rclone cryptcheck). It never deletes remote
# data: retention is a lifecycle rule in the bucket, and the VPS key has no
# deleteFiles. At most it can hide files, which the bucket keeps 30 more
# days, so a key stolen from this server cannot erase the off-site history
# before someone notices.
#
# Usage: zona-offsite.sh [backup-dir]   (default: newest in $BACKUPS)
# Log: one line ending in "offsite ok <name> <size>" or "offsite FAILED".
set -euo pipefail
BACKUPS=${BACKUPS:-/root/backups}
REMOTE=${OFFSITE_REMOTE:-zona-offsite:}
RCLONE=${RCLONE:-rclone}

ts() { date +%Y-%m-%dT%H:%M:%S%z; }
# shellcheck disable=SC2154 # rc is set inside the trap
trap 'rc=$?; [ "$rc" -eq 0 ] || echo "$(ts) offsite FAILED (exit $rc)" >&2' EXIT
die() { echo "$(ts) $*" >&2; exit 1; }

case $REMOTE in
*:) ;;
*) die "OFFSITE_REMOTE must be a remote root ending in ':' (got '$REMOTE')" ;;
esac
command -v "${RCLONE%% *}" >/dev/null || die "rclone not found (RCLONE=$RCLONE)"
type=$($RCLONE config show "${REMOTE%:}" 2>/dev/null | sed -n 's/^type *= *//p')
[ "$type" = crypt ] || die "remote '$REMOTE' must be an rclone crypt remote (type: '${type:-missing}')"

src=${1:-$(find "$BACKUPS" -mindepth 1 -maxdepth 1 -type d -name '20*' | sort | tail -n 1)}
[ -n "$src" ] && [ -d "$src" ] || die "no backup found in $BACKUPS"
name=$(basename "$src")
[[ $name =~ ^[0-9]{8}-[0-9]{6}$ ]] || die "unexpected backup name '$name'"
for f in db.dump media_public.tar.gz media_private.tar.gz SHA256SUMS; do
	[ -s "$src/$f" ] || die "$src is incomplete: missing $f"
done
(cd "$src" && sha256sum --check --quiet SHA256SUMS) || die "$src fails its checksums"

# --immutable: never overwrite or change a file that already exists off-site.
$RCLONE copy --immutable "$src" "$REMOTE$name"
# Compares the encrypted copy with the local files (hashes, not just sizes).
$RCLONE cryptcheck "$src" "$REMOTE$name"

echo "$(ts) offsite ok $name $(du -sh "$src" | cut -f1)"
