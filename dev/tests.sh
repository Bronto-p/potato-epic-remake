#!/bin/sh
# Every test file, five at a time. Prints one line per file and the failures.
cd "$(dirname "$0")/.." && out=$(mktemp -d)
ls tests/*.test.ts | xargs -P 5 -I{} sh -c 'npx tsx --test {} > '"$out"'/$(basename {}).txt 2>&1'
for f in "$out"/*.txt; do echo "$(basename "$f" .test.ts.txt) $(grep -E '^. (pass|fail) ' "$f" | tr '\n' ' ')"; done
grep -hE '^✖|^not ok|AssertionError|^ +(error|location):' "$out"/*.txt | sort -u | head -${1:-40}
