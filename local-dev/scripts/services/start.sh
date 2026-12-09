#mkdir -p $EVENT_PHOTOS_HOME/local-dev/postgres-data
docker-compose -p event-photos -f $EVENT_PHOTOS_HOME/local-dev/docker-compose.infra.yml up -d

# SuperTokens core needs its own database in postgres; create it if missing.
until docker exec event-photos-db pg_isready -U event-photos >/dev/null 2>&1; do sleep 1; done
docker exec event-photos-db psql -U event-photos -d postgres -tc "SELECT 1 FROM pg_database WHERE datname='supertokens'" | grep -q 1 \
    || docker exec event-photos-db psql -U event-photos -d postgres -c "CREATE DATABASE supertokens"
$EVENT_PHOTOS_HOME/local-dev/scripts/services/service-command.sh start $@
