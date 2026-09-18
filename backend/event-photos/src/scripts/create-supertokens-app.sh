#!/usr/bin/env bash
set -euo pipefail

# Creates a new "app" on a self-hosted SuperTokens core by inserting directly
# into its Postgres tables (apps, tenants, tenant_configs), bypassing the
# core's licensed multi-tenancy API.
#
# Usage:
#   SUPERTOKENS_DB_URL='postgresql://user:pass@host:5432/supertokens?sslmode=disable' \
#     ./create-supertokens-app.sh <app-id>

APP_ID="${1:-}"

if [[ -z "$APP_ID" ]]; then
  echo "Usage: $0 <app-id>" >&2
  exit 1
fi

if [[ -z "${SUPERTOKENS_DB_URL:-}" ]]; then
  echo "Missing SUPERTOKENS_DB_URL env var (postgres connection string to the SuperTokens core DB)" >&2
  exit 1
fi

NOW_MS=$(($(date +%s%N) / 1000000))

psql "$SUPERTOKENS_DB_URL" -v ON_ERROR_STOP=1 <<SQL
BEGIN;

INSERT INTO apps (app_id, created_at_time)
VALUES ('${APP_ID}', ${NOW_MS})
ON CONFLICT (app_id) DO NOTHING;

INSERT INTO tenants (app_id, tenant_id, created_at_time)
VALUES ('${APP_ID}', 'public', ${NOW_MS})
ON CONFLICT (app_id, tenant_id) DO NOTHING;

INSERT INTO tenant_configs (
  connection_uri_domain,
  app_id,
  tenant_id,
  core_config,
  email_password_enabled,
  passwordless_enabled,
  third_party_enabled,
  is_first_factors_null
)
VALUES ('', '${APP_ID}', 'public', '{}', true, true, true, true)
ON CONFLICT (connection_uri_domain, app_id, tenant_id) DO UPDATE
  SET email_password_enabled = true,
      passwordless_enabled = true,
      third_party_enabled = true;

COMMIT;
SQL

echo "Created SuperTokens app '${APP_ID}' (tenant: public) with all auth methods enabled."
