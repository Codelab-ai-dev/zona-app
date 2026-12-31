#!/usr/bin/env bash
# Restore drill: restores an off-site backup into an ISOLATED stack and
# measures how long it takes and how old the data is. Run it on a machine
# that is not production (a laptop or a spare VM), from the repo root:
#
#   deploy/restore-drill.sh                     # newest backup in $OFFSITE_REMOTE
#   deploy/restore-drill.sh 20270105-093000     # that backup from $OFFSITE_REMOTE
#   deploy/restore-drill.sh backups/<timestamp> # a backup already downloaded
#
# The drill uses its own Compose project (zona-drill), volumes and ports
# (web 127.0.0.1:18088, API 127.0.0.1:18080), so a local `make up` stack
# keeps its data. The rclone crypt remote on this machine must be set up
# from the password manager, not copied from the VPS: that also proves the
# encryption passwords can recover the data. See OPERACION_Y_SOPORTE.md §4.2.
#
# It prints a row for the drill table and leaves the stack running for the
# manual checks. Remove it afterwards with the command it prints.
set -euo pipefail
cd "$(dirname "$0")/.."

REMOTE=${OFFSITE_REMOTE:-zona-offsite:}
RCLONE=${RCLONE:-rclone}
PROJECT=zona-drill
WEB=${DRILL_HTTP_BIND:-127.0.0.1:18088}
API=${DRILL_API_BIND:-127.0.0.1:18080}
die() { echo "drill: $*" >&2; exit 1; }

[[ -f deploy/.env ]] || die "deploy/.env is missing: run 'make env' first"
if grep -q '^APP_ENV=production' deploy/.env; then
	die "deploy/.env says APP_ENV=production: run the drill on a machine that is not production"
fi

# 1. Get the backup.
arg=${1:-}
downloaded=
if [[ -n $arg && -d $arg ]]; then
	dir=$arg
else
	downloaded=1
	command -v "${RCLONE%% *}" >/dev/null || die "rclone not found (RCLONE=$RCLONE)"
	name=$arg
	if [[ -z $name ]]; then
		name=$($RCLONE lsf --dirs-only "$REMOTE" | tr -d / | grep -E '^[0-9]{8}-[0-9]{6}$' | sort | tail -n 1 || true)
		[[ -n $name ]] || die "no backups found in $REMOTE"
	fi
	[[ $name =~ ^[0-9]{8}-[0-9]{6}$ ]] || die "unexpected backup name '$name'"
	dir=backups/drill-$name
	echo "→ Downloading $REMOTE$name"
	umask 077
	mkdir -p "$dir"
	$RCLONE copy "$REMOTE$name" "$dir"
	chmod 600 "$dir"/*
fi
name=$(basename "$dir")
name=${name#drill-}

# 2. Age of the data (RPO observed): when the dump was written. rclone keeps
# the file's modification time on upload and download, and unlike the folder
# name it does not depend on the server's time zone.
mtime=$(stat -c %Y "$dir/db.dump" 2>/dev/null || stat -f %m "$dir/db.dump")
age_h=$(( ($(date +%s) - mtime) / 3600 ))

# 3. Isolated stack. Same images and deploy/.env as `make up`, but its own
# project, volumes, ports and database password.
envfile=$(mktemp)
trap 'rm -f "$envfile"' EXIT
chmod 600 "$envfile"
printf 'POSTGRES_PASSWORD=%s\nHTTP_BIND=%s\nAPI_BIND=%s\n' "$(openssl rand -hex 24)" "$WEB" "$API" >"$envfile"
# Same detection as the Makefile: Compose v2 plugin or standalone docker-compose.
if docker compose version >/dev/null 2>&1; then BIN="docker compose"; else BIN=docker-compose; fi
COMPOSE="$BIN -p $PROJECT -f deploy/compose.yml --env-file $envfile"
# A previous drill's database keeps its old password: start from scratch.
$COMPOSE down -v --remove-orphans >/dev/null 2>&1 || true
echo "→ Starting the drill stack ($PROJECT)"
$COMPOSE up -d --build --wait >/dev/null

# 4. Restore, timed.
start=$(date +%s)
RESTORE_CONFIRM=restaurar PROJECT=$PROJECT COMPOSE="$COMPOSE" deploy/restore.sh "$dir"
secs=$(( $(date +%s) - start ))

# 5. Automatic checks. The manual ones (log in, open a document, the app)
# are listed in OPERACION_Y_SOPORTE.md §4.2.
sql() { $COMPOSE exec -T db psql -U zona -d zona -Atc "$1"; }
files() { docker run --rm -v "${PROJECT}_$1:/v:ro" alpine sh -c 'find /v -type f | wc -l' | tr -d ' '; }
ok=0 fail=0
check() { # label, condition result (0 = pass)
	if [[ $2 -eq 0 ]]; then echo "  ✓ $1"; ok=$((ok + 1)); else echo "  ✗ $1"; fail=$((fail + 1)); fi
}
echo "→ Checks"
health=$(curl -fsS "http://$API/healthz" 2>/dev/null || true)
check "API /healthz: ${health:-no response}" "$([[ -n $health ]] && echo 0 || echo 1)"
leagues=$(sql 'select count(*) from public.leagues')
users=$(sql 'select count(*) from public.users')
matches=$(sql "select count(*) from public.matches where status = 'finished'")
migration=$(sql 'select max(version_id) from public.goose_db_version where is_applied')
check "leagues: $leagues, users: $users, finished matches: $matches" "$([[ $leagues -gt 0 && $users -gt 0 ]] && echo 0 || echo 1)"
check "migrations applied up to $migration" "$([[ -n $migration ]] && echo 0 || echo 1)"
pub=$(files media_public)
priv=$(files media_private)
check "files: $pub public, $priv private" 0
logo=$(docker run --rm -v "${PROJECT}_media_public:/v:ro" alpine sh -c 'cd /v && find . -type f | head -n 1' | sed 's|^\./||')
if [[ -n $logo ]]; then
	code=$(curl -s -o /dev/null -w '%{http_code}' "http://$WEB/media/$logo")
	check "public file served by the web (/media/$logo): $code" "$([[ $code == 200 ]] && echo 0 || echo 1)"
fi

size=$(du -sh "$dir" | cut -f1)
echo
echo "Row for the drill table (OPERACION_Y_SOPORTE.md §4.2):"
echo "| $(date +%Y-%m-%d) | $name | $size | ${age_h} h | ${secs} s | auto ${ok}/$((ok + fail)), manual pending | |"
echo
echo "Web for the manual checks: http://$WEB"
echo "When done:  $BIN -p $PROJECT -f deploy/compose.yml down -v${downloaded:+ && rm -rf $dir}"
[[ $fail -eq 0 ]]
