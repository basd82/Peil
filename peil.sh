#!/bin/bash
set -eu
cd "$(dirname "$0")"
if [ -d .tools ]; then
 export CARGO_HOME="$PWD/.tools/cargo" RUSTUP_HOME="$PWD/.tools/rustup"
 export PATH="$PWD/.tools/node-local/node_modules/node/bin:$PWD/.tools/bin:$CARGO_HOME/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
fi
exec npm run "${1:-desktop}"
