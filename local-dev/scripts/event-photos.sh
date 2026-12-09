#!/bin/bash

PROG="event-photos"

usage() {
    cat <<EOF
Usage: $PROG <command> [args...]
       $PROG help [command]

Local development helper for the Event Photos stack.

Service commands (SERVICE is an alias or container name; omit to target all):
  start, s       [SERVICE...]   Start infra (db) and services
  stop, x        [SERVICE...]   Stop services
  restart, r     [SERVICE...]   Restart service containers
  rebuild, rb    [SERVICE...]   Rebuild images and start (up -d --build)
  install, i     [SERVICE...]   Run 'go install' for services, then start them
  clean-install, ci [SERVICE...] Clear Go modcache, then install and start
  logs, l        SERVICE        Tail (follow) the last 50 log lines
  sh             SERVICE        Open a shell in a service container
  exec, e        SERVICE CMD... Run a command in a service container

Database commands:
  db-reset, dbr  [--disable-seed]  Drop schema, re-run migrations, load seed
  db-migrate, dbm                  Apply liquibase changelogs
  db-update, dbu                   Same as db-migrate
  generate-changeset, gcs DESC     Generate a liquibase changeset from a schema diff

  add-admin, aa EMAIL [PASSWORD]   Create a local admin user (system_admin) in SuperTokens

Other:
  alias NAME                       Resolve a service alias to its container name
  help, -h, --help [command]       Show this help, or help for one command

Service aliases:
  ui -> event-photos-ui     ep -> event-photos
  Any other name is used as-is (backend dir / container name).

Environment:
  EVENT_PHOTOS_HOME  Repo root (set by 'npm install' in local-dev). Currently: ${EVENT_PHOTOS_HOME:-<unset>}

Examples:
  $PROG start               Start everything
  $PROG rb ep               Rebuild and restart the backend
  $PROG logs ui             Follow UI logs
  $PROG exec ep ls /srv     Run a command in the backend container
  $PROG dbr --disable-seed  Reset DB without seed data
EOF
}

command_help() {
    case $1 in
    start | s)
        echo "Usage: $PROG start [SERVICE...]"
        echo "Starts infra (postgres) then the given services (all if none given)." ;;
    stop | x)
        echo "Usage: $PROG stop [SERVICE...]"
        echo "Stops the given services (all if none given) via docker-compose down." ;;
    restart | r)
        echo "Usage: $PROG restart [SERVICE...]"
        echo "Runs 'docker restart' on each service (all if none given). No rebuild." ;;
    rebuild | rb)
        echo "Usage: $PROG rebuild [SERVICE...]"
        echo "Runs docker-compose 'up -d --build' for the given services (all if none)." ;;
    install | i)
        echo "Usage: $PROG install [SERVICE...]"
        echo "Runs 'go install' in each service's container, then starts it." ;;
    clean-install | ci)
        echo "Usage: $PROG clean-install [SERVICE...]"
        echo "Clears the Go modcache for each service, then installs and starts it." ;;
    logs | l)
        echo "Usage: $PROG logs SERVICE"
        echo "Follows the last 50 log lines of a service container." ;;
    sh)
        echo "Usage: $PROG sh SERVICE"
        echo "Opens an interactive sh in the service container." ;;
    exec | e)
        echo "Usage: $PROG exec SERVICE CMD [ARGS...]"
        echo "Runs a command interactively in the service container." ;;
    db-reset | reset-db | dbr)
        echo "Usage: $PROG db-reset [--disable-seed]"
        echo "DESTRUCTIVE: drops the event-photos schema, re-applies liquibase migrations"
        echo "and loads seed data. --disable-seed starts from an empty schema instead." ;;
    db-migrate | migrate-db | dbm | db-update | dbu)
        echo "Usage: $PROG db-migrate"
        echo "Applies liquibase changelogs to the local dev DB (event-photos-db) from \$EVENT_PHOTOS_HOME/database/event-photos." ;;
    generate-changeset | dbcs | gcs)
        echo "Usage: $PROG generate-changeset DESCRIPTION"
        echo "Diffs the local DB against the dev DB and writes a dated changelog file."
        echo "Requires liquibase and xmlstarlet." ;;
    add-admin | aa)
        echo "Usage: $PROG add-admin EMAIL [PASSWORD] [--first NAME] [--last NAME] [--role ROLE]"
        echo "Creates a user in the local SuperTokens core and grants it a role (default"
        echo "system_admin). Prompts for the password if omitted. If the user already exists,"
        echo "only the role is added; the password is unchanged." ;;
    alias)
        echo "Usage: $PROG alias NAME"
        echo "Prints the container name for a service alias (ui, ep, or NAME as-is)." ;;
    *)
        echo "$PROG: no help for '$1'" >&2
        echo "Run '$PROG help' for the command list." >&2
        return 1 ;;
    esac
}

