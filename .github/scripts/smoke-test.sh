#!/usr/bin/env bash
# Checks a freshly started app with an EMPTY, disposable database. It creates an account,
# so never point it at a real site.
set -euo pipefail
base=$1

post() { curl -s -m 20 -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d "$2" "$base$1"; }
expect() {
  if [ "$2" != "$3" ]; then echo "FAIL $1: got $2, expected $3"; exit 1; fi
  echo "ok   $1: $2"
}

curl -s -o /dev/null --retry 30 --retry-delay 1 --retry-connrefused "$base/login"

expect 'login page' "$(curl -s -m 20 -o /dev/null -w '%{http_code}' "$base/login")" 200
expect 'signed-out API request' "$(curl -s -m 20 -o /dev/null -w '%{http_code}' "$base/api/statistics")" 401

password="Ci-$(openssl rand -hex 12)"
account="{\"name\":\"CI\",\"email\":\"ci@example.com\",\"password\":\"$password\"}"
case "$(post /api/auth/register "$account")" in
  200|201) echo 'ok   registration' ;;
  *) echo 'FAIL registration'; exit 1 ;;
esac
expect 'sign-in' "$(post /api/auth/login "$account")" 200

# The limit is 10 tries per account, so the 11th must be refused
wrong='{"email":"nobody@example.com","password":"wrong-password"}'
for _ in $(seq 10); do post /api/auth/login "$wrong" > /dev/null; done
expect '11th wrong password' "$(post /api/auth/login "$wrong")" 429
