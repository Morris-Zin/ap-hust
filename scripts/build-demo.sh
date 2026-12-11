#!/usr/bin/env bash
# Build the browser-only demo (no API, sample data, progress in localStorage)
# for hosting under a sub-path, e.g. a Claude artifact, which serves pages at /_f/v1/
# and reserves names starting with "_".
# Usage: scripts/build-demo.sh [base-path] [out-dir]
set -euo pipefail
BASE="${1:-/_f/v1}"
OUT="${2:-$PWD/demo-out}"
cd "$(dirname "$0")/../web"
rm -rf out
env -u NEXT_PUBLIC_API_URL NEXT_BASE_PATH="$BASE" npm run build
rm -rf "$OUT" && cp -r out "$OUT" && cd "$OUT"
mv _next next
find . -name '__next*' -delete
rm -rf _not-found 404
grep -rl "$BASE/_next/" . | xargs sed -i "s#$BASE/_next/#$BASE/next/#g"
# Describe the demo for artifact search.
sed -i 's#</title>#</title><meta name="claude:search" content="AP Hust demo: an exam practice website for IELTS, SAT and HSK. Take timed mock tests and drills, get instant band scores, and track progress on a dashboard, in English or Burmese. Runs in the browser with sample data.">#' index.html
echo "demo built in $OUT ($(find . -type f | wc -l) files)"
