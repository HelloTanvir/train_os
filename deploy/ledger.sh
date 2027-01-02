#!/usr/bin/env bash
#
# Runs Ledger and the parts of Supabase it needs on one machine. docs/self-hosting.md is
# the guide.
#
#   deploy/ledger.sh setup          first install: settings, secrets, build, start, your account
#   deploy/ledger.sh update         pull the latest code, back up, migrate, restart
#   deploy/ledger.sh deploy         the same without the pull, after changing settings
#   deploy/ledger.sh password       set the password of an account, or create one
#   deploy/ledger.sh backup         back up now
#   deploy/ledger.sh restore DIR    put a backup back
#   deploy/ledger.sh compose ...    any docker compose command: ps, logs, down
#   deploy/ledger.sh demo start     a guest demo beside the real one, at http://localhost:3200
#   deploy/ledger.sh demo stop      stop it, keeping its database
#   deploy/ledger.sh demo compose ...
#
# Data, secrets and backups live in $LEDGER_HOME (default ~/ledger), outside the repository, so
# cleaning or deleting the checkout cannot take the database with it. A path written in
# $LEDGER_HOME/backup-dir sends the backups somewhere else.
set -euo pipefail
umask 077

# The Supabase release this was tested with. Later updates go through Supabase's own update.sh.
SUPABASE_TAG="${SUPABASE_TAG:-self-hosted/v0.8.7}"
KEEP_BACKUPS=14

LEDGER_REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LEDGER_HOME="${LEDGER_HOME:-$HOME/ledger}"
# The demo never looks at LEDGER_HOME, which may point at real training.
DEMO=""
if [ "${1:-}" = demo ]; then
  DEMO=1
  LEDGER_HOME="${LEDGER_DEMO_HOME:-$HOME/ledger-demo}"
  shift
fi
SUPABASE_DIR="$LEDGER_HOME/supabase"
BACKUP_DIR="$LEDGER_HOME/backups"
export LEDGER_REPO

say() { printf '==> %s\n' "$*"; }
die() { printf 'Error: %s\n' "$*" >&2; exit 1; }

# A file rather than a variable, so the scheduled backup and one started by hand always agree. Not in
# Supabase's .env either, which restore replaces.
if [ -e "$LEDGER_HOME/backup-dir" ]; then
  BACKUP_DIR="$(cat "$LEDGER_HOME/backup-dir")"
  [[ "$BACKUP_DIR" == /?* ]] || die "$LEDGER_HOME/backup-dir must hold a full path, starting with /"
fi

compose() {
  if [ -n "$DEMO" ]; then
    docker compose --project-name ledger-demo --project-directory "$SUPABASE_DIR" \
      -f "$SUPABASE_DIR/docker-compose.yml" -f "$LEDGER_REPO/deploy/compose.yml" \
      -f "$LEDGER_REPO/deploy/demo.yml" "$@"
    return
  fi
  docker compose --project-directory "$SUPABASE_DIR" \
    -f "$SUPABASE_DIR/docker-compose.yml" -f "$LEDGER_REPO/deploy/compose.yml" "$@"
}

require_setup() { [ -f "$SUPABASE_DIR/.env" ] || die "run deploy/ledger.sh setup first"; }

set_env() { # set_env KEY VALUE
  local file="$SUPABASE_DIR/.env"
  grep -v "^$1=" "$file" >"$file.tmp" || true
  printf '%s=%s\n' "$1" "$2" >>"$file.tmp"
  mv "$file.tmp" "$file"
}

# Signs the rest alerts sent to a locked phone. Made once and then kept: a new pair would silence
# every phone that had turned them on.
ensure_push_keys() {
  local keys
  ! grep -q '^VAPID_PRIVATE_KEY=.' "$SUPABASE_DIR/.env" || return 0
  keys="$(docker run --rm ledger node -p \
    "const k = require('web-push').generateVAPIDKeys(); k.publicKey + ' ' + k.privateKey")"
  set_env VAPID_PUBLIC_KEY "${keys% *}"
  set_env VAPID_PRIVATE_KEY "${keys#* }"
}

