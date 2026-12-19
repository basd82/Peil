#!/bin/bash
# Build only. Distribution stays a separate, explicit Xcode action.
set -euo pipefail
cd "$(dirname "$0")/.."
build="${1:?Geef een nieuw numeriek buildnummer op}"
[[ "$build" =~ ^[1-9][0-9]*$ ]] || exit 2
export DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}"
[[ "$(uname -m)" == arm64 ]] || { echo "Apple Silicon vereist"; exit 1; }
out="src-tauri/target/release"
archive="$out/Peil-$build.xcarchive"
test ! -e "$archive" || { echo "Archief bestaat al"; exit 1; }
config=$(printf '{"bundle":{"category":"Utility","macOS":{"minimumSystemVersion":"12.0","bundleVersion":"%s","entitlements":"Store.entitlements"}}}' "$build")
./peil.sh package --config "$config"
app="$out/bundle/macos/Peil.app"
dsym="$out/peil.dSYM"
codesign --verify --strict "$app"
uuid(){ xcrun dwarfdump --uuid "$1" | awk '{print $2}' | sort; }
test -n "$(uuid "$dsym")"
test "$(uuid "$dsym")" = "$(uuid "$app/Contents/MacOS/peil")"
team=$(codesign -dv "$app" 2>&1 | sed -n 's/^TeamIdentifier=//p')
identity=$(codesign -dv --verbose=4 "$app" 2>&1 | sed -n 's/^Authority=//p' | head -1)
test -n "$identity" && test -n "$team" || { echo 'Ondertekening ontbreekt'; exit 1; }
mkdir -p "$archive/Products/Applications" "$archive/dSYMs"
ditto "$app" "$archive/Products/Applications/Peil.app"
ditto "$dsym" "$archive/dSYMs/Peil.app.dSYM"
python3 - "$archive" "$team" "$identity" <<'PY'
import datetime, pathlib, plistlib, sys
root=pathlib.Path(sys.argv[1])
p=plistlib.loads((root/'Products/Applications/Peil.app/Contents/Info.plist').read_bytes())
props={k:p[k] for k in ('CFBundleIdentifier','CFBundleVersion','CFBundleShortVersionString')}
props.update(ApplicationPath='Applications/Peil.app',Architectures=['arm64'],Team=sys.argv[2],SigningIdentity=sys.argv[3],IconPaths=['Applications/Peil.app/Contents/Resources/icon.icns'])
(root/'Info.plist').write_bytes(plistlib.dumps(dict(ArchiveVersion=2,ApplicationProperties=props,CreationDate=datetime.datetime.utcnow(),Name='Peil',SchemeName='Peil')))
PY
echo "$archive"
