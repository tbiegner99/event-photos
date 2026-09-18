#!/usr/bin/env bash
set -euo pipefail

# Deletes an "app" from a self-hosted SuperTokens core by removing its row
# from the apps table. This cascades (ON DELETE CASCADE) to tenants,
# tenant_configs, and every other app-scoped table (users, roles, sessions,
# etc for that app_id). THIS IS IRREVERSIBLE.
#
# Usage:
#   SUPERTOKENS_DB_URL='postgresql://user:pass@host:5432/supertokens?sslmode=disable' \
#     ./delete-supertokens-app.sh <app-id>

APP_ID="${1:-}"

if [[ -z "$APP_ID" ]]; then
  echo "Usage: $0 <app-id>" >&2
  exit 1
fi

if [[ -z "${SUPERTOKENS_DB_URL:-}" ]]; then
  echo "Missing SUPERTOKENS_DB_URL env var (postgres connection string to the SuperTokens core DB)" >&2
  exit 1
fi

if [[ "$APP_ID" == "public" ]]; then
  echo "Refusing to delete the default 'public' app." >&2
  exit 1
fi

read -r -p "This will permanently delete app '${APP_ID}' and all its users/sessions/roles. Type the app id to confirm: " CONFIRM
if [[ "$CONFIRM" != "$APP_ID" ]]; then
  echo "Confirmation did not match. Aborting." >&2
  exit 1
fi

psql "$SUPERTOKENS_DB_URL" -v ON_ERROR_STOP=1 <<SQL
BEGIN;

-- tenant_configs has no FK back to apps/tenants, so it must be deleted explicitly.
DELETE FROM tenant_configs WHERE app_id = '${APP_ID}';

-- Deleting the app row cascades to tenants and every other app-scoped table
-- (users, roles, sessions, etc) via their ON DELETE CASCADE constraints.
DELETE FROM apps WHERE app_id = '${APP_ID}';

COMMIT;
SQL

echo "Deleted SuperTokens app '${APP_ID}' (and all cascaded data)."