fetch_supabase() {
  local tmp="$LEDGER_HOME/.supabase-download"
  rm -rf "$tmp"
  git clone --quiet --filter=blob:none --no-checkout --depth=1 --branch "$SUPABASE_TAG" \
    https://github.com/supabase/supabase "$tmp"
  git -C "$tmp" sparse-checkout set docker
  git -C "$tmp" checkout --quiet
  # The containers run as other users and read these files; only .env stays private.
  chmod -R go+rX "$tmp/docker"
  mv "$tmp/docker" "$SUPABASE_DIR"
  rm -rf "$tmp"
  # What Supabase's update.sh reads to know where it is starting from.
  echo "ref=$SUPABASE_TAG" >"$SUPABASE_DIR/.supabase-version"
}

install_supabase() { # install_supabase SITE_URL SUPABASE_URL OWNER_EMAIL
  say "Downloading Supabase $SUPABASE_TAG"
  mkdir -p "$LEDGER_HOME"
  fetch_supabase

  say "Writing settings and secrets"
  cp "$SUPABASE_DIR/.env.example" "$SUPABASE_DIR/.env"
  (cd "$SUPABASE_DIR" && sh utils/generate-keys.sh --update-env >/dev/null && rm -f .env.old)
  set_env SITE_URL "$1"
  set_env ADDITIONAL_REDIRECT_URLS "$1/callback"
  set_env SUPABASE_PUBLIC_URL "$2"
  set_env API_EXTERNAL_URL "$2/auth/v1"
  # Accounts are made with the password command, so nobody can sign up and no mail is sent.
  set_env DISABLE_SIGNUP true
  set_env ENABLE_EMAIL_AUTOCONFIRM true
  set_env SUPER_ADMIN_EMAIL "$3"
}

setup() {
  [ ! -e "$SUPABASE_DIR" ] || die "$SUPABASE_DIR already exists. If an earlier setup stopped part way, run deploy, then password."
  local host email
  read -rp "Address of this machine, e.g. ledger.tail1234.ts.net: " host
  [[ "$host" =~ ^[a-z0-9-]+(\.[a-z0-9-]+)+$ ]] || die "give the name alone, without https:// or a port"
  read -rp "Your email, for the owner account: " email
  [[ "$email" == *?@?* ]] || die "that is not an email address"

  install_supabase "https://$host" "https://$host:8443" "$email"

  deploy
  password "$email"
  cat <<EOF

Ledger is running. Two commands put it on your private network, and only need running once:

  tailscale serve --bg --https=443 http://127.0.0.1:3000
  tailscale serve --bg --https=8443 http://127.0.0.1:8000

Then open https://$host and sign in as $email.
EOF
}

# Nothing on standard input, or the container swallows what the user types for the next question.
run_once() { compose run --rm -T ledger "$@" </dev/null; }

deploy() {
  require_setup
  # Built first, while the old version is still serving.
  say "Building"
  compose build ledger
  [ -n "$DEMO" ] || ensure_push_keys
  say "Starting the database and Supabase"
  compose up -d --wait db auth realtime storage api-gw
  # Nothing in the demo is worth keeping.
  if [ -z "$DEMO" ] && [ -n "$(compose exec -T db psql -U supabase_admin -d postgres -Atc "select to_regclass('public._prisma_migrations')" </dev/null)" ]; then
    backup
    prune_backups
  fi
  say "Applying migrations and the exercise library"
  run_once npm run db:deploy
  run_once npm run db:seed
  run_once npx tsx scripts/ensure-media-bucket.ts
  say "Starting Ledger"
  compose up -d --wait
  docker image prune --force --filter label=app=ledger >/dev/null
  say "Ledger is up to date"
}

update() {
  require_setup
  git -C "$LEDGER_REPO" pull --ff-only
  # A fresh process, because the pull may have replaced this script.
  exec "$LEDGER_REPO/deploy/ledger.sh" deploy
}

password() { # password [EMAIL]
  require_setup
  local email="${1:-}" secret
  [ -n "$email" ] || read -rp "Email: " email
  read -rsp "New password for $email (8 characters or more): " secret
  echo
  # Through standard input, so it never shows in the process list.
  printf '%s' "$secret" | compose run --rm -T ledger npx tsx scripts/set-password.ts "$email"
}

# Reads or writes the three places data lives, from a throwaway container.
with_data() {
  docker run --rm -i --user 0 \
    -v "$SUPABASE_DIR/volumes/db/data:/data/db" \
    -v supabase_db-config:/data/db-config \
    -v supabase_storage-data:/data/storage \
    ledger "$@"
}

