#!/bin/sh
# A temporary exact checkout of the existing solver. No network unless Go needs reviewed dependencies.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
solver=$(CDPATH= cd -- "$1" && pwd)
out=$(mkdir -p "$2" && CDPATH= cd -- "$2" && pwd)
go=${GO:-go}
sha=4c4e5f82b97677b2eb14e56c5bb9606a3c7f74cf
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT HUP INT TERM
git -C "$solver" archive "$sha" > "$root/upstream.tar"
tar -xf "$root/upstream.tar" -C "$root"
cd "$root"
git apply "$here/../../opaque-screen-probe.patch"
mkdir -p cmd/eai-listening
cp "$here/listening.go.txt" cmd/eai-listening/main.go
GOOS=js GOARCH=wasm "$go" build -buildvcs=false -trimpath -ldflags="-s -w" -o "$out/listening.wasm" ./cmd/eai-listening
goroot=$("$go" env GOROOT)
cp "$goroot/lib/wasm/wasm_exec.js" "$out/"
{
  printf 'algo-acoustics: %s\n\n' "$sha"
  cat LICENSE
  printf '\nGo %s\n\n' "$("$go" version)"
  cat "$goroot/LICENSE"
  GOOS=js GOARCH=wasm "$go" list -buildvcs=false -deps -f '{{with .Module}}{{if not .Main}}{{.Path}} {{.Version}} {{.Dir}}{{end}}{{end}}' ./cmd/eai-listening | sort -u | while read -r module version directory; do
    [ -n "$module" ] || continue
    printf '\n%s %s\n\n' "$module" "$version"
    for file in "$directory"/LICENSE* "$directory"/NOTICE*; do
      if [ -f "$file" ]; then cat "$file"; printf '\n'; fi
    done
  done
} > "$out/THIRD-PARTY-NOTICES.txt"
