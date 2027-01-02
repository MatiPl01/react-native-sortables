#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p .out
root=../../node_modules/react-native/ReactCommon/yoga
files=()
while IFS= read -r file; do files+=("$file"); done < <(find "$root/yoga" -name '*.cpp' -print)
"${CXX:-c++}" -std=c++20 -O0 -I"$root" tests/yoga/relative.cpp "${files[@]}" -o .out/yoga-relative
node tests/yoga/input.cjs | .out/yoga-relative
if node tests/yoga/input.cjs | EARLY_RESET=1 .out/yoga-relative > .out/yoga-control.log 2>&1; then
  echo 'The early-reset control incorrectly passed' >&2
  exit 1
fi
grep -E 'positions [0-9]+ errors [1-9]' .out/yoga-control.log