# One archive in two parts. Only uploaded files need extended attributes, which hold their content
# type and which GNU tar keeps. On a Mac the database folder has none to read, and asking for them
# there prints a warning for every file, enough to bury a real error.
pack_data() {
  # shellcheck disable=SC2016 # expanded inside the container
  with_data bash -euo pipefail -c '
    { tar --numeric-owner -C /data -c ./db ./db-config
      tar --numeric-owner --xattrs --xattrs-include="user.*" -C /data -c ./storage; } | gzip'
}

# Reading past the end of the first part takes --ignore-zeros. Older backups have one part.
unpack_data() {
  with_data tar --ignore-zeros --xattrs --xattrs-include='user.*' --numeric-owner -C /data -xzpf -
}

backup() {
  require_setup
  local name partial running
  name="$(date +%Y-%m-%d-%H%M%S)"
  partial="$BACKUP_DIR/.partial"
  say "Backing up to $BACKUP_DIR/$name"
  rm -rf "$partial"
  mkdir -p "$partial"
  cp "$SUPABASE_DIR/.env" "$partial/env"
  cp "$SUPABASE_DIR/.supabase-version" "$partial/supabase-version"

  # Stopped for the few seconds it takes, so the files are an exact copy. A phone in the middle of
  # a session keeps its sets and sends them afterwards.
  running="$(compose ps -q)"
  if [ -n "$running" ]; then
    trap 'compose start' EXIT
    compose stop --timeout 60
  fi
  pack_data >"$partial/data.tar.gz"
  if [ -n "$running" ]; then
    trap - EXIT
    compose start
  fi

  gzip -t "$partial/data.tar.gz"
  # Only a finished backup gets a name, so a failed one is never mistaken for a good one.
  mv "$partial" "$BACKUP_DIR/$name"
}

prune_backups() {
  local old
  find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -name '20*' | sort -r | tail -n +$((KEEP_BACKUPS + 1)) |
    while read -r old; do rm -rf "$old"; done
}

restore() { # restore DIR
  require_setup
  local from="${1:-}" answer theirs ours
  [ -n "$from" ] || die "say which backup, e.g. deploy/ledger.sh restore $BACKUP_DIR/2026-01-31-030000"
  [ -f "$from/data.tar.gz" ] && [ -f "$from/env" ] || die "$from is not a backup"
  theirs="$(cat "$from/supabase-version")"
  ours="$(cat "$SUPABASE_DIR/.supabase-version")"
  [ "$theirs" = "$ours" ] || die "the backup is from another Supabase version ($theirs, this machine has $ours)"
  gzip -t "$from/data.tar.gz"

  echo "This replaces everything in Ledger with the backup in $from."
  read -rp "Type restore to go on: " answer
  [ "$answer" = restore ] || die "nothing was changed"

  # What is there now is kept as a backup of its own, so a wrong choice can be undone.
  backup
  compose down
  say "Restoring"
  with_data find /data/db /data/db-config /data/storage -mindepth 1 -delete
  unpack_data <"$from/data.tar.gz"
  cp "$from/env" "$SUPABASE_DIR/.env"
  say "The data is back. If a step below fails, run deploy/ledger.sh deploy to finish."
  deploy
}

# Builds the code in this checkout each time, which is quick when nothing changed.
demo_start() {
  # An address nobody can sign in with: the demo needs no owner.
  [ -f "$SUPABASE_DIR/.env" ] ||
    install_supabase http://localhost:3200 http://localhost:8200 owner@demo.invalid
  deploy
  say "The demo is at http://localhost:3200"
}

main() {
  local command="${1:-}"
  [ $# -eq 0 ] || shift
  if [ -n "$DEMO" ]; then
    case "$command" in
      start) demo_start ;;
      stop) require_setup; compose down ;;
      compose) require_setup; compose "$@" ;;
      *) die "say demo start, demo stop or demo compose" ;;
    esac
    return
  fi
  case "$command" in
    backup) backup; prune_backups ;;
    setup | update | deploy | password | restore) "$command" "$@" ;;
    compose) require_setup; compose "$@" ;;
    *) sed -n '3,20s/^# \{0,1\}//p' "${BASH_SOURCE[0]}"; exit 1 ;;
  esac
}

main "$@"
