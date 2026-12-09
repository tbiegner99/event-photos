#!/bin/bash
# Creates (or promotes) an admin user in the local SuperTokens core.
# Talks to the core directly, so the backend doesn't need to be running.

CORE=${SUPERTOKENS_CORE_URL:-http://localhost:3567}
ROLE=system_admin
FIRST="Admin"
LAST="User"
EMAIL=""
PASSWORD=""

while [ $# -gt 0 ]; do
    case $1 in
    --first) FIRST=$2; shift 2 ;;
    --last) LAST=$2; shift 2 ;;
    --role) ROLE=$2; shift 2 ;;
    -*) echo "add-admin: unknown option '$1'" >&2; exit 1 ;;
    *)
        if [ -z "$EMAIL" ]; then EMAIL=$1; elif [ -z "$PASSWORD" ]; then PASSWORD=$1; fi
        shift ;;
    esac
done

[ -n "$EMAIL" ] || { echo "add-admin: EMAIL is required" >&2; exit 1; }
if [ -z "$PASSWORD" ]; then
    read -r -s -p "Password for $EMAIL: " PASSWORD; echo
    [ -n "$PASSWORD" ] || { echo "add-admin: password cannot be empty" >&2; exit 1; }
fi

curl -sf "$CORE/hello" >/dev/null || {
    echo "add-admin: SuperTokens core not reachable at $CORE. Run 'event-photos start'." >&2
    exit 1
}

# api METHOD PATH JSON  -> response body
api() {
    curl -s -X "$1" "$CORE$2" -H 'content-type: application/json' -H 'cdi-version: 5.0' -d "$3"
}
# json KEY=VALUE... -> JSON object (values are strings), safely escaped
json() {
    python3 -c 'import json,sys; print(json.dumps(dict(a.split("=",1) for a in sys.argv[1:])))' "$@"
}
# field PATH -> value from JSON on stdin (dotted path)
field() {
    python3 -c 'import json,sys
d=json.load(sys.stdin)
for k in sys.argv[1].split("."): d=d.get(k) if isinstance(d,dict) else None
print("" if d is None else d)' "$1"
}

RES=$(api POST /recipe/signup "$(json email="$EMAIL" password="$PASSWORD")")
STATUS=$(echo "$RES" | field status)
if [ "$STATUS" = "OK" ]; then
    USER_ID=$(echo "$RES" | field user.id)
    echo "Created user $EMAIL"
elif [ "$STATUS" = "EMAIL_ALREADY_EXISTS_ERROR" ]; then
    USER_ID=$(curl -s "$CORE/recipe/user?email=$(python3 -c 'import sys,urllib.parse; print(urllib.parse.quote(sys.argv[1]))' "$EMAIL")" -H 'cdi-version: 5.0' | field user.id)
    echo "User $EMAIL already exists; password unchanged, promoting to $ROLE"
else
    echo "add-admin: signup failed: $RES" >&2
    exit 1
fi
[ -n "$USER_ID" ] || { echo "add-admin: could not determine user id" >&2; exit 1; }

api PUT /recipe/role "$(json role="$ROLE")" >/dev/null
RES=$(api PUT /recipe/user/role "$(json userId="$USER_ID" role="$ROLE")")
[ "$(echo "$RES" | field status)" = "OK" ] || { echo "add-admin: assigning role failed: $RES" >&2; exit 1; }

# Name shown in the app (read from user metadata by the backend)
api PUT /recipe/user/metadata "{\"userId\":\"$USER_ID\",\"metadataUpdate\":$(json first_name="$FIRST" last_name="$LAST")}" >/dev/null

echo "$EMAIL ($USER_ID) now has role '$ROLE'"
