#!/bin/bash
# Create a project-local macOS QA or release-preview bundle with the pinned runtime.
set -euo pipefail
umask 077

test "$(uname -m)" = arm64
test "$#" -ge 1
test "$#" -le 2
test "$(pwd -P)" = "$GITHUB_WORKSPACE"
build_root="$1"
test "$(cd "$build_root" && pwd -P)" = "$build_root"
case "$build_root" in
  "$GITHUB_WORKSPACE"/work/macos-package.*) ;;
  *) exit 2 ;;
esac
test "$(stat -f '%u %Lp' "$build_root")" = "$(id -u) 700"
release_preview="${2:-${HEADROOM_MACOS_RELEASE_PREVIEW:-false}}"
test "$release_preview" = true || test "$release_preview" = false
runtime_root="$HEADROOM_MACOS_RUNTIME_ROOT"
build_python="$runtime_root/payload/python/bin/python3.13"
build_config="$build_root/tauri.macos-build.json"
build_log="$build_root/build.log"
trap 'rm -f "$build_log"' EXIT
test -x "$build_python"
test ! -e "$build_config"

if [ "$release_preview" = false ]; then
  mkdir -m 700 "$build_root/state"
fi

"$build_python" -I -B - "$build_root" "$release_preview" <<'PY'
import json
from pathlib import Path
import sys

root = Path(sys.argv[1])
release_preview = sys.argv[2] == "true"
config = {
    "bundle": {"active": True, "targets": ["app"], "icon": ["icons/icon.png"]},
}
if not release_preview:
    config["identifier"] = "dev.headroom.desktop.h048c5"
    config["app"] = {"appDirectoriesOverride": str(root / "state")}
with (root / "tauri.macos-build.json").open("x", encoding="utf-8") as stream:
    json.dump(config, stream, indent=2)
    stream.write("\n")
PY

if ! NO_COLOR=1 CARGO_TERM_COLOR=never pnpm tauri build --ci --bundles app --target aarch64-apple-darwin \
  --config "$build_config" --no-sign --no-binary-patching -- --locked \
  > "$build_log" 2>&1; then
  printf '%s\n' 'headroom-package-error=tauri_build'
  awk '{ gsub(/\033\[[0-9;]*[[:alpha:]]/, "") }
    /error(\[[A-Z][0-9]+\])?: |[Ee]rror .* (build|bundle|config)|ERR_PNPM_|failed to |signal: / {
      show = ++count <= 8; if (show) print substr($0, 1, 240)
    }
    show && /^ *--> / { print substr($0, 1, 180); show = 0 }' "$build_log"
  exit 1
fi

source_app="$CARGO_TARGET_DIR/aarch64-apple-darwin/release/bundle/macos/PennyPinch.app"
bundle="$build_root/PennyPinch.app"
test -d "$source_app"
test ! -e "$bundle"
/usr/bin/ditto "$source_app" "$bundle"
resources="$bundle/Contents/Resources"
"$build_python" -I -B scripts/stage-macos-runtime.py \
  --payload "$runtime_root/payload" --output "$resources/runtime" > "$build_root/staging.json"
staged_sha="$("$build_python" -I -B -c \
  'import json,sys; print(json.load(open(sys.argv[1]))["manifest_sha256"])' "$build_root/staging.json")"
test "$staged_sha" = "$HEADROOM_MACOS_RUNTIME_MANIFEST_SHA256"

/usr/bin/codesign --force --sign - --timestamp=none "$bundle" > "$build_log" 2>&1
/usr/bin/codesign --verify --strict "$bundle" > "$build_log" 2>&1
test "$(lipo -archs "$bundle/Contents/MacOS/headroom-desktop")" = arm64
"$build_python" -I -B scripts/verify-macos-bundle.py --bundle "$bundle" \
  --runtime "$runtime_root" --expected-manifest "$HEADROOM_MACOS_RUNTIME_MANIFEST_SHA256" \
  > "$build_root/bundle-before.json"
if [ "$release_preview" = true ]; then
  printf '%s\n' 'headroom-package-build=pass mode=release_preview bundle_id=dev.headroom.desktop' \
    'headroom-package-signature=ad_hoc_verified notarization=not_done'
else
  printf '%s\n' 'headroom-package-build=pass' 'headroom-package-signature=ad_hoc_verified'
fi
cat "$build_root/bundle-before.json"
