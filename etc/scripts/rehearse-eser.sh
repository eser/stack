#!/bin/sh
# Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

set -eu
archive="etc/temp/eser-$(cat VERSION).tgz"
digest=$(shasum -a 512 "$archive" | cut -d' ' -f1)
sh etc/scripts/check-eser.sh &
offline=$!
sh etc/scripts/check-eser-peers.sh &
peers=$!
status=0
wait "$offline" || status=1
wait "$peers" || status=1
[ "$status" -eq 0 ] || exit 1
sh etc/scripts/check-publication.sh "$archive" "$digest" rehearse
printf '%s\n' "$digest" > "$archive.sha512"