die() {
    echo "$PROG: $*" >&2
    exit 1
}

# Run a script under $EVENT_PHOTOS_HOME/local-dev/scripts, failing clearly if missing.
run() {
    local script="$EVENT_PHOTOS_HOME/local-dev/scripts/$1"
    shift
    [ -f "$script" ] || die "missing script: $script"
    "$script" "$@"
}

# Require a service argument and resolve its alias to a container name.
resolve_service() {
    [ -n "$1" ] || die "$CMD requires a SERVICE argument. Try '$PROG help $CMD'."
    run alias.sh "$1"
}

CMD=$1

case $CMD in
"" | help | -h | --help)
    if [ -n "$2" ]; then
        command_help "$2"
    else
        usage
    fi
    exit $?
    ;;
esac

if [ -z "$EVENT_PHOTOS_HOME" ]; then
    die "EVENT_PHOTOS_HOME is not set. Run 'npm install' in local-dev, then open a new shell."
fi
[ -d "$EVENT_PHOTOS_HOME/local-dev/scripts" ] || die "EVENT_PHOTOS_HOME ($EVENT_PHOTOS_HOME) does not look like the repo root."

shift

# Per-command help: '<command> --help' or '-h'
for arg in "$@"; do
    if [ "$arg" = "--help" ] || [ "$arg" = "-h" ]; then
        command_help "$CMD"
        exit $?
    fi
done

case $CMD in
alias)
    [ -n "$1" ] || die "alias requires a NAME argument."
    run alias.sh "$@"
    ;;
sh)
    SERVICE=$(resolve_service "$1")
    shift
    docker exec -it "$SERVICE" sh
    ;;
exec | e)
    SERVICE=$(resolve_service "$1")
    shift
    [ $# -gt 0 ] || die "exec requires a command to run. Try '$PROG help exec'."
    docker exec -it "$SERVICE" "$@"
    ;;
clean-install | ci)
    run services/install.sh clean "$@"
    ;;
install | i)
    run services/install.sh "$@"
    ;;
logs | l)
    [ -n "$1" ] || die "logs requires a SERVICE argument. Try '$PROG help logs'."
    run utils/log.sh "$@"
    ;;
start | s)
    run services/start.sh "$@"
    ;;
stop | x)
    run services/stop.sh "$@"
    ;;
rebuild | rb)
    run services/rebuild.sh "$@"
    ;;
db-reset | reset-db | dbr)
    run setup/reset-db.sh "$@"
    ;;
db-migrate | migrate-db | dbm | db-update | dbu)
    run setup/update-db.sh
    ;;
add-admin | aa)
    run utils/add-admin.sh "$@"
    ;;
generate-changeset | dbcs | gcs)
    run utils/generate-changeset.sh "$@"
    ;;
restart | r)
    run services/restart.sh "$@"
    ;;
*)
    echo "$PROG: unknown command '$CMD'" >&2
    echo >&2
    usage >&2
    exit 1
    ;;
esac
