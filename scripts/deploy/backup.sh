#!/bin/sh
# Scheduled PostgreSQL dumps for the production Compose project. Runs in the postgres:17-alpine image.
#
#   backup.sh run                      scheduler (container command): wait for the database, dump, sleep, repeat
#   backup.sh once                     one dump attempt plus retention (tests and manual runs; not a second scheduler)
#   backup.sh list                     complete dumps in the backup volume
#   backup.sh restore ARCHIVE NAME     opt-in: restore one dump into a NEW database NAME (never the live one)
#
# Connection settings come from the PG* variables that docker-compose.prod.yml sets for this service.
# Dumps are custom-format files /backups/mogformulas-YYYYMMDDTHHMMSSZ.dump with mode 0600. A dump is written to
# a hidden .partial file, checked for success and size, then renamed in one step. Only the newest 7 complete
# dumps are kept, and pruning happens only after a new dump has succeeded. Logs never contain credentials.
set -eu

BACKUP_DIR=${BACKUP_DIR:-/backups}
KEEP=7
DUMP_TIMEOUT=1800
DB_WAIT_SECONDS=300
INTERVAL=${BACKUP_INTERVAL_SECONDS:-86400}
# Legacy dumps remain available for restore and count towards the same retention limit.
DUMP_PATTERN='(mogformulas|edumaster)-[0-9]{8}T[0-9]{6}Z\.dump$'

log() {
	printf '%s backup: %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"
}

die() {
	log "error: $*" >&2
	exit 2
}

check_settings() {
	case $INTERVAL in
	'' | *[!0-9]*) die "BACKUP_INTERVAL_SECONDS must be a whole number of seconds" ;;
	esac
	[ "$INTERVAL" -gt 0 ] || die "BACKUP_INTERVAL_SECONDS must be greater than zero"
	[ -n "${PGHOST:-}" ] && [ -n "${PGUSER:-}" ] && [ -n "${PGDATABASE:-}" ] || die "PGHOST, PGUSER and PGDATABASE must be set"
	[ -n "${PGPASSWORD:-}" ] || die "PGPASSWORD is not set; docker-compose.prod.yml passes POSTGRES_PASSWORD"
}

prepare() {
	# Dumps hold password and session hashes: nothing in the volume is readable by anyone else.
	umask 077
	mkdir -p -- "$BACKUP_DIR"
	chmod 700 "$BACKUP_DIR"
}

wait_for_db() {
	waited=0
	until pg_isready -q; do
		[ "$waited" -lt "$DB_WAIT_SECONDS" ] || die "database did not accept connections within ${DB_WAIT_SECONDS}s"
		if [ "$waited" -eq 0 ]; then
			log "waiting for the database on $PGHOST"
		fi
		sleep 2
		waited=$((waited + 2))
	done
	log "database is ready"
}

prune() {
	# Sort on the UTC timestamp, regardless of the prefix.
	count=0
	ls -1 "$BACKUP_DIR" | grep -E "^$DUMP_PATTERN" | sort -t- -k2,2r | while IFS= read -r name; do
		count=$((count + 1))
		if [ "$count" -gt "$KEEP" ]; then
			rm -f -- "$BACKUP_DIR/$name" && log "pruned $name" || log "could not prune $name"
		fi
	done
	# Partial files left by a killed run; a live partial is always much younger than a day.
	find "$BACKUP_DIR" -maxdepth 1 -name '.partial-*' -mmin +1440 -exec rm -f -- {} \;
}

dump_once() {
	stamp=$(date -u +%Y%m%dT%H%M%SZ)
	partial="$BACKUP_DIR/.partial-$stamp-$$.dump"
	final="$BACKUP_DIR/mogformulas-$stamp.dump"
	log "dump started"
	if ! timeout "$DUMP_TIMEOUT" pg_dump --format=custom --no-owner --no-acl --file="$partial"; then
		rm -f -- "$partial"
		log "FAILED: pg_dump did not finish; earlier dumps are kept"
		return 1
	fi
	if [ ! -s "$partial" ]; then
		rm -f -- "$partial"
		log "FAILED: pg_dump wrote an empty file; earlier dumps are kept"
		return 1
	fi
	if [ -e "$final" ]; then
		rm -f -- "$partial"
		log "FAILED: $(basename "$final") already exists; earlier dumps are kept"
		return 1
	fi
	if ! mv -- "$partial" "$final"; then
		rm -f -- "$partial"
		log "FAILED: could not rename the dump; earlier dumps are kept"
		return 1
	fi
	log "ok: $(basename "$final") ($(wc -c <"$final" | tr -d ' ') bytes)"
	prune
}

run_scheduler() {
	# The sleep runs in the background so that a stop signal ends the loop at once instead of after a day.
	trap 'log "stopping"; exit 0' INT TERM
	wait_for_db
	while :; do
		dump_once || log "the attempt failed; the next one starts in ${INTERVAL}s"
		sleep "$INTERVAL" &
		wait "$!" || true
	done
}

list_dumps() {
	ls -l "$BACKUP_DIR" | grep -E " $DUMP_PATTERN" || log "no complete dumps"
}

restore_into_new_db() {
	[ "$#" -eq 2 ] || die "usage: backup.sh restore ARCHIVE_NAME NEW_DATABASE_NAME"
	archive=$1
	target=$2
	printf '%s' "$archive" | grep -Eq "^$DUMP_PATTERN" || die "ARCHIVE_NAME must be a dump file name, as printed by 'backup.sh list'"
	printf '%s' "$target" | grep -Eq '^[a-z][a-z0-9_]{0,62}$' || die "NEW_DATABASE_NAME: lowercase letters, digits and underscores only"
	case $target in
	"$PGDATABASE" | postgres | template*) die "refusing to restore into $target" ;;
	esac
	path="$BACKUP_DIR/$archive"
	[ -f "$path" ] || die "no such archive in the backup volume"
	existing=$(psql -X -At -v ON_ERROR_STOP=1 -d postgres -c "SELECT 1 FROM pg_database WHERE datname = '$target'")
	[ -z "$existing" ] || die "database $target already exists; choose a new name"
	pg_restore --list "$path" >/dev/null || die "the archive is not a readable custom-format dump"
	createdb "$target"
	log "restoring $archive into the new database $target"
	if pg_restore --exit-on-error --no-owner -d "$target" "$path"; then
		log "restored into $target; when you are done with it: dropdb $target"
	else
		log "FAILED: the restore into $target did not finish; it is kept for inspection; drop it with: dropdb $target"
		return 1
	fi
}

command=${1:-run}
[ "$#" -eq 0 ] || shift
case $command in
run)
	check_settings
	prepare
	run_scheduler
	;;
once)
	check_settings
	prepare
	dump_once
	;;
list)
	list_dumps
	;;
restore)
	check_settings
	prepare
	restore_into_new_db "$@"
	;;
*)
	die "unknown command: $command (use run, once, list or restore)"
	;;
esac
