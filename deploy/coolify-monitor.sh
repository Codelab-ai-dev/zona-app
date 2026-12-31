#!/usr/bin/env bash
# Heartbeats for the external monitor (#113). Run as root by cron on the VPS
# (see deploy/COOLIFY.md, "Monitoreo y alertas"):
#
#   zona-monitor.sh nightly   runs zona-backup.sh && zona-offsite.sh, appends
#                             their output to the backup log and reports
#                             start, success or failure (with the exit code)
#   zona-monitor.sh disk      reports failure when / or Docker's data
#                             directory is at or above DISK_LIMIT percent
#
# Each mode pings its own check on Healthchecks.io (or any service with the
# same /start, /<exit-code> URLs). A ping that never arrives (VPS down, cron
# stopped, network cut) is an alert too: the service raises it once the
# check's period plus grace time passes.
#
# The ping URLs are secrets (anyone with one can silence or fake a check):
# they live in /root/zona-monitor.env (chmod 600), never in the repository.
#   HC_NIGHTLY_URL=https://hc-ping.com/<uuid>
#   HC_DISK_URL=https://hc-ping.com/<uuid>
#   DISK_LIMIT=80                      (optional)
#   DISK_PATHS="/ /var/lib/docker"     (optional)
# Without a URL the mode still runs and only skips the ping.
set -uo pipefail

CONF=${ZONA_MONITOR_CONF:-/root/zona-monitor.env}
if [ -r "$CONF" ]; then
	# shellcheck source=/dev/null
	. "$CONF"
fi
BACKUP=${ZONA_BACKUP:-/root/zona-backup.sh}
OFFSITE=${ZONA_OFFSITE:-/root/zona-offsite.sh}
LOG=${ZONA_BACKUP_LOG:-/var/log/zona-backup.log}
LIMIT=${DISK_LIMIT:-80}
PATHS=${DISK_PATHS:-/ /var/lib/docker}

ts() { date +%Y-%m-%dT%H:%M:%S%z; }

# ping <base-url> <suffix> [body-file]: never fails the caller. The body (at
# most the last 10 KB) shows up in the alert, so only paths, sizes and
# timestamps go in it: the scripts print no secrets or personal data.
ping() {
	local base=$1 suffix=$2 body=${3:-/dev/null}
	[ -n "$base" ] || return 0
	tail -c 10000 "$body" |
		curl -fsS -m 10 --retry 5 --retry-connrefused -o /dev/null --data-binary @- "$base$suffix" ||
		echo "$(ts) monitor: ping $suffix failed" >&2
}

nightly() {
	local url=${HC_NIGHTLY_URL:-} out rc
	out=$(mktemp)
	# shellcheck disable=SC2064 # expand $out now: it is local to this function
	trap "rm -f '$out'" EXIT
	ping "$url" /start
	if { "$BACKUP" && "$OFFSITE"; } >"$out" 2>&1; then rc=0; else rc=$?; fi
	cat "$out" >>"$LOG"
	ping "$url" "/$rc" "$out"
	return "$rc"
}

disk() {
	local url=${HC_DISK_URL:-} report worst=0 p use rc=0
	report=$(mktemp)
	# shellcheck disable=SC2064
	trap "rm -f '$report'" EXIT
	for p in $PATHS; do
		[ -e "$p" ] || continue
		use=$(df -P "$p" | awk 'NR == 2 { sub("%", "", $5); print $5 }')
		echo "$p ${use}% (limit ${LIMIT}%)" >>"$report"
		[ "$use" -gt "$worst" ] && worst=$use
	done
	if [ "$worst" -ge "$LIMIT" ]; then
		rc=1
		echo "$(ts) disk at ${worst}%: $(tr '\n' ';' <"$report")" >&2
	fi
	ping "$url" "/$rc" "$report"
	return "$rc"
}

case ${1:-} in
nightly) nightly ;;
disk) disk ;;
*)
	echo "usage: $0 nightly|disk" >&2
	exit 2
	;;
esac
