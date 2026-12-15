#!/bin/bash
# Build the original validated full-scene atelier, not the statistical room model.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
solver="$(cd "$1" && pwd)"
out="$2"
mkdir -p "$(dirname "$out")"
out="$(cd "$(dirname "$out")" && pwd)/$(basename "$out")"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
base="$root/validation/digital-twin/blueprint"
export GOTOOLCHAIN=local GOWORK=off GOFLAGS=-mod=readonly OMP_NUM_THREADS=4
test "$(git -C "$solver" rev-parse HEAD)" = 4c4e5f82b97677b2eb14e56c5bb9606a3c7f74cf
mkdir -p "$work/volume" "$work/wasm"
g++ -std=c++17 -O3 -march=native -fopenmp "$base/wave3d/solve.cpp" -o "$work/solve"
python "$base/wave3d/experiment.py" "$work/volume" --binary "$work/solve" --no-refine
sh "$base/studio/build-listening.sh" "$solver" "$work/wasm"
python "$base/studio/build.py" "$work/volume" "$out" --wasm "$work/wasm/listening.wasm" --wasm-runtime "$work/wasm/wasm_exec.js" --notices "$work/wasm/THIRD-PARTY-NOTICES.txt"
sha256sum "$out"
