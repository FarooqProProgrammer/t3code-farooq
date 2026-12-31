#!/usr/bin/env bash
# Fails unless the committed libghostty-vt files are what the pinned revision gives: the web build is made
# again from source. Linux only.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../.."
web=packages/terminal-ghostty/src/vendor
scratch="$(mktemp -d)"
trap 'rm -rf "$scratch"' EXIT
failed=0
differs() {
  echo "::error file=$1::$1 is not what the pinned Ghostty revision gives. $2"
  failed=1
}

cp -R "$web" "$scratch/web"
bash apps/web/scripts/build-libghostty-wasm.sh
for file in "$web"/*.wasm; do
  cmp "$scratch/web/$(basename "$file")" "$file" || differs "$file" "Run apps/web/scripts/build-libghostty-wasm.sh."
done

[[ -z "$(git status --porcelain -- native/libghostty-vt)" ]] || differs native/libghostty-vt "The headers differ."
exit "$failed"
