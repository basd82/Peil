#!/bin/bash
set -eu
cd "$(dirname "$0")"
if [ -d .tools ]; then
 export CARGO_HOME="$PWD/.tools/cargo" RUSTUP_HOME="$PWD/.tools/rustup"
 export PATH="$PWD/.tools/node-local/node_modules/node/bin:$PWD/.tools/bin:$CARGO_HOME/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
fi
if [ -f .tools/mac-signing-id ] && [ "$(uname)" = Darwin ]; then
 export APPLE_SIGNING_IDENTITY="$(cat .tools/mac-signing-id)"
fi
case "${1:-desktop}" in
 ios-build|ios-xcode) export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer; export PATH="$PWD/.tools/apple:$PATH";;
esac
cmd="${1:-desktop}"
if [ "$#" -gt 0 ]; then shift; fi
exec npm run "$cmd" -- "$@"
