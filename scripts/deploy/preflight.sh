#!/bin/sh
# Refuses a production start before Compose runs when the settings are unusable.
#
#   sh scripts/deploy/preflight.sh config/.env
#
# Each value is read the way `docker compose --env-file` resolves it: a variable exported in the
# shell (even an empty one) wins over the env file. Error messages name the variable, never its value.
set -eu

env_file=${1:?usage: preflight.sh ENV_FILE}

fail() {
	printf 'preflight: %s\n' "$*" >&2
	exit 1
}

[ -r "$env_file" ] || fail "env file is missing or unreadable; copy config/.env.example and fill in the production values"

# The last KEY=VALUE line of the env file with CR and surrounding quotes removed; empty when absent.
file_value() {
	line=$(grep -E "^[[:space:]]*$1=" "$env_file" | tail -n 1 || true)
	value=$(printf '%s' "${line#*=}" | tr -d '\r')
	case $value in
	\"*\") value=${value#\"}; value=${value%\"} ;;
	\'*\') value=${value#\'}; value=${value%\'} ;;
	esac
	printf '%s' "$value"
}

value_of() {
	eval "exported=\${$1+x}"
	if [ -n "$exported" ]; then
		eval "printf '%s' \"\${$1}\""
	else
		file_value "$1"
	fi
}

# Each checked key must be a plain KEY=VALUE line. Any other line that names one (export KEY=, KEY = v,
# KEY: v, quoted keys, a BOM) is refused, because Compose may read it as the value and this script would
# then check a different one. The refused line is never printed.
for key in SITE_ADDRESS ALLOWED_ORIGINS POSTGRES_PASSWORD BACKUP_INTERVAL_SECONDS; do
	stray=$(grep -v '^[[:space:]]*#' "$env_file" | grep -E "(^|[^[:alnum:]_])$key([^[:alnum:]_]|\$)" | grep -v "^[[:space:]]*$key=" || true)
	[ -z "$stray" ] || fail "$key must be a plain $key=VALUE line; another line that names it is refused"
done

# SITE_ADDRESS: one lowercase hostname, no scheme, port or path; example.* is the documentation placeholder.
site=$(value_of SITE_ADDRESS)
printf '%s' "$site" | grep -Eq '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$' ||
	fail "SITE_ADDRESS must be one lowercase hostname without scheme, port or path (it is empty or malformed)"
case $site in
example.com | example.org | example.net | *.example.com | *.example.org | *.example.net)
	fail "SITE_ADDRESS is still the documentation placeholder"
	;;
esac

# ALLOWED_ORIGINS: comma-separated https origins (lowercase host, optional port, no path, slash or wildcard).
origins=$(value_of ALLOWED_ORIGINS)
[ -n "$origins" ] || fail "ALLOWED_ORIGINS is empty; list the https origin of SITE_ADDRESS"
if printf '%s' "$origins" | grep -q '[[:space:]]'; then
	fail "ALLOWED_ORIGINS contains whitespace"
fi
origin_pattern='^https://[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*(:[0-9]{1,5})?$'
site_listed=no
rest=$origins
while :; do
	entry=${rest%%,*}
	printf '%s' "$entry" | grep -Eq "$origin_pattern" ||
		fail "ALLOWED_ORIGINS has an entry that is not an https origin (scheme https, lowercase host, optional port; no path, slash, wildcard or empty item)"
	case $entry in
	*:443) fail "ALLOWED_ORIGINS has an entry with port 443; browsers omit the default https port, so it would never match" ;;
	esac
	host=${entry#https://}
	host=${host%%:*}
	[ "$host" = "$site" ] && site_listed=yes
	case $rest in
	*,*) rest=${rest#*,} ;;
	*) break ;;
	esac
done
[ "$site_listed" = yes ] || fail "ALLOWED_ORIGINS must include the https origin of SITE_ADDRESS"

# POSTGRES_PASSWORD: one generated value, URL-safe, so it can sit unescaped in the DATABASE_URL and PGPASSWORD.
password=$(value_of POSTGRES_PASSWORD)
[ -n "$password" ] || fail "POSTGRES_PASSWORD is empty; generate one with: openssl rand -hex 32"
case $password in
change-me | edumaster)
	fail "POSTGRES_PASSWORD is an example or development value; generate a new one"
	;;
esac
printf '%s' "$password" | grep -Eq '^[A-Za-z0-9._~-]{32,}$' ||
	fail "POSTGRES_PASSWORD must be at least 32 characters from A-Z a-z 0-9 . _ ~ - (generate with: openssl rand -hex 32)"

# BACKUP_INTERVAL_SECONDS: unset or empty means the default (86400). Otherwise the rule scripts/deploy/backup.sh
# applies: a positive whole number of seconds. Refusing here stops `just deploy` before Compose starts a backup
# service that would otherwise restart forever. The 2>/dev/null hides dash's "Illegal number" text, which
# would echo the value.
interval=$(value_of BACKUP_INTERVAL_SECONDS)
if [ -n "$interval" ]; then
	printf '%s' "$interval" | grep -Eq '^[0-9]+$' && [ "$interval" -gt 0 ] 2>/dev/null ||
		fail "BACKUP_INTERVAL_SECONDS must be a positive whole number of seconds, or empty for the default (86400)"
fi

printf 'preflight: ok\n'
