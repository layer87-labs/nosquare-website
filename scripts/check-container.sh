#!/usr/bin/env bash
# Starts an image the way it runs in production and asks for every path: scripts/check-container.sh <image>
set -euo pipefail
image=${1:?name of an image}
container=$(docker run --detach --read-only --tmpfs /tmp:uid=65532 --cap-drop ALL --security-opt no-new-privileges --memory 64m --publish 127.0.0.1::8080 "$image")
trap 'docker rm --force "$container" > /dev/null' EXIT
address=http://$(docker port "$container" 8080)
curl --silent --fail --retry 20 --retry-delay 1 --retry-all-errors --output /dev/null "$address/healthz"

failed=0
expect() { # <path> <status> <text in the headers>
  local headers
  headers=$(curl --silent --output /dev/null --dump-header - "$address$1")
  if [[ $headers != HTTP/1.1\ $2* || $headers != *"$3"* ]]; then
    printf 'wrong answer for %s, expected %s and "%s":\n%s\n' "$1" "$2" "$3" "$headers"
    failed=1
  fi
}
policy="Content-Security-Policy: default-src 'none'; script-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
expect / 200 "$policy"
expect /en/ 200 "$policy"
expect /en 308 'Location: /en/'
for page in /funktionen /en/features /bilder /en/pictures /datenschutz /nutzungsbedingungen /en/privacy /en/terms; do expect "$page" 200 "$policy"; done
expect /robots.txt 200 text/plain
expect /sitemap.xml 200 text/xml
expect /llms.txt 200 'text/plain; charset=utf-8'
expect /favicon.ico 200 image/x-icon
expect /nothing 404 "$policy"
expect /site/nothing.0123456789ab.css 404 'Cache-Control: no-cache'
files=$(curl --silent --fail "$address/" "$address/en/" "$address/funktionen" "$address/en/features" "$address/bilder" "$address/en/pictures" | grep -o '/site/[^" ]*' | sort -u)
test -n "$files"
for file in $files; do expect "$file" 200 immutable; done
exit "$failed"
